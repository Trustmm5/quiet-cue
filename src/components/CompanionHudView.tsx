import { useEffect, useState } from 'react';
import { Eye, EyeOff, Minus, Plus, Smartphone } from 'lucide-react';
import {
  normalizeRoomCode,
  parseStructuredAnswer,
} from '../utils/interviewLogic';
import { StructuredAnswerCard } from './StructuredAnswerCard';

interface CompanionHudViewProps {
  initialRoomCode: string;
}

interface SyncedPayload {
  question?: string;
  rawAnswer?: string;
  isStreaming?: boolean;
  interimTranscript?: string;
  updatedAt?: number;
}

export function CompanionHudView({ initialRoomCode }: CompanionHudViewProps) {
  const [roomCode] = useState(() => normalizeRoomCode(initialRoomCode));
  const [hostConnected, setHostConnected] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [synced, setSynced] = useState<SyncedPayload>({});
  const [fontSizePx, setFontSizePx] = useState(18);
  const [isConcealed, setIsConcealed] = useState(false);

  useEffect(() => {
    if (!roomCode) return;
    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(
        `${protocol}//${window.location.host}/ws/companion?room=${encodeURIComponent(roomCode)}&role=viewer`
      );

      ws.onopen = () => {
        if (!closed) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            hostConnected?: boolean;
            payload?: SyncedPayload;
          };
          if (msg.type === 'presence') {
            setHostConnected(Boolean(msg.hostConnected));
          } else if (msg.type === 'state_sync' && msg.payload) {
            setSynced(msg.payload);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (closed) return;
        setWsConnected(false);
        setHostConnected(false);
        reconnectTimer = window.setTimeout(connect, 2000);
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [roomCode]);

  const parsed = parseStructuredAnswer(synced.rawAnswer ?? '');

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-50 flex flex-col">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-[#0B0F17]/95 backdrop-blur-sm px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="font-display text-sm font-semibold text-slate-50 truncate">
                QuietCue Companion
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400 min-w-0">
              <span className="font-mono tabular-nums text-slate-200 whitespace-nowrap shrink-0">
                Room {roomCode}
              </span>
              <span aria-hidden="true" className="shrink-0">·</span>
              <span className="truncate">
                {!wsConnected
                  ? 'Connecting...'
                  : hostConnected
                    ? 'Host linked'
                    : 'Waiting for host'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="Decrease text size"
              onClick={() => setFontSizePx((s) => Math.max(14, s - 2))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#111827] text-slate-300 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Increase text size"
              onClick={() => setFontSizePx((s) => Math.min(26, s + 2))}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#111827] text-slate-300 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={isConcealed ? 'Show live answers' : 'Hide live answers'}
              onClick={() => setIsConcealed((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#111827] text-slate-300 cursor-pointer"
            >
              {isConcealed ? (
                <Eye className="h-4 w-4 text-amber-300" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 space-y-4">
        {synced.interimTranscript && !isConcealed && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-200">
            Hearing: {synced.interimTranscript}
          </div>
        )}

        {isConcealed ? (
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-2">
            <p className="text-sm font-medium text-slate-200">
              Notes Screen Hidden
            </p>
            <p className="text-xs text-slate-400">
              Tap the eye icon in the top bar to reveal incoming interview cues.
            </p>
          </div>
        ) : synced.question || synced.rawAnswer ? (
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
            <StructuredAnswerCard
              question={synced.question ?? ''}
              answer={parsed}
              isStreaming={Boolean(synced.isStreaming)}
              fontSizePx={fontSizePx}
              compact
            />
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-2">
            <h1 className="text-base font-semibold text-slate-100">
              Ready for live cues
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Keep this device propped directly under your monitor. As soon as your laptop detects or triggers an interview question in Room{' '}
              <span className="font-mono text-slate-200">{roomCode}</span>, structured talking points will stream here automatically.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
