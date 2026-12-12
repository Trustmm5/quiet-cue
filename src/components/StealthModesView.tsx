import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  ExternalLink,
  Laptop,
  PictureInPicture2,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { buildCompanionUrl } from '../utils/interviewLogic';

interface StealthModesViewProps {
  roomCode: string;
  onRegenerateRoom: () => void;
  companionCount: number;
  onLaunchFloatingHud: () => void;
  isPipSupported: boolean;
  isPipOpen: boolean;
}

export function StealthModesView({
  roomCode,
  onRegenerateRoom,
  companionCount,
  onLaunchFloatingHud,
  isPipSupported,
  isPipOpen,
}: StealthModesViewProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const baseHref = `${window.location.origin}${window.location.pathname}`;
  const companionUrl = buildCompanionUrl(baseHref, roomCode);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(companionUrl, {
      width: 240,
      margin: 1,
      color: {
        dark: '#F8FAFC',
        light: '#0B0F17',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [companionUrl]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(companionUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-7 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-2xl font-semibold text-slate-50">
          Screen-Share Stealth Modes
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Web browsers cannot block OS-level full-desktop capture on their own. QuietCue gives you two proven isolation architectures so Zoom, Google Meet, and Microsoft Teams participants never see your teleprompter.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Mode 1: Window & Document PiP Isolation */}
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Laptop className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-slate-50">
                  1. Floating PiP / Isolated Window
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-400">
                {isPipSupported ? 'Always-on-top PiP ready' : 'Pop-out HUD ready'}
              </span>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              Opens a compact, always-on-top teleprompter window you can tuck directly beneath your webcam. When you share a specific application window or browser tab in Zoom or Meet, this floating HUD stays outside the shared surface.
            </p>

            <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-300">
                Zoom, Meet & Teams Pre-Flight Checklist
              </h3>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    In Zoom, click <strong className="text-slate-100">Share Screen</strong> and select the specific <strong className="text-slate-100">Window</strong> (e.g., VS Code, Slides, or a separate Chrome window) — never <strong className="text-slate-100">Desktop 1 / Entire Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    In Google Meet, pick <strong className="text-slate-100">A Tab</strong> or <strong className="text-slate-100">Window</strong> so the floating Document Picture-in-Picture overlay is excluded.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Keep <strong className="text-slate-100">Esc</strong> ready to toggle the neutral Meeting Notes Scratchpad if you ever switch to full-screen sharing.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onLaunchFloatingHud}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
              <span>{isPipOpen ? 'Focus Floating HUD' : 'Launch Floating HUD Now'}</span>
            </button>
          </div>
        </section>

        {/* Mode 2: Second-Device Stealth Companion */}
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-sky-400" aria-hidden="true" />
                <h2 className="text-lg font-semibold text-slate-50">
                  2. Second-Device Companion Sync
                </h2>
              </div>
              <span className="font-mono text-xs tabular-nums text-sky-400">
                {companionCount} connected
              </span>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">
              Ideal when an interviewer requires <strong className="text-slate-100">Entire Screen</strong> sharing. Your laptop listens to the call and streams live structured answers over WebSocket to your phone or tablet propped below your webcam — physically outside screen capture.
            </p>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 border-t border-slate-800/80 pt-4">
              <div className="h-32 w-32 shrink-0 rounded-lg border border-slate-800 bg-[#0B0F17] p-2 flex items-center justify-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for QuietCue companion room ${roomCode}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain rounded"
                  />
                ) : (
                  <span className="text-xs text-slate-500 font-mono">QR loading</span>
                )}
              </div>

              <div className="space-y-3 min-w-0 flex-1">
                <div>
                  <span className="block text-xs text-slate-400">
                    Active Sync Room Code
                  </span>
                  <div className="mt-1 flex items-center gap-3">
                    <span className="font-mono text-2xl font-semibold tracking-widest tabular-nums text-slate-50">
                      {roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={onRegenerateRoom}
                      aria-label="Generate new room code"
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0B0F17] px-2.5 py-1 text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      <span>New Code</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Link Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy Companion URL</span>
                      </>
                    )}
                  </button>

                  <a
                    href={companionUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Companion HUD</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
