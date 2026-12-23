import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  Minus,
  Plus,
  Scale,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import ImageUploader from '../components/ImageUploader';
import RatingStars from '../components/RatingStars';
import TourCard from '../components/TourCard';
import {
  formatDate,
  formatINR,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';

function getTodayUTCInput() {
  return new Date().toISOString().slice(0, 10);
}

function getDefaultDateInput() {
  const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function TourDetails() {
  const { id } = useParams();
  const { user, toggleSavedTour } = useAuth();
  const { isCompared, toggleCompare } = useCompare();
  const navigate = useNavigate();
  const location = useLocation();

  const [tour, setTour] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [relatedTours, setRelatedTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingTour, setSavingTour] = useState(false);

  // Booking form & live date availability state
  const [travelDate, setTravelDate] = useState(getDefaultDateInput);
  const [guests, setGuests] = useState(2);
  const [contactPhone, setContactPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [availability, setAvailability] = useState(null);
  const [availLoading, setAvailLoading] = useState(false);
  const [availError, setAvailError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingResult, setBookingResult] = useState(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Review form state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewFile, setReviewFile] = useState(null);
  const [reviewPhotoUrl, setReviewPhotoUrl] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [removingPhotoId, setRemovingPhotoId] = useState(null);

  useEffect(() => {
    if (user?.phone && !contactPhone) {
      setContactPhone(user.phone);
    }
  }, [user?.phone, contactPhone]);

  const loadTour = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/api/tours/${id}`);
      const loadedTour = data?.tour || data;
      const loadedReviews = data?.reviews || loadedTour?.reviews || [];
      const loadedRelated = Array.isArray(data?.relatedTours) ? data.relatedTours : [];
      setTour(loadedTour);
      setReviews(loadedReviews);
      setRelatedTours(loadedRelated);
      if (loadedTour?.maxGroupSize) {
        setGuests((g) => Math.min(Math.max(1, g), loadedTour.maxGroupSize));
      }
    } catch (err) {
      setError(err.message || 'Unable to load tour details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTour();
  }, [loadTour]);

  const fetchAvailability = useCallback(
    async (dateStr) => {
      if (!id || !dateStr) return;
      setAvailLoading(true);
      setAvailError('');
      try {
        const data = await api.get(
          `/api/tours/${id}/availability?date=${encodeURIComponent(dateStr)}`
        );
        setAvailability(data);
        if (typeof data?.remainingSeats === 'number' && data.remainingSeats > 0) {
          setGuests((g) => Math.min(Math.max(1, g), data.remainingSeats));
        }
      } catch (err) {
        setAvailability(null);
        setAvailError(err.message || 'Unable to check availability.');
      } finally {
        setAvailLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    if (!tour?._id || !travelDate) return;
    fetchAvailability(travelDate);
  }, [tour?._id, travelDate, fetchAvailability]);

  useEffect(() => {
    if (!mobileSheetOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheetOpen]);

  const handleSaveToggle = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    if (!tour?._id || savingTour) return;
    setSavingTour(true);
    try {
      await toggleSavedTour(tour._id);
    } catch {
      // Ignore transient errors
    } finally {
      setSavingTour(false);
    }
  };

  const totalPrice = useMemo(() => {
    if (!tour) return 0;
    return Number(tour.pricePerPerson || 0) * guests;
  }, [tour, guests]);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setBookingBusy(true);
    setBookingError('');
    setBookingResult(null);

    try {
      const data = await api.post('/api/bookings', {
        tourId: tour._id,
        travelDate,
        guests,
        ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
        ...(specialRequests.trim()
          ? { specialRequests: specialRequests.trim() }
          : {}),
      });
      setBookingResult(data?.booking || data);
      await fetchAvailability(travelDate);
    } catch (err) {
      setBookingError(err.message || 'Could not confirm booking.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) {
      setReviewError('Please add a brief note about the journey.');
      return;
    }

    setReviewBusy(true);
    setReviewError('');

    try {
      let payload;
      if (reviewFile) {
        const formData = new FormData();
        formData.append('rating', String(rating));
        formData.append('comment', comment.trim());
        formData.append('photo', reviewFile);
        payload = formData;
      } else {
        payload = {
          rating,
          comment: comment.trim(),
          ...(reviewPhotoUrl.trim() ? { photoUrl: reviewPhotoUrl.trim() } : {}),
        };
      }

      await api.post(`/api/tours/${tour._id}/reviews`, payload);
      setComment('');
      setRating(5);
      setReviewFile(null);
      setReviewPhotoUrl('');
      await loadTour();
    } catch (err) {
      setReviewError(err.message || 'Could not submit review.');
    } finally {
      setReviewBusy(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await api.delete(`/api/reviews/${reviewId}`);
      setConfirmDeleteId(null);
      await loadTour();
    } catch (err) {
      setReviewError(err.message || 'Unable to delete review.');
    }
  };

  const handleRemoveReviewPhoto = async (reviewId) => {
    setRemovingPhotoId(reviewId);
    try {
      await api.delete(`/api/reviews/${reviewId}/photo`);
      await loadTour();
    } catch (err) {
      setReviewError(err.message || 'Unable to remove review photograph.');
    } finally {
      setRemovingPhotoId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-12">
        <div className="h-4 w-48 rounded editorial-skeleton-shimmer" />
        <div className="mt-4 h-10 w-2/3 rounded editorial-skeleton-shimmer" />
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="aspect-[16/10] rounded-[2px] editorial-skeleton-shimmer" />
            <div className="h-32 rounded editorial-skeleton-shimmer" />
          </div>
          <div className="lg:col-span-4">
            <div className="h-80 rounded editorial-skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !tour) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16 md:px-8">
        <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8">
          <h1 className="font-editorial text-[28px] text-[var(--ink-primary)]">
            Journey unavailable
          </h1>
          <p className="mt-2 text-[15px] text-[var(--ink-secondary)]">
            {error || 'This departure could not be found.'}
          </p>
          <Link
            to="/tours"
            className="mt-6 inline-block rounded border border-[var(--border-strong)] px-4 py-2 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
          >
            Back to all journeys
          </Link>
        </div>
      </div>
    );
  }

  const isSaved = Boolean(
    user?.savedTours?.some((savedId) => String(savedId) === String(tour._id))
  );
  const compared = isCompared(tour._id);
  const isSoldOut = Boolean(availability && availability.remainingSeats === 0);
  const maxSelectableGuests = availability
    ? Math.max(1, availability.remainingSeats)
    : tour.maxGroupSize;
  const pricePerDay = Math.round(
    Number(tour.pricePerPerson || 0) / Math.max(1, Number(tour.durationDays || 1))
  );

  const bookingPanelBody = (
    <form onSubmit={handleBookingSubmit} className="space-y-4">
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <div className="flex items-baseline gap-1.5">
          <span className="font-editorial text-[28px] font-medium text-[var(--ink-primary)] tabular-nums">
            {formatINR(tour.pricePerPerson)}
          </span>
          <span className="text-[14px] text-[var(--ink-secondary)]">/ person</span>
        </div>
        <p className="mt-1 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)] tabular-nums">
          {formatINR(pricePerDay)} / day · {tour.durationDays} days · Max{' '}
          {tour.maxGroupSize}
        </p>
      </div>

      <div>
        <label
          htmlFor="booking-date"
          className="block text-[13px] font-medium text-[var(--ink-primary)]"
        >
          Preferred departure date
        </label>
        <input
          id="booking-date"
          type="date"
          required
          min={getTodayUTCInput()}
          value={travelDate}
          onChange={(e) => {
            setBookingResult(null);
            setBookingError('');
            setTravelDate(e.target.value);
          }}
          className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
        />
        <div className="mt-2 min-h-[18px] text-[12px] tabular-nums">
          {availLoading ? (
            <span className="text-[var(--ink-tertiary)]">
              Checking seat availability...
            </span>
          ) : availError ? (
            <span className="text-[var(--status-error-ink)]">{availError}</span>
          ) : availability ? (
            availability.remainingSeats === 0 ? (
              <span className="font-medium text-[var(--status-error-ink)]">
                Sold out on this date ({availability.maxGroupSize} of{' '}
                {availability.maxGroupSize} booked)
              </span>
            ) : (
              <span className="font-medium text-[var(--status-success-ink)]">
                {availability.remainingSeats} of {availability.maxGroupSize} spots
                remaining for this date
              </span>
            )
          ) : null}
        </div>
      </div>

      <div>
        <span className="block text-[13px] font-medium text-[var(--ink-primary)]">
          Travelers (max {maxSelectableGuests})
        </span>
        <div className="mt-1.5 flex items-center justify-between rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2">
          <button
            type="button"
            onClick={() => setGuests((g) => Math.max(1, g - 1))}
            disabled={isSoldOut || guests <= 1}
            aria-label="Decrease guests"
            className="rounded p-1 text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
          >
            <Minus size={16} strokeWidth={1.5} />
          </button>
          <span className="text-[15px] font-medium text-[var(--ink-primary)] tabular-nums">
            {guests} {guests === 1 ? 'guest' : 'guests'}
          </span>
          <button
            type="button"
            onClick={() => setGuests((g) => Math.min(maxSelectableGuests, g + 1))}
            disabled={isSoldOut || guests >= maxSelectableGuests}
            aria-label="Increase guests"
            className="rounded p-1 text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-35 cursor-pointer"
          >
            <Plus size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div>
        <label
          htmlFor="booking-phone"
          className="block text-[13px] font-medium text-[var(--ink-primary)]"
        >
          Contact phone <span className="text-[var(--ink-tertiary)]">(optional)</span>
        </label>
        <input
          id="booking-phone"
          type="tel"
          maxLength={25}
          value={contactPhone}
          onChange={(e) => setContactPhone(e.target.value)}
          placeholder="+91 98200 00000"
          className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="booking-requests"
          className="block text-[13px] font-medium text-[var(--ink-primary)]"
        >
          Special requests{' '}
          <span className="text-[var(--ink-tertiary)]">(optional)</span>
        </label>
        <textarea
          id="booking-requests"
          rows={2}
          maxLength={400}
          value={specialRequests}
          onChange={(e) => setSpecialRequests(e.target.value)}
          placeholder="Dietary preference, airport pickup, or room notes..."
          className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
        />
      </div>

      <div className="flex items-baseline justify-between border-t border-[var(--border-hairline)] pt-4 text-[14px] tabular-nums">
        <span className="text-[var(--ink-secondary)]">
          {formatINR(tour.pricePerPerson)} × {guests}{' '}
          {guests === 1 ? 'guest' : 'guests'}
        </span>
        <span
          key={totalPrice}
          className="price-tick text-[18px] font-semibold text-[var(--ink-primary)]"
        >
          {formatINR(totalPrice)}
        </span>
      </div>

      {bookingError && (
        <div className="rounded bg-[var(--status-error-bg)] px-3 py-2 text-[13px] text-[var(--status-error-ink)]">
          {bookingError}
        </div>
      )}

      {bookingResult ? (
        <div className="space-y-2 rounded bg-[var(--status-success-bg)] p-4 text-[13px] text-[var(--status-success-ink)]">
          <p className="font-mono-label text-[11px] uppercase font-medium">
            Booking confirmed · {bookingResult.bookingCode}
          </p>
          <p>
            Reserved for {formatDate(bookingResult.travelDate)} (
            {formatINR(bookingResult.totalPrice)}).
          </p>
          <Link
            to="/bookings"
            className="inline-block font-medium text-[var(--ink-primary)] underline underline-offset-4"
          >
            View booking &amp; printable pass
          </Link>
        </div>
      ) : (
        <button
          type="submit"
          disabled={bookingBusy || (Boolean(user) && isSoldOut)}
          className="w-full rounded bg-[var(--accent-primary)] px-4 py-3 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)] disabled:opacity-55 transition-colors cursor-pointer"
        >
          {!user
            ? 'Sign in to book'
            : isSoldOut
            ? 'Sold out on this date'
            : bookingBusy
            ? 'Confirming...'
            : 'Confirm booking'}
        </button>
      )}
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl overflow-x-clip px-5 pb-24 pt-10 md:px-8 lg:px-12">
      {/* Breadcrumb & Header */}
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono-label text-[12px] uppercase text-[var(--ink-secondary)]"
      >
        <Link to="/tours" className="hover:text-[var(--ink-primary)]">
          Tours
        </Link>
        {tour.region && (
          <>
            <span>/</span>
            <Link
              to={`/tours?region=${encodeURIComponent(tour.region)}`}
              className="hover:text-[var(--ink-primary)]"
            >
              {tour.region}
            </Link>
          </>
        )}
        <span>/</span>
        <span>{tour.category}</span>
        <span>/</span>
        <span className="text-[var(--ink-primary)]">{tour.destination}</span>
      </nav>

      <h1 className="mt-3 max-w-4xl font-editorial text-[clamp(2.15rem,4vw,3.4rem)] font-normal leading-[1.08] text-[var(--ink-primary)]">
        {tour.title}
      </h1>

      <div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-4 text-[14px] text-[var(--ink-secondary)]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
          <span className="inline-flex items-center gap-1.5 font-mono-label text-[12px] uppercase">
            <Clock size={14} strokeWidth={1.5} />
            {tour.durationDays} Days
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono-label text-[12px] uppercase">
            <Users size={14} strokeWidth={1.5} />
            Max {tour.maxGroupSize} guests
          </span>
          {tour.bestSeason && (
            <span className="inline-flex items-center gap-1.5 font-mono-label text-[12px] uppercase">
              <Calendar size={14} strokeWidth={1.5} />
              {tour.bestSeason}
            </span>
          )}
          {tour.startingPoint && (
            <span className="inline-flex items-center gap-1.5 font-mono-label text-[12px] uppercase">
              <MapPin size={14} strokeWidth={1.5} />
              {tour.startingPoint}
            </span>
          )}
          <RatingStars rating={tour.ratingAvg} count={tour.reviewsCount} />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveToggle}
            disabled={savingTour}
            aria-pressed={isSaved}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
              isSaved
                ? 'border-[var(--accent-primary)] bg-[var(--status-warn-bg)] text-[var(--accent-primary)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)]'
            }`}
          >
            <Bookmark
              size={14}
              strokeWidth={1.5}
              className={
                isSaved
                  ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                  : ''
              }
            />
            {isSaved ? 'Saved' : 'Save journey'}
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(tour)}
            aria-pressed={compared}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mono-label text-[11px] uppercase transition-colors cursor-pointer ${
              compared
                ? 'border-[var(--accent-pine)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {compared ? (
              <Check size={12} strokeWidth={2} />
            ) : (
              <Scale size={12} strokeWidth={1.5} />
            )}
            {compared ? 'In compare' : 'Compare'}
          </button>
        </div>
      </div>

      {/* 12-Col Detail Split */}
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="min-w-0 lg:col-span-8 space-y-12">
          {/* 16:10 Hero Banner + Optional Gallery Strip */}
          <div className="space-y-3">
            <div className="aspect-[16/10] max-h-[540px] w-full overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
              <img
                src={resolveImageSrc(tour.coverImageUrl)}
                alt={tour.title}
                onError={handleImageFallback}
                className="h-full w-full object-cover"
              />
            </div>

            {tour.galleryUrls?.length > 0 && (
              <div className="no-scrollbar flex max-w-full gap-3 overflow-x-auto sm:grid sm:grid-cols-3 sm:overflow-visible">
                {tour.galleryUrls.slice(0, 6).map((gUrl, idx) => (
                  <div
                    key={idx}
                    className="w-44 shrink-0 aspect-[4/3] overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] sm:w-auto sm:shrink"
                  >
                    <img
                      src={resolveImageSrc(gUrl)}
                      alt={`${tour.title} view ${idx + 1}`}
                      onError={handleImageFallback}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Editorial Narrative, Highlights & Inclusions */}
          <section className="space-y-6">
            {tour.summary && (
              <p className="max-w-[65ch] font-editorial text-[22px] leading-[1.4] text-[var(--ink-primary)]">
                {tour.summary}
              </p>
            )}
            <p className="max-w-[65ch] text-[16px] leading-[1.7] text-[var(--ink-secondary)] whitespace-pre-line">
              {tour.description}
            </p>

            {tour.highlights?.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-6">
                <h2 className="font-editorial text-[22px] font-medium text-[var(--ink-primary)]">
                  Journey highlights
                </h2>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {tour.highlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-[14px] text-[var(--ink-primary)]"
                    >
                      <span className="font-mono-label mt-0.5 text-[11px] text-[var(--accent-primary)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {tour.inclusions?.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-6">
                <h2 className="font-editorial text-[22px] font-medium text-[var(--ink-primary)]">
                  What&apos;s included
                </h2>
                <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {tour.inclusions.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[14px] text-[var(--ink-primary)]"
                    >
                      <CheckCircle2
                        size={16}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0 text-[var(--accent-pine)]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Day-by-Day Itinerary Ledger */}
          {tour.itinerary?.length > 0 && (
            <section>
              <h2 className="font-editorial text-[26px] font-normal text-[var(--ink-primary)]">
                Day-by-day itinerary
              </h2>
              <div className="mt-5 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {tour.itinerary.map((stop, idx) => {
                  const dayNum = String(stop.day || idx + 1).padStart(2, '0');
                  return (
                    <div
                      key={idx}
                      className="flex flex-col gap-2 py-5 sm:flex-row sm:gap-6"
                    >
                      <span className="font-mono-label w-20 shrink-0 pt-0.5 text-[12px] font-medium uppercase text-[var(--accent-primary)]">
                        DAY {dayNum}
                      </span>
                      <div>
                        <h3 className="font-editorial text-[19px] font-medium text-[var(--ink-primary)]">
                          {stop.title}
                        </h3>
                        {stop.details && (
                          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                            {stop.details}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Traveler Reviews */}
          <section className="space-y-8">
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-5">
              <div>
                <h2 className="font-editorial text-[26px] font-normal text-[var(--ink-primary)]">
                  Traveler notes
                </h2>
                <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                  {reviews.length === 0
                    ? 'No traveler notes yet for this departure.'
                    : `${reviews.length} ${
                        reviews.length === 1 ? 'review' : 'reviews'
                      } from past guests`}
                </p>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-editorial text-[36px] leading-none text-[var(--ink-primary)] tabular-nums">
                  {Number(tour.ratingAvg) > 0
                    ? Number(tour.ratingAvg).toFixed(1)
                    : '—'}
                </span>
                <RatingStars rating={tour.ratingAvg} count={tour.reviewsCount} />
              </div>
            </div>

            {reviews.length > 0 && (
              <div className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)]">
                {reviews.map((rev) => {
                  const authorName = rev.user?.name || 'Traveler';
                  const authorId = rev.user?._id || rev.user?.id || rev.user;
                  const currentUserId = user?.id || user?._id;
                  const canManage =
                    user &&
                    (user.role === 'admin' ||
                      (authorId &&
                        currentUserId &&
                        String(authorId) === String(currentUserId)));

                  return (
                    <article key={rev._id} className="space-y-3 py-6">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                          {rev.user?.avatarUrl ? (
                            <img
                              src={resolveImageSrc(rev.user.avatarUrl)}
                              alt={authorName}
                              onError={handleImageFallback}
                              className="h-9 w-9 rounded-full border border-[var(--border-hairline)] object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-label text-[12px] text-[var(--ink-primary)]">
                              {authorName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          <div>
                            <p className="text-[14px] font-medium text-[var(--ink-primary)]">
                              {authorName}
                            </p>
                            <p className="font-mono-label text-[11px] uppercase text-[var(--ink-tertiary)]">
                              {formatDate(rev.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <RatingStars rating={rev.rating} size={13} />
                          {canManage &&
                            (confirmDeleteId === rev._id ? (
                              <div className="flex items-center gap-2 text-[12px]">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReview(rev._id)}
                                  className="font-medium text-[var(--status-error-ink)] underline cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="text-[var(--ink-secondary)] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(rev._id)}
                                aria-label="Delete review"
                                className="inline-flex items-center gap-1 text-[12px] text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                              >
                                <Trash2 size={13} strokeWidth={1.5} />
                                Delete
                              </button>
                            ))}
                        </div>
                      </div>

                      <p className="max-w-[65ch] text-[15px] leading-relaxed text-[var(--ink-secondary)]">
                        {rev.comment}
                      </p>

                      {rev.photoUrl && (
                        <div className="space-y-1.5">
                          <div className="max-w-xs aspect-[4/3] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
                            <img
                              src={resolveImageSrc(rev.photoUrl)}
                              alt={`Trip photo by ${authorName}`}
                              loading="lazy"
                              onError={handleImageFallback}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              disabled={removingPhotoId === rev._id}
                              onClick={() => handleRemoveReviewPhoto(rev._id)}
                              className="text-[12px] text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                            >
                              {removingPhotoId === rev._id
                                ? 'Removing photo...'
                                : 'Remove photo'}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Inline Review Form */}
            {user ? (
              <form
                onSubmit={handleReviewSubmit}
                className="space-y-4 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6"
              >
                <h3 className="font-editorial text-[20px] font-medium text-[var(--ink-primary)]">
                  Share your experience
                </h3>

                <div>
                  <span className="block text-[13px] font-medium text-[var(--ink-primary)]">
                    Rating
                  </span>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        aria-label={`Rate ${value} stars`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          size={20}
                          strokeWidth={1.5}
                          className={
                            value <= rating
                              ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                              : 'text-[var(--border-strong)]'
                          }
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-comment"
                    className="block text-[13px] font-medium text-[var(--ink-primary)]"
                  >
                    Your notes
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="What stood out on this route—stays, pacing, guides?"
                    className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>

                <ImageUploader
                  label="Trip photograph (optional)"
                  file={reviewFile}
                  url={reviewPhotoUrl}
                  onFileChange={setReviewFile}
                  onUrlChange={setReviewPhotoUrl}
                />

                {reviewError && (
                  <div className="rounded bg-[var(--status-error-bg)] px-3 py-2 text-[13px] text-[var(--status-error-ink)]">
                    {reviewError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={reviewBusy}
                  className="rounded bg-[var(--btn-dark-bg)] px-5 py-2.5 text-[14px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {reviewBusy ? 'Submitting...' : 'Post review'}
                </button>
              </form>
            ) : (
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-5 text-[14px] text-[var(--ink-secondary)]">
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--accent-primary)]"
                >
                  Sign in
                </Link>{' '}
                to share a review or upload a trip photograph.
              </div>
            )}
          </section>
        </div>

        {/* Desktop Sticky Booking Panel */}
        <aside className="hidden min-w-0 lg:block lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6">
            {bookingPanelBody}
          </div>
        </aside>
      </div>

      {/* Related Journeys */}
      {relatedTours.length > 0 && (
        <section className="mt-20 border-t border-[var(--border-hairline)] pt-12">
          <div className="flex items-center gap-2 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
            <Compass size={14} strokeWidth={1.5} />
            SIMILAR ROUTES
          </div>
          <h2 className="mt-1.5 font-editorial text-[28px] font-normal text-[var(--ink-primary)]">
            Related journeys
          </h2>
          <div className="mt-8 grid gap-x-8 gap-y-10 md:grid-cols-3">
            {relatedTours.map((rel, idx) => (
              <TourCard key={rel._id} tour={rel} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3 lg:hidden no-print">
        <div className="tabular-nums">
          <div>
            <span className="font-editorial text-[20px] font-medium text-[var(--ink-primary)]">
              {formatINR(tour.pricePerPerson)}
            </span>
            <span className="ml-1 text-[12px] text-[var(--ink-secondary)]">
              / person
            </span>
          </div>
          <p className="font-mono-label text-[10px] uppercase text-[var(--ink-secondary)]">
            {formatINR(pricePerDay)} / day · {tour.durationDays} days
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="rounded bg-[var(--accent-primary)] px-5 py-2 text-[14px] font-medium text-[#FBF9F5]"
        >
          Reserve
        </button>
      </div>

      {/* Mobile Slide-Up Booking Sheet */}
      {mobileSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reserve this departure"
          className="fixed inset-0 z-50 flex items-end lg:hidden no-print"
        >
          <div
            className="drawer-backdrop-enter fixed inset-0 bg-black/50"
            onClick={() => setMobileSheetOpen(false)}
          />
          <div className="drawer-sheet-enter relative z-10 max-h-[90vh] w-full overflow-y-auto rounded-t border-t border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-editorial text-[20px] font-medium text-[var(--ink-primary)]">
                Reserve this departure
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close booking panel"
                className="p-1 text-[var(--ink-secondary)]"
              >
                <X size={20} strokeWidth={1.5} />
              </button>
            </div>
            {bookingPanelBody}
          </div>
        </div>
      )}
    </div>
  );
}
