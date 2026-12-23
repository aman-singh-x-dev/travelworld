import { Star } from 'lucide-react';

export default function RatingStars({
  rating = 0,
  count = 0,
  size = 14,
  compact = false,
}) {
  const numeric = Number(rating) || 0;
  const formatted = numeric > 0 ? numeric.toFixed(1) : 'New';

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--ink-secondary)] tabular-nums">
        <Star
          size={size}
          strokeWidth={1.5}
          className={
            numeric > 0
              ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
              : 'text-[var(--ink-tertiary)]'
          }
        />
        <span className="font-medium text-[var(--ink-primary)]">{formatted}</span>
        {count > 0 && <span className="text-[var(--ink-tertiary)]">({count})</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <span
        className="inline-flex items-center gap-0.5"
        aria-label={`Rated ${numeric} out of 5`}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={size}
            strokeWidth={1.5}
            className={
              n <= Math.round(numeric)
                ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                : 'text-[var(--border-strong)]'
            }
          />
        ))}
      </span>
      <span className="text-[13px] font-medium text-[var(--ink-primary)]">
        {formatted}
      </span>
      {count > 0 && (
        <span className="text-[13px] text-[var(--ink-secondary)]">({count})</span>
      )}
    </span>
  );
}
