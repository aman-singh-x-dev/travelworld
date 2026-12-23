import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useCompare } from '../context/CompareContext';
import {
  formatINR,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';
import RatingStars from './RatingStars';

export default function CompareModal() {
  const {
    compareTours,
    compareOpen,
    setCompareOpen,
    removeCompare,
    clearCompare,
  } = useCompare();

  useEffect(() => {
    if (!compareOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCompareOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compareOpen, setCompareOpen]);

  if (!compareOpen || compareTours.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compare journeys side by side"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 no-print"
    >
      <div className="drawer-backdrop-enter max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 md:p-8 text-[var(--ink-primary)]">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
              SIDE-BY-SIDE COMPARISON ({compareTours.length}/3)
            </p>
            <h2 className="mt-1 font-editorial text-[26px] font-normal text-[var(--ink-primary)]">
              Selected journeys
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={clearCompare}
              className="text-[13px] text-[var(--ink-secondary)] hover:text-[var(--status-error-ink)] cursor-pointer"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(false)}
              aria-label="Close comparison dialog"
              className="rounded border border-[var(--border-strong)] p-1.5 text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] align-top">
                <th className="w-36 pb-4 pr-4 font-mono-label text-[11px] uppercase font-medium text-[var(--ink-secondary)]">
                  Departure
                </th>
                {compareTours.map((tour) => (
                  <th key={tour._id} className="pb-4 px-3 font-normal align-top">
                    <div className="aspect-[4/3] w-full max-w-[220px] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
                      <img
                        src={resolveImageSrc(tour.coverImageUrl)}
                        alt={tour.title}
                        onError={handleImageFallback}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <p className="mt-2.5 font-editorial text-[19px] font-medium leading-snug text-[var(--ink-primary)]">
                      {tour.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (compareTours.length <= 1) setCompareOpen(false);
                        removeCompare(tour._id);
                      }}
                      className="mt-1 text-[12px] text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                    >
                      Remove
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Destination
                </td>
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-3 text-[var(--ink-primary)]">
                    {tour.destination}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Region
                </td>
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-3 text-[var(--ink-secondary)]">
                    {tour.region || '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Category
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 font-mono-label text-[12px] uppercase text-[var(--ink-secondary)]"
                  >
                    {tour.category}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Duration
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 tabular-nums text-[var(--ink-primary)]"
                  >
                    {tour.durationDays} Days
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Best Season
                </td>
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-3 text-[var(--ink-secondary)]">
                    {tour.bestSeason || 'Year-round'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Starting Point
                </td>
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-3 text-[var(--ink-secondary)]">
                    {tour.startingPoint || tour.destination}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Price / Person
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 font-semibold tabular-nums text-[var(--ink-primary)]"
                  >
                    {formatINR(tour.pricePerPerson)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Price / Day
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 tabular-nums text-[var(--ink-secondary)]"
                  >
                    {formatINR(
                      Math.round(
                        Number(tour.pricePerPerson || 0) /
                          Math.max(1, Number(tour.durationDays || 1))
                      )
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Max Group
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 tabular-nums text-[var(--ink-primary)]"
                  >
                    Max {tour.maxGroupSize} travelers
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Rating
                </td>
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-3">
                    <RatingStars
                      rating={tour.ratingAvg}
                      count={tour.reviewsCount}
                      compact
                    />
                  </td>
                ))}
              </tr>
              <tr className="align-top">
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Inclusions
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 text-[13px] text-[var(--ink-secondary)]"
                  >
                    {tour.inclusions?.length > 0 ? (
                      <ul className="space-y-1">
                        {tour.inclusions.slice(0, 3).map((item, idx) => (
                          <li key={idx}>· {item}</li>
                        ))}
                      </ul>
                    ) : (
                      <span>Standard land package</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className="align-top">
                <td className="py-3 pr-4 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                  Highlights
                </td>
                {compareTours.map((tour) => (
                  <td
                    key={tour._id}
                    className="px-3 py-3 text-[13px] text-[var(--ink-secondary)]"
                  >
                    {tour.highlights?.length > 0 ? (
                      <ul className="space-y-1">
                        {tour.highlights.slice(0, 3).map((item, idx) => (
                          <li key={idx}>· {item}</li>
                        ))}
                      </ul>
                    ) : (
                      <span>{tour.summary || '—'}</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-4 pr-4" />
                {compareTours.map((tour) => (
                  <td key={tour._id} className="px-3 py-4">
                    <Link
                      to={`/tours/${tour._id}`}
                      onClick={() => setCompareOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3.5 py-2 text-[13px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)]"
                    >
                      View itinerary
                      <ArrowRight size={14} strokeWidth={1.5} />
                    </Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
