import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompanionHudView } from './components/CompanionHudView';
import { ExtensionView } from './components/ExtensionView';
import { Footer } from './components/Footer';
import { HistoryView } from './components/HistoryView';
import { LiveConsole } from './components/LiveConsole';
import { PrepContextView } from './components/PrepContextView';
import { StealthModesView } from './components/StealthModesView';
import { StructuredAnswerCard } from './components/StructuredAnswerCard';
import { NavTab, TopBar } from './components/TopBar';
import { useAudioCapture } from './hooks/useAudioCapture';
import { useDocumentPip } from './hooks/useDocumentPip';
import {
  AnswerFormat,
  buildInterviewPrompt,
  detectInterviewQuestion,
  generateRoomCode,
  InterviewStyle,
  normalizeRoomCode,
  parseStructuredAnswer,
  PrepContext,
  QAItem,
  shouldAutoTriggerAnswer,
  TranscriptEntry,
} from './utils/interviewLogic';

const STORAGE_KEYS = {
  prep: 'quietcue.prep.v1',
  history: 'quietcue.history.v1',
  style: 'quietcue.style.v1',
  fontSize: 'quietcue.fontSize.v1',
  roomCode: 'quietcue.roomCode.v1',
};

const DEFAULT_PREP: PrepContext = {
  role: '',
  company: '',
  interviewType: '',
  resumeSummary: '',
  keyProjects: '',
};

const EMPTY_ANSWER: AnswerFormat = {
  hook: '',
  points: [],
  example: '',
  watchout: '',
  raw: '',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const companionRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('companion');
    return code ? normalizeRoomCode(code) : '';
  }, []);

  if (companionRoomParam) {
    return <CompanionHudView initialRoomCode={companionRoomParam} />;
  }

  return <HostWorkspace />;
}

function HostWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [prep, setPrep] = useState<PrepContext>(() =>
    readStorage(STORAGE_KEYS.prep, DEFAULT_PREP)
  );
  const [history, setHistory] = useState<QAItem[]>(() =>
    readStorage(STORAGE_KEYS.history, [])
  );
  const [answerStyle, setAnswerStyle] = useState<InterviewStyle>(() =>
    readStorage(STORAGE_KEYS.style, 'concise')
  );
  const [fontSizePx, setFontSizePx] = useState<number>(() =>
    readStorage(STORAGE_KEYS.fontSize, 17)
  );
  const [roomCode, setRoomCode] = useState<string>(() => {
    const saved = readStorage<string>(STORAGE_KEYS.roomCode, '');
    return saved || generateRoomCode();
  });

  const [autoAnswer, setAutoAnswer] = useState(true);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);
  const [interimText, setInterimText] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [currentRawAnswer, setCurrentRawAnswer] = useState('');
  const [isStreamingAnswer, setIsStreamingAnswer] = useState(false);
  const [isConcealed, setIsConcealed] = useState(false);
  const [scratchpadText, setScratchpadText] = useState(
    'Agenda\n- Introductions & role overview\n- Architecture walkthrough\n- Q&A\n\nAction Items\n- Follow up on timeline after call'
  );
  const [companionCount, setCompanionCount] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const hostWsRef = useRef<WebSocket | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const lastAutoTriggeredRef = useRef('');

  const { isPipSupported, isPipOpen, openPip, closePip, renderIntoPip } =
    useDocumentPip();

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.prep, JSON.stringify(prep));
  }, [prep]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.style, JSON.stringify(answerStyle));
  }, [answerStyle]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.fontSize, JSON.stringify(fontSizePx));
  }, [fontSizePx]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.roomCode, JSON.stringify(roomCode));
  }, [roomCode]);

  // Global Escape key panic-hide toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsConcealed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Connect host WebSocket for Second-Device Companion Sync
  const syncStateToCompanions = useCallback(
    (payload: {
      question?: string;
      rawAnswer?: string;
      isStreaming?: boolean;
      interimTranscript?: string;
    }) => {
      const ws = hostWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'state_sync',
            payload: { ...payload, updatedAt: Date.now() },
          })
        );
      }
    },
    []
  );

  useEffect(() => {
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(
        `${protocol}//${window.location.host}/ws/companion?room=${encodeURIComponent(roomCode)}&role=host`
      );
      hostWsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            viewerCount?: number;
          };
          if (msg.type === 'presence' && typeof msg.viewerCount === 'number') {
            setCompanionCount(msg.viewerCount);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (closed) return;
        setCompanionCount(0);
        reconnectTimer = window.setTimeout(connect, 2500);
      };
    };

    fetch('/api/health')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('Static host detected');
        }
        return res.json() as Promise<{ ok?: boolean; geminiConfigured?: boolean }>;
      })
      .then((health) => {
        if (closed) return;
        if (health.ok) {
          connect();
          if (!health.geminiConfigured) {
            setErrorBanner(
              'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or your host environment variables.'
            );
          }
        }
      })
      .catch(() => {
        if (!closed) {
          setErrorBanner(
            'Backend server not detected (e.g., GitHub Pages only serves static files). Deploy this repository to a Node.js host like Render, Railway, or Cloud Run with GEMINI_API_KEY set to enable live AI answers and audio sync.'
          );
        }
      });

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
      hostWsRef.current = null;
    };
  }, [roomCode]);

  const currentAnswer = useMemo(
    () =>
      currentRawAnswer
        ? parseStructuredAnswer(currentRawAnswer)
        : EMPTY_ANSWER,
    [currentRawAnswer]
  );

  const triggerQuestionAnswer = useCallback(
    async (questionText: string) => {
      const trimmed = questionText.trim();
      if (!trimmed) return;

      if (streamAbortRef.current) {
        streamAbortRef.current.abort();
      }
      const controller = new AbortController();
      streamAbortRef.current = controller;

      setErrorBanner(null);
      setCurrentQuestion(trimmed);
      setCurrentRawAnswer('');
      setIsStreamingAnswer(true);
      setIsConcealed(false);

      syncStateToCompanions({
        question: trimmed,
        rawAnswer: '',
        isStreaming: true,
      });

      const recentLines = transcripts
        .slice(-4)
        .map((t) => `${t.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}: ${t.text}`);

      const { systemInstruction, userPrompt } = buildInterviewPrompt({
        question: trimmed,
        style: answerStyle,
        prep,
        recentTranscript: recentLines,
      });

      let fullText = '';

      try {
        const res = await fetch('/api/answer/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: trimmed,
            systemInstruction,
            userPrompt,
            roomCode,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || `Request failed (${res.status})`);
        }

        const reader = res.body?.getReader();
        if (!reader) throw new Error('Streaming response body unavailable.');

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const evt of events) {
            const dataLine = evt
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!dataLine) continue;
            const parsedEvt = JSON.parse(dataLine.slice(6)) as {
              chunk?: string;
              done?: boolean;
              error?: string;
            };
            if (parsedEvt.error) {
              throw new Error(parsedEvt.error);
            }
            if (parsedEvt.chunk) {
              fullText += parsedEvt.chunk;
              setCurrentRawAnswer(fullText);
            }
          }
        }

        setIsStreamingAnswer(false);
        if (fullText.trim()) {
          const formatted = parseStructuredAnswer(fullText);
          setHistory((prev) => [
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              question: trimmed,
              answer: formatted,
              style: answerStyle,
              timestamp: Date.now(),
            },
            ...prev.slice(0, 49),
          ]);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setIsStreamingAnswer(false);
        const msg =
          err instanceof Error ? err.message : 'Failed to generate answer.';
        setErrorBanner(msg);
      }
    },
    [answerStyle, prep, roomCode, syncStateToCompanions, transcripts]
  );

  const handleInterimTranscript = useCallback(
    (text: string) => {
      setInterimText(text);
      syncStateToCompanions({
        question: currentQuestion,
        rawAnswer: currentRawAnswer,
        isStreaming: isStreamingAnswer,
        interimTranscript: text,
      });
    },
    [currentQuestion, currentRawAnswer, isStreamingAnswer, syncStateToCompanions]
  );

  const handleFinalTranscript = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      setInterimText('');
      if (!cleaned) return;

      const isQuestion = detectInterviewQuestion(cleaned);
      const entry: TranscriptEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        speaker: 'interviewer',
        text: cleaned,
        timestamp: Date.now(),
        isFinal: true,
        isQuestion,
      };
      setTranscripts((prev) => [...prev.slice(-40), entry]);

      if (
        autoAnswer &&
        shouldAutoTriggerAnswer(cleaned, lastAutoTriggeredRef.current)
      ) {
        lastAutoTriggeredRef.current = cleaned;
        triggerQuestionAnswer(cleaned);
      }
    },
    [autoAnswer, triggerQuestionAnswer]
  );

  const {
    isListening,
    isConnecting,
    audioLevel,
    sourceMode,
    setSourceMode,
    startListening,
    stopListening,
  } = useAudioCapture({
    onInterimTranscript: handleInterimTranscript,
    onFinalTranscript: handleFinalTranscript,
    onError: (msg) => setErrorBanner(msg),
  });

  const handleToggleListening = () => {
    setErrorBanner(null);
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleLaunchFloatingHud = async () => {
    const opened = await openPip();
    if (!opened) {
      setErrorBanner(
        'Popup or Picture-in-Picture window was blocked by the browser. Allow popups or use Second-Device Companion Sync.'
      );
    }
  };

  // Keep Floating PiP window synchronized with live teleprompter state
  useEffect(() => {
    if (!isPipOpen) return;
    renderIntoPip(
      <div className="min-h-screen bg-[#0B0F17] p-4 text-slate-50 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-display font-semibold text-slate-100">
              QuietCue HUD
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-400">
              {isListening ? 'Listening' : 'Standby'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsConcealed((c) => !c)}
              className="rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              {isConcealed ? 'Show' : 'Hide'}
            </button>
            <button
              type="button"
              onClick={closePip}
              className="rounded-md border border-slate-800 px-2 py-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {interimText && !isConcealed && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-200">
            {interimText}
          </div>
        )}

        {isConcealed ? (
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
            {scratchpadText}
          </div>
        ) : currentQuestion || currentAnswer.raw ? (
          <StructuredAnswerCard
            question={currentQuestion}
            answer={currentAnswer}
            isStreaming={isStreamingAnswer}
            fontSizePx={Math.max(14, fontSizePx - 1)}
            compact
          />
        ) : (
          <p className="text-xs text-slate-400 leading-relaxed">
            Floating HUD active. Keep this window tucked under your webcam while sharing only your IDE or presentation window.
          </p>
        )}
      </div>
    );
  }, [
    closePip,
    currentAnswer,
    currentQuestion,
    fontSizePx,
    interimText,
    isConcealed,
    isListening,
    isPipOpen,
    isStreamingAnswer,
    renderIntoPip,
    scratchpadText,
  ]);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-50 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLaunchFloatingHud={handleLaunchFloatingHud}
        isPipOpen={isPipOpen}
      />

      <main className="flex-1">
        {activeTab === 'live' && (
          <LiveConsole
            isListening={isListening}
            isConnecting={isConnecting}
            audioLevel={audioLevel}
            sourceMode={sourceMode}
            onChangeSourceMode={setSourceMode}
            onToggleListening={handleToggleListening}
            autoAnswer={autoAnswer}
            onToggleAutoAnswer={() => setAutoAnswer((v) => !v)}
            transcripts={transcripts}
            interimText={interimText}
            onClearTranscripts={() => {
              setTranscripts([]);
              setInterimText('');
            }}
            onTriggerQuestion={(q) => {
              const entry: TranscriptEntry = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                speaker: 'interviewer',
                text: q,
                timestamp: Date.now(),
                isFinal: true,
                isQuestion: true,
              };
              setTranscripts((prev) =>
                prev.some((t) => t.text === q) ? prev : [...prev.slice(-40), entry]
              );
              triggerQuestionAnswer(q);
            }}
            currentQuestion={currentQuestion}
            currentAnswer={currentAnswer}
            isStreamingAnswer={isStreamingAnswer}
            answerStyle={answerStyle}
            onChangeAnswerStyle={setAnswerStyle}
            fontSizePx={fontSizePx}
            onChangeFontSize={(delta) =>
              setFontSizePx((prev) => Math.min(24, Math.max(14, prev + delta)))
            }
            isConcealed={isConcealed}
            onToggleConceal={() => setIsConcealed((v) => !v)}
            scratchpadText={scratchpadText}
            onChangeScratchpad={setScratchpadText}
            onLaunchFloatingHud={handleLaunchFloatingHud}
            roomCode={roomCode}
            companionCount={companionCount}
            errorBanner={errorBanner}
            onDismissError={() => setErrorBanner(null)}
            onOpenStealthTab={() => setActiveTab('stealth')}
          />
        )}

        {activeTab === 'stealth' && (
          <StealthModesView
            roomCode={roomCode}
            onRegenerateRoom={() => setRoomCode(generateRoomCode())}
            companionCount={companionCount}
            onLaunchFloatingHud={handleLaunchFloatingHud}
            isPipSupported={isPipSupported}
            isPipOpen={isPipOpen}
          />
        )}

        {activeTab === 'extension' && (
          <ExtensionView
            roomCode={roomCode}
            companionCount={companionCount}
            onOpenStealthTab={() => setActiveTab('stealth')}
          />
        )}

        {activeTab === 'context' && (
          <PrepContextView prep={prep} onSavePrep={setPrep} />
        )}

        {activeTab === 'history' && (
          <HistoryView
            items={history}
            onDeleteItem={(id) =>
              setHistory((prev) => prev.filter((item) => item.id !== id))
            }
            onClearAll={() => setHistory([])}
          />
        )}
      </main>

      <Footer />
    </div>
  );
}
