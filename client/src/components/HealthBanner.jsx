import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export default function HealthBanner() {
  const [issue, setIssue] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!active || !data) return;
        if (data.db && data.db.connected === false) {
          setIssue({
            state: data.db.state || 'disconnected',
            hint:
              data.db.hint ||
              'Check MONGO_URI in the root .env file and ensure 0.0.0.0/0 is whitelisted in MongoDB Atlas Network Access.',
          });
        }
      })
      .catch(() => {
        // Ignore network errors when backend is starting up
      });

    return () => {
      active = false;
    };
  }, []);

  if (!issue || dismissed) return null;

  return (
    <div
      role="status"
      className="border-b border-[var(--border-hairline)] bg-[var(--status-warn-bg)] text-[var(--status-warn-ink)] no-print"
    >
      <div className="mx-auto flex max-w-7xl items-start justify-between gap-4 px-5 py-3 text-[13px] md:px-8 lg:px-12">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" />
          <div>
            <span className="font-mono-label text-[11px] uppercase font-medium">
              Database {issue.state}:
            </span>{' '}
            <span>{issue.hint}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss database diagnostic banner"
          className="shrink-0 p-0.5 text-[var(--status-warn-ink)] hover:text-[var(--ink-primary)] cursor-pointer"
        >
          <X size={15} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
