import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  PanelRight,
  ShieldCheck,
} from 'lucide-react';
import {
  buildExtensionZip,
  createExtensionFiles,
} from '../utils/extensionBuilder';

interface ExtensionViewProps {
  roomCode: string;
  companionCount: number;
  onOpenStealthTab: () => void;
}

export function ExtensionView({
  roomCode,
  companionCount,
  onOpenStealthTab,
}: ExtensionViewProps) {
  const [serverOrigin, setServerOrigin] = useState(() => window.location.origin);
  const [downloaded, setDownloaded] = useState(false);
  const [selectedFile, setSelectedFile] = useState('manifest.json');
  const [copiedFile, setCopiedFile] = useState(false);

  const files = useMemo(
    () =>
      createExtensionFiles({
        serverOrigin,
        roomCode,
      }),
    [roomCode, serverOrigin]
  );

  const activeFile =
    files.find((f) => f.name === selectedFile) ?? files[0];

  const handleDownloadZip = () => {
    const zipBytes = buildExtensionZip({
      serverOrigin,
      roomCode,
    });
    const buffer = zipBytes.buffer.slice(
      zipBytes.byteOffset,
      zipBytes.byteOffset + zipBytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quietcue-extension.zip';
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 3000);
  };

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(String(activeFile.data));
      setCopiedFile(true);
      window.setTimeout(() => setCopiedFile(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-[1380px] px-4 py-7 sm:px-6 space-y-6">
      <div className="max-w-3xl space-y-2">
        <h1 className="text-2xl font-semibold text-slate-50">
          Chrome & Edge Browser Extension
        </h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Run QuietCue inside your browser's native Side Panel alongside Google Meet, Zoom Web, or Microsoft Teams. Because the Side Panel lives outside the webpage viewport, sharing a meeting tab never exposes your cues.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Pre-configured Bundle Download & Install Steps */}
        <section className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <PanelRight className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-slate-50">
                Manifest V3 Side Panel
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-emerald-400">
              {companionCount} synced
            </span>
          </div>

          <div className="space-y-3 border-t border-slate-800/80 pt-4">
            <div>
              <label
                htmlFor="ext-server-origin"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                QuietCue Server URL baked into extension
              </label>
              <input
                id="ext-server-origin"
                type="url"
                value={serverOrigin}
                onChange={(e) => setServerOrigin(e.target.value)}
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Pre-paired Room Code</span>
              <span className="font-mono font-semibold text-slate-100 tabular-nums">
                {roomCode}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Downloaded quietcue-extension.zip</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Extension (.zip)</span>
              </>
            )}
          </button>

          <div className="border-t border-slate-800/80 pt-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-200">
              How to install in Chrome or Edge
            </h3>
            <ol className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <li>
                <strong className="text-slate-100">01.</strong> Download and extract{' '}
                <span className="font-mono text-slate-200">quietcue-extension.zip</span> into a folder.
              </li>
              <li>
                <strong className="text-slate-100">02.</strong> Open{' '}
                <span className="font-mono text-slate-200">chrome://extensions</span> and turn on{' '}
                <strong className="text-slate-100">Developer mode</strong>.
              </li>
              <li>
                <strong className="text-slate-100">03.</strong> Click{' '}
                <strong className="text-slate-100">Load unpacked</strong>, select the extracted folder, and click the QuietCue toolbar icon during your call.
              </li>
            </ol>
          </div>

          <div className="border-t border-slate-800/80 pt-4 space-y-2 text-xs text-slate-400 leading-relaxed">
            <div className="flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                The extension automatically reads live captions when enabled on Meet, Zoom Web, or Teams, or receives live answers streamed from this website.
              </span>
            </div>
            <div className="pl-6">
              Need invisibility during <strong className="text-slate-200">Entire Screen</strong> sharing?{' '}
              <button
                type="button"
                onClick={onOpenStealthTab}
                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                <span>Use Second-Device Companion</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Right: Extension Source File Inspector */}
        <section className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
            <div className="min-w-0 flex items-center gap-1 rounded-lg bg-[#0B0F17] p-1 border border-slate-800/80 overflow-x-auto">
              {files
                .filter((f) => f.name !== 'README.txt')
                .map((file) => (
                  <button
                    key={file.name}
                    type="button"
                    onClick={() => setSelectedFile(file.name)}
                    className={`rounded-md px-2 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeFile?.name === file.name
                        ? 'bg-slate-800 text-slate-50'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {file.name}
                  </button>
                ))}
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedFile ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy File</span>
                </>
              )}
            </button>
          </div>

          <pre className="max-h-[480px] overflow-auto rounded-lg border border-slate-800/80 bg-[#0B0F17] p-4 font-mono text-xs text-slate-300 leading-relaxed">
            <code>{String(activeFile?.data ?? '')}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
