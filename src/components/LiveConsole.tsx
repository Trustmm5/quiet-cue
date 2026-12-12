import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Minus,
  MonitorSpeaker,
  PictureInPicture2,
  Plus,
  Radio,
  Send,
  Trash2,
} from 'lucide-react';
import { AudioSourceMode } from '../hooks/useAudioCapture';
import {
  AnswerFormat,
  InterviewStyle,
  TranscriptEntry,
} from '../utils/interviewLogic';
import { AudioVisualizer } from './AudioVisualizer';
import { StructuredAnswerCard } from './StructuredAnswerCard';

interface LiveConsoleProps {
  isListening: boolean;
  isConnecting: boolean;
  audioLevel: number;
  sourceMode: AudioSourceMode;
  onChangeSourceMode: (mode: AudioSourceMode) => void;
  onToggleListening: () => void;
  autoAnswer: boolean;
  onToggleAutoAnswer: () => void;
  transcripts: TranscriptEntry[];
  interimText: string;
  onClearTranscripts: () => void;
  onTriggerQuestion: (question: string) => void;
  currentQuestion: string;
  currentAnswer: AnswerFormat;
  isStreamingAnswer: boolean;
  answerStyle: InterviewStyle;
  onChangeAnswerStyle: (style: InterviewStyle) => void;
  fontSizePx: number;
  onChangeFontSize: (delta: number) => void;
  isConcealed: boolean;
  onToggleConceal: () => void;
  scratchpadText: string;
  onChangeScratchpad: (value: string) => void;
  onLaunchFloatingHud: () => void;
  roomCode: string;
  companionCount: number;
  errorBanner: string | null;
  onDismissError: () => void;
  onOpenStealthTab: () => void;
}

const STYLE_OPTIONS: { id: InterviewStyle; label: string }[] = [
  { id: 'concise', label: 'Concise' },
  { id: 'star', label: 'STAR' },
  { id: 'technical', label: 'Technical' },
  { id: 'executive', label: 'Executive' },
];

const SAMPLE_QUESTIONS = [
  'Tell me about a challenging technical problem you solved recently.',
  'How would you design a real-time notification system at scale?',
  'Describe a time you disagreed with a teammate and how you resolved it.',
];

export function LiveConsole({
  isListening,
  isConnecting,
  audioLevel,
  sourceMode,
  onChangeSourceMode,
  onToggleListening,
  autoAnswer,
  onToggleAutoAnswer,
  transcripts,
  interimText,
  onClearTranscripts,
  onTriggerQuestion,
  currentQuestion,
  currentAnswer,
  isStreamingAnswer,
  answerStyle,
  onChangeAnswerStyle,
  fontSizePx,
  onChangeFontSize,
  isConcealed,
  onToggleConceal,
  scratchpadText,
  onChangeScratchpad,
  onLaunchFloatingHud,
  roomCode,
  companionCount,
  errorBanner,
  onDismissError,
  onOpenStealthTab,
}: LiveConsoleProps) {
  const [manualInput, setManualInput] = useState('');
  const [copied, setCopied] = useState(false);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualInput.trim();
    if (!q) return;
    onTriggerQuestion(q);
    setManualInput('');
  };

  const handleCopyAnswer = async () => {
    if (!currentAnswer.raw) return;
    try {
      await navigator.clipboard.writeText(currentAnswer.raw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-6 sm:px-6">
      {errorBanner && (
        <div
          role="alert"
          className="mb-5 flex items-center justify-between gap-4 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-sm text-rose-200"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="rounded-md px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-900/50 cursor-pointer whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Audio Capture & Live Question Stream */}
        <section
          aria-label="Audio capture and question feed"
          className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#111827] p-5 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-base font-semibold text-slate-50">
                Listening Engine
              </h1>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                <span>
                  {isListening
                    ? 'Active capture'
                    : isConnecting
                      ? 'Connecting'
                      : 'Ready'}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenStealthTab}
                  className="font-mono tabular-nums text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  Room {roomCode} ({companionCount} synced)
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleListening}
              disabled={isConnecting}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isListening
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stop Listening</span>
                </>
              ) : (
                <>
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isConnecting ? 'Starting...' : 'Start Listening'}</span>
                </>
              )}
            </button>
          </div>

          {/* Audio Source Segmented Selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-400">
              Audio Source
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800/80">
              {(
                [
                  { id: 'meeting', label: 'Tab Audio' },
                  { id: 'mic', label: 'Microphone' },
                  { id: 'both', label: 'Both' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeSourceMode(option.id)}
                  disabled={isListening}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                    sourceMode === option.id
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {sourceMode === 'meeting'
                ? 'Captures the interviewer voice from a Zoom Web, Meet, or Teams browser tab.'
                : sourceMode === 'mic'
                  ? 'Captures room audio via your microphone for speakerphone calls.'
                  : 'Mixes browser meeting audio and your microphone simultaneously.'}
            </p>
          </div>

          <AudioVisualizer isActive={isListening} level={audioLevel} />

          <div className="flex items-center justify-between border-t border-slate-800/80 pt-3.5">
            <label
              htmlFor="auto-answer-toggle"
              className="text-xs font-medium text-slate-300 cursor-pointer"
            >
              Auto-answer detected questions
            </label>
            <button
              id="auto-answer-toggle"
              type="button"
              role="switch"
              aria-checked={autoAnswer}
              onClick={onToggleAutoAnswer}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                autoAnswer ? 'bg-emerald-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  autoAnswer ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Manual Question Input / Simulator */}
          <form onSubmit={handleManualSubmit} className="space-y-2 border-t border-slate-800/80 pt-4">
            <label
              htmlFor="manual-question-input"
              className="block text-xs font-medium text-slate-300"
            >
              Ask or Test a Question Manually
            </label>
            <div className="flex gap-2">
              <input
                id="manual-question-input"
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Type interviewer question..."
                className="min-w-0 flex-1 rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Generate answer for typed question"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Cue</span>
              </button>
            </div>
          </form>

          {/* Live Transcript Stream */}
          <div className="border-t border-slate-800/80 pt-4">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-xs font-medium text-slate-400">
                Live Transcript ({transcripts.length})
              </h2>
              {transcripts.length > 0 && (
                <button
                  type="button"
                  onClick={onClearTranscripts}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
              {interimText && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-2 text-xs text-emerald-200">
                  {interimText}
                </div>
              )}

              {transcripts.length === 0 && !interimText ? (
                <div className="rounded-lg border border-slate-800/80 bg-[#0B0F17] p-3.5 text-xs text-slate-400 space-y-2.5">
                  <p>
                    Start listening to capture live meeting speech, or test a sample prompt below:
                  </p>
                  <div className="space-y-1.5">
                    {SAMPLE_QUESTIONS.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => onTriggerQuestion(sample)}
                        className="block w-full rounded-md border border-slate-800 bg-[#111827] px-2.5 py-2 text-left text-xs text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                transcripts
                  .slice()
                  .reverse()
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-slate-800/80 bg-[#0B0F17] px-3 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-slate-400">
                        <span className="font-mono tabular-nums">
                          {new Date(entry.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => onTriggerQuestion(entry.text)}
                          className="font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                        >
                          Answer this
                        </button>
                      </div>
                      <p className="mt-1 text-slate-200 leading-relaxed">
                        {entry.text}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Teleprompter Answer Stage (Focal Anchor) */}
        <section
          aria-label="Teleprompter answer display"
          className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#111827] p-6"
        >
          {/* Teleprompter Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div
              role="group"
              aria-label="Answer style"
              className="flex items-center gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800/80"
            >
              {STYLE_OPTIONS.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => onChangeAnswerStyle(style.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    answerStyle === style.id
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {style.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-800 bg-[#0B0F17] px-1">
                <button
                  type="button"
                  aria-label="Decrease teleprompter font size"
                  onClick={() => onChangeFontSize(-2)}
                  className="p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-mono text-xs tabular-nums text-slate-300">
                  {fontSizePx}px
                </span>
                <button
                  type="button"
                  aria-label="Increase teleprompter font size"
                  onClick={() => onChangeFontSize(2)}
                  className="p-1.5 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopyAnswer}
                disabled={!currentAnswer.raw}
                aria-label="Copy answer to clipboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleConceal}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isConcealed
                    ? 'border-amber-500/50 bg-amber-950/40 text-amber-200 hover:bg-amber-950/60'
                    : 'border-slate-800 bg-[#0B0F17] text-slate-300 hover:text-slate-100'
                }`}
              >
                {isConcealed ? (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Restore Cue (Esc)</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide Screen (Esc)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Teleprompter Content or Concealed Scratchpad */}
          <div className="mt-5 min-h-[420px]">
            {isConcealed ? (
              <div className="space-y-3" data-testid="concealed-scratchpad">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Meeting Notes Scratchpad</span>
                  <span>Press Esc to restore live teleprompter</span>
                </div>
                <textarea
                  aria-label="Meeting notes scratchpad"
                  value={scratchpadText}
                  onChange={(e) => onChangeScratchpad(e.target.value)}
                  rows={14}
                  className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] p-4 text-sm text-slate-200 leading-relaxed focus:border-slate-700 focus:outline-none"
                />
              </div>
            ) : currentQuestion || currentAnswer.raw ? (
              <StructuredAnswerCard
                question={currentQuestion}
                answer={currentAnswer}
                isStreaming={isStreamingAnswer}
                fontSizePx={fontSizePx}
              />
            ) : (
              <div className="flex min-h-[380px] flex-col justify-between rounded-xl border border-slate-800/80 bg-[#0B0F17] p-6">
                <div className="max-w-xl space-y-3">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
                    <Radio className="h-4 w-4" aria-hidden="true" />
                    <span>Gaze-Aligned Live Teleprompter</span>
                  </div>
                  <h2 className="text-xl font-semibold text-slate-100">
                    Keep your eyes near the camera while staying off screen share
                  </h2>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    QuietCue listens to your meeting audio or microphone, detects interviewer questions automatically, and streams a scannable 4-part talking outline in under a second.
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-800/80 pt-5 sm:grid-cols-2">
                  <div className="flex flex-col justify-between space-y-2.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                        <PictureInPicture2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Floating PiP Window</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Pop out an always-on-top mini window near your webcam. When you share a specific IDE, slide deck, or tab in Zoom, it stays excluded.
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={onLaunchFloatingHud}
                        className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        Launch Floating HUD
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between space-y-2.5">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                        <MonitorSpeaker className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span>Second-Device Companion</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Stream live cues straight to your phone or tablet via Room{' '}
                        <span className="font-mono text-slate-200">{roomCode}</span>. Invisible even during full-screen sharing.
                      </p>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={onOpenStealthTab}
                        className="text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        View QR & Sync Setup
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
