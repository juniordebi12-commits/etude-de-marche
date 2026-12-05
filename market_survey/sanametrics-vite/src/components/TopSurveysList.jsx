import React from "react";
import { Link } from "react-router-dom";

export default function TopSurveysList({ surveys = [], maxResp = 1 }) {
  if (!surveys.length) {
    return <div className="text-sm text-muted">Aucune enquête n'a encore de réponses</div>;
  }
  return (
    <div className="space-y-4">
      {surveys.map((s) => {
        const count = Number(s.responses) || 0;
        const width = Math.max(0, Math.min(100, Math.round(count / Math.max(1, Number(maxResp) || 1) * 100)));
        return (
          <div key={s.id} className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link to={`/dashboard/survey/${s.id}`} className="font-semibold text-[var(--text-default)] transition hover:text-blue-600 dark:hover:text-blue-300 hover:underline" title={s.title || "Sans titre"}>
                  {s.title || "Sans titre"}
                </Link>
                <div className="shrink-0 text-sm text-muted">{count} réponses</div>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={s.title || "Sans titre"} aria-valuenow={width} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${width}%` }} />
              </div>
              {s.description && <div className="mt-1 text-xs text-muted">{s.description}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
