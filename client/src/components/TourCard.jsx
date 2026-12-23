import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, Check, Scale } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { useRevealOnScroll } from '../hooks/useRevealOnScroll';
import { formatINR, handleImageFallback, resolveImageSrc } from '../utils/media';
import RatingStars from './RatingStars';

export default function TourCard({ tour, index = 0 }) {
  const [ref, isVisible] = useRevealOnScroll();
  const { user, toggleSavedTour } = useAuth();
  const { isCompared, toggleCompare } = useCompare();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);

  const isSaved = Boolean(
    user?.savedTours?.some((id) => String(id) === String(tour._id))
  );
  const compared = isCompared(tour._id);

  const handleSave = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await toggleSavedTour(tour._id);
    } catch {
      // Ignore transient save errors
    } finally {
      setSaving(false);
    }
  };

  return (
    <article
      ref={ref}
      style={{ '--idx': index }}
      className={`reveal-item ${isVisible ? 'is-visible' : ''}`}
    >
      <Link to={`/tours/${tour._id}`} className="group block focus:outline-none">
        <div className="aspect-[4/5] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
          <img
            src={resolveImageSrc(tour.coverImageUrl)}
            alt={tour.title}
            loading="lazy"
            onError={handleImageFallback}
            className="h-full w-full object-cover photo-ken-burns-hover"
          />
        </div>

        <p className="pt-3.5 font-mono-label text-[12px] uppercase text-[var(--ink-secondary)]">
          {tour.category} · {tour.durationDays} Days · Max {tour.maxGroupSize}
        </p>

        <h3 className="pt-1 font-editorial text-[22px] font-medium leading-[1.25] text-[var(--ink-primary)] group-hover:text-[var(--accent-primary)] transition-colors">
          {tour.title}
        </h3>

        <p className="mt-0.5 text-[14px] text-[var(--ink-secondary)]">
          {tour.destination}
        </p>

        <div className="mt-3 flex items-baseline justify-between border-t border-[var(--border-hairline)] pt-3">
          <RatingStars rating={tour.ratingAvg} count={tour.reviewsCount} compact />
          <div className="tabular-nums">
            <span className="text-[15px] font-semibold text-[var(--ink-primary)]">
              {formatINR(tour.pricePerPerson)}
            </span>
            <span className="ml-1 text-[12px] text-[var(--ink-secondary)]">
              / person
            </span>
          </div>
        </div>
      </Link>

      <div className="mt-2.5 flex items-center justify-between gap-3 text-[12px]">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          aria-pressed={isSaved}
          className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            isSaved
              ? 'font-medium text-[var(--accent-primary)]'
              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Bookmark
            size={13}
            strokeWidth={1.5}
            className={
              isSaved
                ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                : ''
            }
          />
          {isSaved ? 'Saved' : 'Save'}
        </button>

        <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={compared}
            onChange={() => toggleCompare(tour)}
            className="sr-only"
          />
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-label text-[11px] uppercase transition-colors ${
              compared
                ? 'border-[var(--accent-pine)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                : 'border-[var(--border-strong)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {compared ? (
              <Check size={11} strokeWidth={2} />
            ) : (
              <Scale size={11} strokeWidth={1.5} />
            )}
            {compared ? 'In compare' : 'Compare'}
          </span>
        </label>
      </div>
    </article>
  );
}
