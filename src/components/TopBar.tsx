import { PictureInPicture2 } from 'lucide-react';

export type NavTab = 'live' | 'stealth' | 'extension' | 'context' | 'history';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onLaunchFloatingHud: () => void;
  isPipOpen: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'live', label: 'Live Console' },
  { id: 'stealth', label: 'Stealth Modes' },
  { id: 'extension', label: 'Extension' },
  { id: 'context', label: 'Prep Context' },
  { id: 'history', label: 'History' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onLaunchFloatingHud,
  isPipOpen,
}: TopBarProps) {
  return (
    <header className="border-b border-slate-800/90 bg-[#0B0F17]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('live');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
        >
          QuietCue
        </a>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm ${
                  active
                    ? 'text-slate-50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-emerald-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onLaunchFloatingHud}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isPipOpen ? 'Focus Floating HUD' : 'Launch Floating HUD'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
