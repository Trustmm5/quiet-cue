import { Github, Linkedin } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#0B0F17]">
      <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-xs text-slate-400 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="font-display font-medium text-slate-200">QuietCue</span>
          <span aria-hidden="true">·</span>
          <span>Built by Ankush</span>
        </div>

        <nav aria-label="Social links" className="flex items-center gap-5">
          <a
            href="https://github.com/Trustmm5"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-slate-100 whitespace-nowrap"
          >
            <Github className="h-3.5 w-3.5" aria-hidden="true" />
            <span>GitHub</span>
          </a>

          <a
            href="https://www.linkedin.com/in/ankush-28b0a4360/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-slate-400 transition-colors hover:text-slate-100 whitespace-nowrap"
          >
            <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>LinkedIn</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}
