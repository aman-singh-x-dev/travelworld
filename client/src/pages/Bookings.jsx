import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  formatDate,
  formatINR,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';

function isPastDeparture(iso) {
  if (!iso) return false;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const targetUtc = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );
  return targetUtc < todayUtc;
}

export default function Bookings() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/bookings/me');
      const list = Array.isArray(data) ? data : data?.bookings || [];
      setBookings(list);
    } catch (err) {
      setError(err.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!selectedPass) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedPass(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPass]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      const data = await api.patch(`/api/bookings/${bookingId}/cancel`);
      const updated = data?.booking || data;
      setBookings((prev) =>
        prev.map((b) =>
          b._id === bookingId ? { ...b, ...updated, status: 'cancelled' } : b
        )
      );
      setConfirmCancelId(null);
    } catch (err) {
      setError(err.message || 'Unable to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 md:px-8">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 no-print">
        <h1 className="font-editorial text-[clamp(2rem,3.4vw,2.8rem)] font-normal leading-[1.1] text-[var(--ink-primary)]">
          My bookings
        </h1>
        <p className="font-mono-label text-[12px] uppercase text-[var(--ink-secondary)] tabular-nums">
          {loading
            ? 'LOADING...'
            : `${bookings.length} ${
                bookings.length === 1 ? 'RESERVATION' : 'RESERVATIONS'
              }`}
        </p>
      </div>

      {error && (
        <div className="mt-6 rounded bg-[var(--status-error-bg)] px-4 py-3 text-[14px] text-[var(--status-error-ink)] no-print">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4 no-print">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="h-28 rounded editorial-skeleton-shimmer" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-8 text-center no-print">
          <h2 className="font-editorial text-[24px] text-[var(--ink-primary)]">
            No departures reserved yet
          </h2>
          <p className="mt-2 text-[14px] text-[var(--ink-secondary)]">
            Explore our small-group departures to reserve your next trip.
          </p>
          <Link
            to="/tours"
            className="mt-5 inline-block rounded bg-[var(--accent-primary)] px-5 py-2.5 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)]"
          >
            Explore departures
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4 no-print">
          {bookings.map((booking) => {
            const snap = booking.tourSnapshot || {};
            const title = booking.tour?.title || snap.title || 'Archived Journey';
            const destination =
              booking.tour?.destination || snap.destination || 'Destination';
            const cover =
              booking.tour?.coverImageUrl || snap.coverImageUrl || '';
            const durationDays =
              booking.tour?.durationDays || snap.durationDays || '—';
            const isConfirmed = booking.status === 'confirmed';
            const canCancel = isConfirmed && !isPastDeparture(booking.travelDate);

            const statusBadgeClass =
              booking.status === 'cancelled'
                ? 'bg-[var(--status-error-bg)] text-[var(--status-error-ink)]'
                : booking.status === 'completed'
                ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-strong)]'
                : 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]';

            return (
              <article
                key={booking._id}
                className="flex flex-col justify-between gap-5 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <div className="w-28 shrink-0 aspect-[4/3] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
                    <img
                      src={resolveImageSrc(cover)}
                      alt={title}
                      onError={handleImageFallback}
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-label text-[12px] font-medium uppercase text-[var(--ink-secondary)]">
                        {booking.bookingCode}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono-label text-[11px] uppercase ${statusBadgeClass}`}
                      >
                        {booking.status}
                      </span>
                    </div>

                    <h2 className="font-editorial text-[21px] font-medium leading-snug text-[var(--ink-primary)]">
                      {booking.tour?._id ? (
                        <Link
                          to={`/tours/${booking.tour._id}`}
                          className="hover:text-[var(--accent-primary)] transition-colors"
                        >
                          {title}
                        </Link>
                      ) : (
                        title
                      )}
                    </h2>

                    <p className="text-[13px] text-[var(--ink-secondary)]">
                      {destination} · {durationDays} Days · Departs{' '}
                      {formatDate(booking.travelDate)} · {booking.guests}{' '}
                      {booking.guests === 1 ? 'guest' : 'guests'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-start gap-3 border-t border-[var(--border-hairline)] pt-4 sm:items-end sm:border-t-0 sm:pt-0">
                  <p className="text-[18px] font-semibold text-[var(--ink-primary)] tabular-nums">
                    {formatINR(booking.totalPrice)}
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedPass(booking)}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[13px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
                    >
                      <Printer size={14} strokeWidth={1.5} />
                      Print pass
                    </button>

                    {canCancel &&
                      (confirmCancelId === booking._id ? (
                        <div className="flex items-center gap-2 text-[13px]">
                          <button
                            type="button"
                            disabled={cancellingId === booking._id}
                            onClick={() => handleCancel(booking._id)}
                            className="rounded bg-[#9E2A2B] px-3 py-1.5 font-medium text-[#FFFFFF] cursor-pointer"
                          >
                            {cancellingId === booking._id
                              ? 'Cancelling...'
                              : 'Confirm cancel?'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(booking._id)}
                          className="text-[13px] font-medium text-[var(--status-error-ink)] hover:underline underline-offset-4 cursor-pointer"
                        >
                          Cancel booking
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Printable Boarding Pass / Voucher */}
      {selectedPass && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Printable travel voucher"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 print:static print:bg-transparent print:p-0"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#171614] bg-[#FFFFFF] p-7 text-[#171614] md:p-9 print:max-h-none print:max-w-none print:overflow-visible print:border-[#171614]">
            <div className="flex items-start justify-between gap-4 border-b border-[#171614] pb-5">
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  TRAVEL WORLD · LAND PACKAGE VOUCHER
                </p>
                <h2 className="mt-1 font-editorial text-[28px] font-medium leading-tight text-[#171614]">
                  {selectedPass.tour?.title || selectedPass.tourSnapshot?.title}
                </h2>
                <p className="mt-0.5 text-[14px] text-[#5C574F]">
                  {selectedPass.tour?.destination ||
                    selectedPass.tourSnapshot?.destination}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  BOOKING CODE
                </p>
                <p className="mt-0.5 font-mono-label text-[18px] font-medium text-[#B8502C]">
                  {selectedPass.bookingCode}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5 py-6 text-[14px] sm:grid-cols-3">
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  TRAVELER
                </p>
                <p className="mt-1 font-medium text-[#171614]">
                  {user?.name || 'Guest'}
                </p>
              </div>
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  DEPARTURE DATE
                </p>
                <p className="mt-1 font-medium text-[#171614]">
                  {formatDate(selectedPass.travelDate)}
                </p>
              </div>
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  DURATION
                </p>
                <p className="mt-1 font-medium text-[#171614]">
                  {selectedPass.tour?.durationDays ||
                    selectedPass.tourSnapshot?.durationDays ||
                    '—'}{' '}
                  Days
                </p>
              </div>
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  PARTY SIZE
                </p>
                <p className="mt-1 font-medium text-[#171614] tabular-nums">
                  {selectedPass.guests}{' '}
                  {selectedPass.guests === 1 ? 'Traveler' : 'Travelers'}
                </p>
              </div>
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  STATUS
                </p>
                <p className="mt-1 font-mono-label text-[12px] uppercase font-medium text-[#171614]">
                  {selectedPass.status}
                </p>
              </div>
              <div>
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  TOTAL PACKAGE
                </p>
                <p className="mt-1 font-semibold text-[#171614] tabular-nums">
                  {formatINR(selectedPass.totalPrice)}
                </p>
              </div>

              {(selectedPass.tour?.startingPoint ||
                selectedPass.tourSnapshot?.startingPoint) && (
                <div>
                  <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                    MEETING POINT
                  </p>
                  <p className="mt-1 text-[#171614]">
                    {selectedPass.tour?.startingPoint ||
                      selectedPass.tourSnapshot?.startingPoint}
                  </p>
                </div>
              )}

              {selectedPass.contactPhone && (
                <div>
                  <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                    CONTACT PHONE
                  </p>
                  <p className="mt-1 text-[#171614]">
                    {selectedPass.contactPhone}
                  </p>
                </div>
              )}
            </div>

            {selectedPass.specialRequests && (
              <div className="mb-5 border-t border-[#E4DDD0] pt-4 text-[13px]">
                <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                  SPECIAL REQUESTS
                </p>
                <p className="mt-1 text-[#171614]">{selectedPass.specialRequests}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-[#CFC5B4] pt-5">
              <p className="font-mono-label text-[11px] uppercase text-[#5C574F]">
                ISSUED {formatDate(selectedPass.createdAt)} · PRESENT AT MEETING POINT
              </p>

              <div className="flex items-center gap-3 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded bg-[#171614] px-4 py-2 text-[13px] font-medium text-[#FBF9F5] hover:bg-[#33302B] cursor-pointer"
                >
                  <Printer size={14} strokeWidth={1.5} />
                  Print voucher
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPass(null)}
                  className="inline-flex items-center gap-1 rounded border border-[#CFC5B4] px-3 py-2 text-[13px] font-medium text-[#171614] hover:border-[#171614] cursor-pointer"
                >
                  <X size={14} strokeWidth={1.5} />
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
