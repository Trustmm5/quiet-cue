import { useState } from 'react';
import { Check, FileText, RotateCcw } from 'lucide-react';
import { PrepContext } from '../utils/interviewLogic';

interface PrepContextViewProps {
  prep: PrepContext;
  onSavePrep: (next: PrepContext) => void;
}

const SAMPLE_PROFILE: PrepContext = {
  role: 'Senior Frontend & Full-Stack Engineer',
  company: 'Linear / Product Engineering',
  interviewType: 'System Design & Behavioral',
  resumeSummary:
    '7 years building low-latency React, TypeScript, and real-time WebSocket collaboration tools. Previously led frontend architecture for a 12-person product squad serving 400k+ daily active users.',
  keyProjects:
    '1) Rebuilt real-time document sync engine using incremental delta patches, cutting p95 sync latency from 310ms to 42ms.\n2) Led zero-downtime migration from legacy REST polling to Server-Sent Events, reducing backend load by 38%.',
};

export function PrepContextView({ prep, onSavePrep }: PrepContextViewProps) {
  const [draft, setDraft] = useState<PrepContext>(prep);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePrep(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleLoadSample = () => {
    setDraft(SAMPLE_PROFILE);
    onSavePrep(SAMPLE_PROFILE);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleClear = () => {
    const empty: PrepContext = {
      role: '',
      company: '',
      interviewType: '',
      resumeSummary: '',
      keyProjects: '',
    };
    setDraft(empty);
    onSavePrep(empty);
  };

  return (
    <div className="mx-auto max-w-[960px] px-4 py-7 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-slate-50">
            Interview Prep Context
          </h1>
          <p className="text-sm text-slate-400">
            Stored locally in your browser and injected into every live answer so examples sound genuinely yours.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>Load Sample Profile</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="prep-role"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Target Role
            </label>
            <input
              id="prep-role"
              type="text"
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              placeholder="e.g. Senior Product Engineer"
              className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prep-company"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Company / Team
            </label>
            <input
              id="prep-company"
              type="text"
              value={draft.company}
              onChange={(e) => setDraft({ ...draft, company: e.target.value })}
              placeholder="e.g. Stripe Payments"
              className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prep-type"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Interview Round
            </label>
            <input
              id="prep-type"
              type="text"
              value={draft.interviewType}
              onChange={(e) =>
                setDraft({ ...draft, interviewType: e.target.value })
              }
              placeholder="e.g. Architecture & Behavioral"
              className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="prep-resume"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Resume Summary & Core Strengths
          </label>
          <textarea
            id="prep-resume"
            rows={4}
            value={draft.resumeSummary}
            onChange={(e) =>
              setDraft({ ...draft, resumeSummary: e.target.value })
            }
            placeholder="Paste a concise overview of your background, years of experience, tech stack, or leadership scope..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] p-3 text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="prep-projects"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Key Stories & Quantified Metrics
          </label>
          <textarea
            id="prep-projects"
            rows={5}
            value={draft.keyProjects}
            onChange={(e) =>
              setDraft({ ...draft, keyProjects: e.target.value })
            }
            placeholder="List 2–3 concrete wins with numbers so QuietCue weaves real results into your STAR examples..."
            className="w-full rounded-lg border border-slate-700/80 bg-[#0B0F17] p-3 text-sm text-slate-100 placeholder:text-slate-500 leading-relaxed focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between border-t border-slate-800/80 pt-4">
          <span className="text-xs text-slate-400">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Context saved locally
              </span>
            ) : (
              'Changes are saved privately to localStorage.'
            )}
          </span>

          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            Save Context
          </button>
        </div>
      </form>
    </div>
  );
}
