import { useCallback, useEffect, useRef, useState } from 'react';

export type AudioSourceMode = 'meeting' | 'mic' | 'both';

interface UseAudioCaptureOptions {
  onInterimTranscript: (text: string) => void;
  onFinalTranscript: (text: string) => void;
  onError: (message: string) => void;
}

function float32ToPcm16Base64(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const clamped = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function useAudioCapture({
  onInterimTranscript,
  onFinalTranscript,
  onError,
}: UseAudioCaptureOptions) {
  const [isListening, setIsListening] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [sourceMode, setSourceMode] = useState<AudioSourceMode>('meeting');

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const animFrameRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  const callbacksRef = useRef({ onInterimTranscript, onFinalTranscript, onError });
  callbacksRef.current = { onInterimTranscript, onFinalTranscript, onError };

  const stopListening = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    for (const stream of streamsRef.current) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    streamsRef.current = [];

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsListening(false);
    setIsConnecting(false);
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  const startListening = useCallback(
    async (modeOverride?: AudioSourceMode) => {
      const activeMode = modeOverride ?? sourceMode;
      stopListening();
      setIsConnecting(true);

      try {
        const capturedStreams: MediaStream[] = [];

        if (activeMode === 'meeting' || activeMode === 'both') {
          if (!navigator.mediaDevices?.getDisplayMedia) {
            throw new Error(
              'Meeting tab/system audio capture is not supported in this browser. Switch to Microphone or Manual mode.'
            );
          }
          const displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: {
              echoCancellation: false,
              noiseSuppression: false,
              autoGainControl: false,
            },
          });
          if (displayStream.getAudioTracks().length === 0) {
            for (const track of displayStream.getTracks()) track.stop();
            throw new Error(
              'No audio track was shared. When picking a Zoom/Meet browser tab, check "Share tab audio".'
            );
          }
          capturedStreams.push(displayStream);
        }

        if (activeMode === 'mic' || activeMode === 'both') {
          if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error('Microphone access is not available in this browser.');
          }
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          capturedStreams.push(micStream);
        }

        streamsRef.current = capturedStreams;

        // Auto-stop if user revokes screen/tab share from browser chrome
        for (const stream of capturedStreams) {
          for (const track of stream.getAudioTracks()) {
            track.onended = () => {
              stopListening();
            };
          }
        }

        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/transcribe`);
        wsRef.current = ws;

        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => {
            reject(new Error('Live transcription connection timed out.'));
          }, 10000);

          ws.onopen = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          ws.onerror = () => {
            window.clearTimeout(timeout);
            reject(new Error('Could not connect to live transcription server.'));
          };
        });

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              interimTranscript?: string;
              transcript?: string;
              error?: string;
              status?: string;
            };
            if (msg.error) {
              callbacksRef.current.onError(msg.error);
              stopListening();
              return;
            }
            if (msg.interimTranscript) {
              callbacksRef.current.onInterimTranscript(msg.interimTranscript);
            }
            if (msg.transcript) {
              callbacksRef.current.onFinalTranscript(msg.transcript);
            }
          } catch {
            // Ignore non-JSON frame
          }
        };

        ws.onclose = () => {
          setIsListening(false);
          setIsConnecting(false);
        };

        const audioCtx = new AudioContext({ sampleRate: 16000 });
        audioCtxRef.current = audioCtx;

        const merger = audioCtx.createGain();
        merger.gain.value = 1.0;

        for (const stream of capturedStreams) {
          if (stream.getAudioTracks().length > 0) {
            const src = audioCtx.createMediaStreamSource(stream);
            src.connect(merger);
          }
        }

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;

        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        // Silent output sink so ScriptProcessor fires without audio feedback
        const silentGain = audioCtx.createGain();
        silentGain.gain.value = 0;

        merger.connect(analyser);
        analyser.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(audioCtx.destination);

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const samples = e.inputBuffer.getChannelData(0);
          const base64 = float32ToPcm16Base64(samples);
          ws.send(JSON.stringify({ audio: base64 }));
        };

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sum += norm * norm;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          setAudioLevel(Math.min(1, rms * 3.5));
          animFrameRef.current = requestAnimationFrame(updateMeter);
        };
        animFrameRef.current = requestAnimationFrame(updateMeter);

        setIsConnecting(false);
        setIsListening(true);
      } catch (err) {
        stopListening();
        const message =
          err instanceof Error ? err.message : 'Unable to start audio capture.';
        callbacksRef.current.onError(message);
      }
    },
    [sourceMode, stopListening]
  );

  return {
    isListening,
    isConnecting,
    audioLevel,
    sourceMode,
    setSourceMode,
    startListening,
    stopListening,
  };
}
