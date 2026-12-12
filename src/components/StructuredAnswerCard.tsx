import type { ReactNode } from 'react';
import { AnswerFormat } from '../utils/interviewLogic';

interface StructuredAnswerCardProps {
  question: string;
  answer: AnswerFormat;
  isStreaming: boolean;
  fontSizePx: number;
  compact?: boolean;
}

function renderInlineBold(text: string): ReactNode[] {
  const segments = text.split(/(\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-50">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{seg}</span>;
  });
}

export function StructuredAnswerCard({
  question,
  answer,
  isStreaming,
  fontSizePx,
  compact = false,
}: StructuredAnswerCardProps) {
  return (
    <div className={compact ? 'space-y-4' : 'space-y-6'}>
      {question && (
        <div className="border-b border-slate-800/80 pb-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Detected Question</span>
            {isStreaming && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  Streaming live cue
                </span>
              </>
            )}
          </div>
          <p className="mt-1.5 text-sm font-medium text-slate-200 leading-snug">
            {question}
          </p>
        </div>
      )}

      {answer.hook && (
        <section aria-label="Direct opening">
          <h3 className="text-xs font-medium tracking-wide text-emerald-400">
            01. Opening Hook
          </h3>
          <p
            style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.5 }}
            className="mt-2 font-medium text-slate-50"
          >
            {renderInlineBold(answer.hook)}
          </p>
        </section>
      )}

      {answer.points.length > 0 && (
        <section aria-label="Key talking points" className="border-t border-slate-800/70 pt-4">
          <h3 className="text-xs font-medium tracking-wide text-sky-400">
            02. Key Talking Points
          </h3>
          <ul className="mt-2.5 space-y-2.5">
            {answer.points.map((pt, index) => (
              <li
                key={index}
                style={{ fontSize: `${Math.max(14, fontSizePx - 1)}px`, lineHeight: 1.55 }}
                className="flex items-start gap-2.5 text-slate-300"
              >
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400"
                />
                <span>{renderInlineBold(pt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {answer.example && (
        <section aria-label="Tailored example" className="border-t border-slate-800/70 pt-4">
          <h3 className="text-xs font-medium tracking-wide text-slate-400">
            03. Concrete Example
          </h3>
          <p
            style={{ fontSize: `${Math.max(14, fontSizePx - 1)}px`, lineHeight: 1.55 }}
            className="mt-2 text-slate-200"
          >
            {renderInlineBold(answer.example)}
          </p>
        </section>
      )}

      {answer.watchout && (
        <section aria-label="Follow-up guard" className="border-t border-slate-800/70 pt-4">
          <h3 className="text-xs font-medium tracking-wide text-amber-400">
            04. Follow-Up Guard
          </h3>
          <p
            style={{ fontSize: `${Math.max(13, fontSizePx - 2)}px`, lineHeight: 1.5 }}
            className="mt-1.5 text-slate-300"
          >
            {renderInlineBold(answer.watchout)}
          </p>
        </section>
      )}
    </div>
  );
}
