import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  HardDrive,
  IndianRupee,
  Map,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ImageUploader from '../components/ImageUploader';
import RatingStars from '../components/RatingStars';
import {
  TOUR_CATEGORIES,
  TOUR_REGIONS,
  formatDate,
  formatINR,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';

const INITIAL_FORM = {
  title: '',
  destination: '',
  category: 'Alpine',
  region: 'North & Himalayas',
  bestSeason: '',
  startingPoint: '',
  pricePerPerson: '32000',
  durationDays: '5',
  maxGroupSize: '10',
  featured: false,
  summary: '',
  description: '',
};

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function AdminPortal() {
  const { user: currentAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  // Overview stats
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');

  // Tours catalog
  const [tours, setTours] = useState([]);
  const [toursLoading, setToursLoading] = useState(false);
  const [toursError, setToursError] = useState('');
  const [tourSearch, setTourSearch] = useState('');
  const [tourFilterCategory, setTourFilterCategory] = useState('');
  const [tourFilterRegion, setTourFilterRegion] = useState('');
  const [togglingFeaturedId, setTogglingFeaturedId] = useState(null);

  // Tour Create / Edit Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTourId, setEditingTourId] = useState(null);
  const [editingCurrentImageUrl, setEditingCurrentImageUrl] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [highlights, setHighlights] = useState(['']);
  const [inclusions, setInclusions] = useState(['']);
  const [galleryUrls, setGalleryUrls] = useState([]);
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [itinerary, setItinerary] = useState([{ day: 1, title: '', details: '' }]);
  const [coverFile, setCoverFile] = useState(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Bookings Ops
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('');
  const [updatingBookingId, setUpdatingBookingId] = useState(null);

  // Users & Reviews
  const [usersList, setUsersList] = useState([]);
  const [reviewsList, setReviewsList] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState(null);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const data = await api.get('/api/admin/stats');
      setStats(data);
    } catch (err) {
      setStatsError(err.message || 'Unable to load operations overview.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadTours = useCallback(async () => {
    setToursLoading(true);
    setToursError('');
    try {
      const data = await api.get('/api/tours');
      setTours(Array.isArray(data) ? data : data?.tours || []);
    } catch (err) {
      setToursError(err.message || 'Unable to load tour catalog.');
    } finally {
      setToursLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    setBookingsError('');
    try {
      const data = await api.get('/api/bookings');
      setBookings(Array.isArray(data) ? data : data?.bookings || []);
    } catch (err) {
      setBookingsError(err.message || 'Unable to load bookings.');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  const loadUsersAndReviews = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      const [uData, rData] = await Promise.all([
        api.get('/api/admin/users'),
        api.get('/api/admin/reviews'),
      ]);
      setUsersList(uData?.users || []);
      setReviewsList(rData?.reviews || []);
    } catch (err) {
      setUsersError(err.message || 'Unable to load users and reviews.');
    } finally {
      setUsersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'overview') loadStats();
    if (activeTab === 'tours') loadTours();
    if (activeTab === 'bookings') loadBookings();
    if (activeTab === 'users') loadUsersAndReviews();
  }, [activeTab, loadStats, loadTours, loadBookings, loadUsersAndReviews]);

  const filteredTours = useMemo(() => {
    const q = tourSearch.trim().toLowerCase();
    return tours.filter((t) => {
      if (tourFilterCategory && t.category !== tourFilterCategory) return false;
      if (tourFilterRegion && t.region !== tourFilterRegion) return false;
      if (q) {
        const hay = `${t.title} ${t.destination} ${t.region || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tours, tourSearch, tourFilterCategory, tourFilterRegion]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter && b.status !== bookingStatusFilter) return false;
      if (q) {
        const tourTitle = b.tour?.title || b.tourSnapshot?.title || '';
        const hay = `${b.bookingCode} ${b.user?.name || ''} ${b.user?.email || ''} ${tourTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const resetForm = () => {
    setEditingTourId(null);
    setEditingCurrentImageUrl('');
    setForm(INITIAL_FORM);
    setHighlights(['']);
    setInclusions(['']);
    setGalleryUrls([]);
    setGalleryUrlDraft('');
    setItinerary([{ day: 1, title: '', details: '' }]);
    setCoverFile(null);
    setCoverUrl('');
    setFormError('');
  };

  const startCreateTour = () => {
    resetForm();
    setDrawerOpen(true);
  };

  const startEditTour = (tour) => {
    setEditingTourId(tour._id);
    setEditingCurrentImageUrl(tour.coverImageUrl || '');
    setForm({
      title: tour.title || '',
      destination: tour.destination || '',
      category: tour.category || 'Alpine',
      region: tour.region || 'North & Himalayas',
      bestSeason: tour.bestSeason || '',
      startingPoint: tour.startingPoint || '',
      pricePerPerson: String(tour.pricePerPerson ?? ''),
      durationDays: String(tour.durationDays ?? ''),
      maxGroupSize: String(tour.maxGroupSize ?? ''),
      featured: Boolean(tour.featured),
      summary: tour.summary || '',
      description: tour.description || '',
    });
    setHighlights(tour.highlights?.length > 0 ? [...tour.highlights] : ['']);
    setInclusions(tour.inclusions?.length > 0 ? [...tour.inclusions] : ['']);
    setGalleryUrls(Array.isArray(tour.galleryUrls) ? [...tour.galleryUrls] : []);
    setGalleryUrlDraft('');
    setItinerary(
      tour.itinerary?.length > 0
        ? tour.itinerary.map((stop, idx) => ({
            day: stop.day || idx + 1,
            title: stop.title || '',
            details: stop.details || '',
          }))
        : [{ day: 1, title: '', details: '' }]
    );
    setCoverFile(null);
    setCoverUrl('');
    setFormError('');
    setDrawerOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGalleryFileUpload = async (file) => {
    if (!file) return;
    setGalleryUploading(true);
    setFormError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const data = await api.post('/api/media', fd);
      if (data?.url) {
        setGalleryUrls((prev) => [...prev, data.url]);
      }
    } catch (err) {
      setFormError(err.message || 'Unable to upload gallery image.');
    } finally {
      setGalleryUploading(false);
    }
  };

  const handleAddGalleryUrl = () => {
    const trimmed = galleryUrlDraft.trim();
    if (!trimmed) return;
    setGalleryUrls((prev) => [...prev, trimmed]);
    setGalleryUrlDraft('');
  };

  const handleSubmitTour = async (e) => {
    e.preventDefault();
    setFormError('');

    const isEditing = Boolean(editingTourId);
    if (!isEditing && !coverFile && !coverUrl.trim()) {
      setFormError(
        'Upload a cover image (<= 8 MB) or choose/paste an HTTPS image URL.'
      );
      return;
    }

    const cleanHighlights = highlights.map((h) => h.trim()).filter(Boolean);
    const cleanInclusions = inclusions.map((h) => h.trim()).filter(Boolean);
    const cleanGallery = galleryUrls.map((u) => u.trim()).filter(Boolean);
    const cleanItinerary = itinerary
      .filter((stop) => stop.title.trim())
      .map((stop, idx) => ({
        day: idx + 1,
        title: stop.title.trim(),
        details: stop.details.trim(),
      }));

    setSubmitting(true);
    try {
      let payload;
      if (coverFile) {
        const fd = new FormData();
        fd.append('title', form.title.trim());
        fd.append('destination', form.destination.trim());
        fd.append('category', form.category);
        fd.append('region', form.region);
        fd.append('bestSeason', form.bestSeason.trim());
        fd.append('startingPoint', form.startingPoint.trim());
        fd.append('pricePerPerson', String(Number(form.pricePerPerson)));
        fd.append('durationDays', String(Number(form.durationDays)));
        fd.append('maxGroupSize', String(Number(form.maxGroupSize)));
        fd.append('featured', String(form.featured));
        fd.append('summary', form.summary.trim());
        fd.append('description', form.description.trim());
        fd.append('highlights', JSON.stringify(cleanHighlights));
        fd.append('inclusions', JSON.stringify(cleanInclusions));
        fd.append('galleryUrls', JSON.stringify(cleanGallery));
        fd.append('itinerary', JSON.stringify(cleanItinerary));
        fd.append('coverImage', coverFile);
        payload = fd;
      } else {
        payload = {
          title: form.title.trim(),
          destination: form.destination.trim(),
          category: form.category,
          region: form.region,
          bestSeason: form.bestSeason.trim(),
          startingPoint: form.startingPoint.trim(),
          pricePerPerson: Number(form.pricePerPerson),
          durationDays: Number(form.durationDays),
          maxGroupSize: Number(form.maxGroupSize),
          featured: Boolean(form.featured),
          summary: form.summary.trim(),
          description: form.description.trim(),
          highlights: cleanHighlights,
          inclusions: cleanInclusions,
          galleryUrls: cleanGallery,
          itinerary: cleanItinerary,
          ...(coverUrl.trim() ? { coverImageUrl: coverUrl.trim() } : {}),
        };
      }

      if (isEditing) {
        const data = await api.patch(`/api/tours/${editingTourId}`, payload);
        const updated = data?.tour || data;
        setTours((prev) =>
          prev.map((t) => (t._id === editingTourId ? updated : t))
        );
      } else {
        const data = await api.post('/api/tours', payload);
        const created = data?.tour || data;
        setTours((prev) => [created, ...prev]);
      }

      resetForm();
      setDrawerOpen(false);
    } catch (err) {
      setFormError(
        err.message ||
          (isEditing ? 'Unable to update tour.' : 'Unable to create tour.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleFeatured = async (tour) => {
    setTogglingFeaturedId(tour._id);
    try {
      const data = await api.patch(`/api/tours/${tour._id}`, {
        featured: !tour.featured,
      });
      const updated = data?.tour || data;
      setTours((prev) =>
        prev.map((t) => (t._id === tour._id ? updated : t))
      );
    } catch (err) {
      setToursError(err.message || 'Unable to update featured status.');
    } finally {
      setTogglingFeaturedId(null);
    }
  };

  const handleDeleteTour = async (tourId) => {
    setDeletingId(tourId);
    try {
      await api.delete(`/api/tours/${tourId}`);
      setTours((prev) => prev.filter((t) => t._id !== tourId));
      setConfirmDeleteId(null);
      if (editingTourId === tourId) {
        resetForm();
        setDrawerOpen(false);
      }
    } catch (err) {
      setToursError(err.message || 'Unable to delete tour.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleBookingStatusChange = async (bookingId, nextStatus) => {
    setUpdatingBookingId(bookingId);
    setBookingsError('');
    try {
      const data = await api.patch(`/api/bookings/${bookingId}/status`, {
        status: nextStatus,
      });
      const updated = data?.booking || data;
      setBookings((prev) =>
        prev.map((b) => (b._id === bookingId ? updated : b))
      );
    } catch (err) {
      setBookingsError(err.message || 'Unable to update booking status.');
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'bookingCode',
      'travelerName',
      'travelerEmail',
      'contactPhone',
      'tourTitle',
      'travelDate',
      'guests',
      'totalPriceINR',
      'status',
      'specialRequests',
      'createdAt',
    ];
    const rows = filteredBookings.map((b) => [
      b.bookingCode,
      b.user?.name || '',
      b.user?.email || '',
      b.contactPhone || '',
      b.tour?.title || b.tourSnapshot?.title || '',
      b.travelDate ? new Date(b.travelDate).toISOString().slice(0, 10) : '',
      b.guests,
      b.totalPrice,
      b.status,
      b.specialRequests || '',
      b.createdAt ? new Date(b.createdAt).toISOString() : '',
    ]);
    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `travel-world-bookings-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleToggleUserRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    setUpdatingRoleUserId(targetUser.id);
    setUsersError('');
    try {
      const data = await api.patch(`/api/admin/users/${targetUser.id}/role`, {
        role: nextRole,
      });
      const updated = data?.user || data;
      setUsersList((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, ...updated } : u))
      );
    } catch (err) {
      setUsersError(err.message || 'Unable to update user role.');
    } finally {
      setUpdatingRoleUserId(null);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    try {
      await api.delete(`/api/reviews/${reviewId}`);
      setReviewsList((prev) => prev.filter((r) => r._id !== reviewId));
      setConfirmDeleteReviewId(null);
    } catch (err) {
      setUsersError(err.message || 'Unable to delete review.');
    }
  };

  const mediaPct = stats?.storage
    ? Math.min(
        100,
        Number(
          (
            ((stats.storage.mediaMb || 0) /
              (stats.storage.atlasQuotaMb || 512)) *
            100
          ).toFixed(2)
        )
      )
    : 0;

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 lg:px-12">
      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-editorial text-[32px] font-normal leading-tight text-[var(--ink-primary)]">
                Operations overview
              </h1>
              <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                Live revenue, departure occupancy, and MongoDB Atlas M0 media footprint.
              </p>
            </div>
            <button
              type="button"
              onClick={loadStats}
              disabled={statsLoading}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-[13px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
            >
              <RefreshCw size={14} strokeWidth={1.5} />
              Refresh
            </button>
          </div>

          {statsError && (
            <div className="rounded bg-[var(--status-error-bg)] px-4 py-3 text-[14px] text-[var(--status-error-ink)]">
              {statsError}
            </div>
          )}

          {statsLoading && !stats ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-28 rounded editorial-skeleton-shimmer" />
              ))}
            </div>
          ) : stats ? (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                  <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                    <span className="font-mono-label text-[11px] uppercase">
                      Confirmed Revenue
                    </span>
                    <IndianRupee size={16} strokeWidth={1.5} className="text-[var(--accent-primary)]" />
                  </div>
                  <p className="mt-3 font-editorial text-[30px] font-medium leading-none text-[var(--ink-primary)] tabular-nums">
                    {formatINR(stats.revenueInr)}
                  </p>
                  <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
                    Across confirmed &amp; completed departures
                  </p>
                </div>

                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                  <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                    <span className="font-mono-label text-[11px] uppercase">
                      Bookings
                    </span>
                    <Ticket size={16} strokeWidth={1.5} className="text-[var(--accent-pine)]" />
                  </div>
                  <p className="mt-3 font-editorial text-[30px] font-medium leading-none text-[var(--ink-primary)] tabular-nums">
                    {stats.bookings.total}
                  </p>
                  <p className="mt-2 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                    {stats.bookings.confirmed} confirmed · {stats.bookings.completed}{' '}
                    completed · {stats.bookings.cancelled} cancelled
                  </p>
                </div>

                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                  <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                    <span className="font-mono-label text-[11px] uppercase">
                      Seat Occupancy
                    </span>
                    <Users size={16} strokeWidth={1.5} className="text-[var(--accent-primary)]" />
                  </div>
                  <p className="mt-3 font-editorial text-[30px] font-medium leading-none text-[var(--ink-primary)] tabular-nums">
                    {stats.seatOccupancyPct}%
                  </p>
                  <p className="mt-2 text-[12px] text-[var(--ink-secondary)]">
                    Active departure date slots
                  </p>
                </div>

                <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5">
                  <div className="flex items-center justify-between text-[var(--ink-secondary)]">
                    <span className="font-mono-label text-[11px] uppercase">
                      Published Tours
                    </span>
                    <Map size={16} strokeWidth={1.5} className="text-[var(--accent-pine)]" />
                  </div>
                  <p className="mt-3 font-editorial text-[30px] font-medium leading-none text-[var(--ink-primary)] tabular-nums">
                    {stats.tours.total}
                  </p>
                  <p className="mt-2 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                    {stats.tours.featured} featured on Home
                  </p>
                </div>
              </div>

              {/* Atlas Media Storage Meter */}
              <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <HardDrive size={17} strokeWidth={1.5} className="text-[var(--accent-pine)]" />
                    <h2 className="font-editorial text-[20px] font-medium text-[var(--ink-primary)]">
                      MongoDB Atlas M0 Storage &amp; Media
                    </h2>
                  </div>
                  <p className="font-mono-label text-[12px] uppercase text-[var(--ink-secondary)] tabular-nums">
                    {stats.storage.mediaMb} MB / {stats.storage.atlasQuotaMb} MB (
                    {stats.storage.mediaCount} binary files · DB {stats.storage.dbStorageMb} MB)
                  </p>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full bg-[var(--accent-pine)] transition-all"
                    style={{ width: `${Math.max(mediaPct, 1)}%` }}
                  />
                </div>
              </div>

              {/* Recent Bookings */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-[22px] font-normal text-[var(--ink-primary)]">
                    Recent bookings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSearchParams({ tab: 'bookings' })}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    Open Bookings Ops
                    <ArrowRight size={14} strokeWidth={1.5} />
                  </button>
                </div>

                <div className="overflow-x-auto border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
                  {stats.recentBookings?.length === 0 ? (
                    <p className="p-6 text-center text-[14px] text-[var(--ink-secondary)]">
                      No reservations yet.
                    </p>
                  ) : (
                    <table className="w-full border-collapse text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-[var(--border-hairline)] font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                          <th className="px-4 py-3 font-medium">Code</th>
                          <th className="px-4 py-3 font-medium">Traveler</th>
                          <th className="px-4 py-3 font-medium">Journey</th>
                          <th className="px-4 py-3 font-medium">Departure</th>
                          <th className="px-4 py-3 font-medium">Total</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)]">
                        {stats.recentBookings.map((b) => (
                          <tr key={b._id}>
                            <td className="whitespace-nowrap px-4 py-3 font-mono-label text-[12px] uppercase">
                              {b.bookingCode}
                            </td>
                            <td className="px-4 py-3">{b.user?.name || 'Traveler'}</td>
                            <td className="px-4 py-3 font-editorial text-[16px]">
                              {b.tour?.title || b.tourSnapshot?.title}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-secondary)]">
                              {formatDate(b.travelDate)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-medium tabular-nums">
                              {formatINR(b.totalPrice)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono-label text-[11px] uppercase ${
                                  b.status === 'cancelled'
                                    ? 'bg-[var(--status-error-bg)] text-[var(--status-error-ink)]'
                                    : 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                                }`}
                              >
                                {b.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* TAB 2: TOURS CATALOG */}
      {activeTab === 'tours' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-editorial text-[32px] font-normal leading-tight text-[var(--ink-primary)]">
                Tours catalog
              </h1>
              <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                Create, edit, toggle featured departures, or upload high-DPI gallery photos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (drawerOpen) {
                  resetForm();
                  setDrawerOpen(false);
                } else {
                  startCreateTour();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-4 py-2.5 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              {drawerOpen ? (
                <X size={16} strokeWidth={1.5} />
              ) : (
                <Plus size={16} strokeWidth={1.5} />
              )}
              {drawerOpen ? 'Close form' : 'Add new tour'}
            </button>
          </div>

          {drawerOpen && (
            <form
              onSubmit={handleSubmitTour}
              className="space-y-6 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-6 md:p-8"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
                <h2 className="font-editorial text-[24px] font-normal text-[var(--ink-primary)]">
                  {editingTourId ? 'Edit journey' : 'Publish new journey'}
                </h2>
                <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => updateField('featured', e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  Featured on home
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium">Tour title</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="Spiti Valley & Chandratal High Road"
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Destination</label>
                  <input
                    type="text"
                    required
                    value={form.destination}
                    onChange={(e) => updateField('destination', e.target.value)}
                    placeholder="Kaza & Tabo, Himachal Pradesh, India"
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
                <div>
                  <label className="block text-[13px] font-medium">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => updateField('category', e.target.value)}
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  >
                    {TOUR_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">Region</label>
                  <select
                    value={form.region}
                    onChange={(e) => updateField('region', e.target.value)}
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  >
                    {TOUR_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[13px] font-medium">
                    Price (₹ INR)
                  </label>
                  <input
                    type="number"
                    required
                    min={500}
                    value={form.pricePerPerson}
                    onChange={(e) => updateField('pricePerPerson', e.target.value)}
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] tabular-nums focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[13px] font-medium">Days</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={30}
                      value={form.durationDays}
                      onChange={(e) => updateField('durationDays', e.target.value)}
                      className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-[14px] tabular-nums focus:border-[var(--ink-primary)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[13px] font-medium">Max group</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={30}
                      value={form.maxGroupSize}
                      onChange={(e) => updateField('maxGroupSize', e.target.value)}
                      className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-2 text-[14px] tabular-nums focus:border-[var(--ink-primary)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-[13px] font-medium">Best season</label>
                  <input
                    type="text"
                    value={form.bestSeason}
                    onChange={(e) => updateField('bestSeason', e.target.value)}
                    placeholder="Oct – Mar"
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium">
                    Starting point
                  </label>
                  <input
                    type="text"
                    value={form.startingPoint}
                    onChange={(e) => updateField('startingPoint', e.target.value)}
                    placeholder="Leh Airport (IXL)"
                    className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium">
                  One-line summary
                </label>
                <input
                  type="text"
                  required
                  value={form.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  placeholder="Monastery trails, high-altitude villages, and clear mountain passes."
                  className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium">
                  Editorial description
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  placeholder="Describe the route pacing, stays, and seasonal conditions..."
                  className="mt-1 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                />
              </div>

              {/* Highlights & Inclusions */}
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium">Highlights</span>
                    <button
                      type="button"
                      onClick={() => setHighlights((p) => [...p, ''])}
                      className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + Add highlight
                    </button>
                  </div>
                  {highlights.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) =>
                          setHighlights((p) =>
                            p.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        placeholder={`Highlight ${idx + 1}`}
                        className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setHighlights((p) =>
                            p.length <= 1 ? [''] : p.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Remove highlight"
                        className="p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                      >
                        <X size={15} strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium">Inclusions</span>
                    <button
                      type="button"
                      onClick={() => setInclusions((p) => [...p, ''])}
                      className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      + Add inclusion
                    </button>
                  </div>
                  {inclusions.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) =>
                          setInclusions((p) =>
                            p.map((v, i) => (i === idx ? e.target.value : v))
                          )
                        }
                        placeholder={`Inclusion ${idx + 1} (e.g. Boutique stays)`}
                        className="flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-1.5 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setInclusions((p) =>
                            p.length <= 1 ? [''] : p.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Remove inclusion"
                        className="p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                      >
                        <X size={15} strokeWidth={1.5} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Itinerary Builder */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium">
                    Day-by-day itinerary
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setItinerary((p) => [
                        ...p,
                        { day: p.length + 1, title: '', details: '' },
                      ])
                    }
                    className="text-[12px] font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                  >
                    + Add day
                  </button>
                </div>
                <div className="space-y-3">
                  {itinerary.map((stop, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 md:grid-cols-12"
                    >
                      <div className="flex items-center font-mono-label text-[12px] text-[var(--accent-primary)] md:col-span-2">
                        DAY {String(idx + 1).padStart(2, '0')}
                      </div>
                      <div className="md:col-span-4">
                        <input
                          type="text"
                          value={stop.title}
                          onChange={(e) =>
                            setItinerary((p) =>
                              p.map((s, i) =>
                                i === idx ? { ...s, title: e.target.value } : s
                              )
                            )
                          }
                          placeholder="Day title"
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[13px] focus:border-[var(--ink-primary)] focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-5">
                        <input
                          type="text"
                          value={stop.details}
                          onChange={(e) =>
                            setItinerary((p) =>
                              p.map((s, i) =>
                                i === idx ? { ...s, details: e.target.value } : s
                              )
                            )
                          }
                          placeholder="Day route & stay notes"
                          className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[13px] focus:border-[var(--ink-primary)] focus:outline-none"
                        />
                      </div>
                      <div className="flex justify-end md:col-span-1">
                        <button
                          type="button"
                          onClick={() =>
                            setItinerary((p) => {
                              const next = p.filter((_, i) => i !== idx);
                              if (next.length === 0)
                                return [{ day: 1, title: '', details: '' }];
                              return next.map((s, i) => ({ ...s, day: i + 1 }));
                            })
                          }
                          aria-label="Remove day"
                          className="p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                        >
                          <X size={15} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <ImageUploader
                label={
                  editingTourId
                    ? 'Replace cover photograph (optional)'
                    : 'Cover photograph'
                }
                file={coverFile}
                url={coverUrl}
                onFileChange={setCoverFile}
                onUrlChange={setCoverUrl}
                currentImageUrl={editingCurrentImageUrl}
                showPresets
              />

              {/* Optional Gallery Images */}
              <div className="space-y-3 border-t border-[var(--border-hairline)] pt-5">
                <span className="block text-[13px] font-medium">
                  Gallery photos (optional)
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="url"
                    value={galleryUrlDraft}
                    onChange={(e) => setGalleryUrlDraft(e.target.value)}
                    placeholder="https://images.unsplash.com/..."
                    className="min-w-[240px] flex-1 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] focus:border-[var(--ink-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddGalleryUrl}
                    className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] font-medium hover:border-[var(--ink-primary)] cursor-pointer"
                  >
                    Add URL
                  </button>
                  <label className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-[13px] font-medium hover:border-[var(--ink-primary)] cursor-pointer">
                    <Upload size={14} strokeWidth={1.5} />
                    {galleryUploading ? 'Uploading...' : 'Upload photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={galleryUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleGalleryFileUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {galleryUrls.length > 0 && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {galleryUrls.map((gUrl, idx) => (
                      <div
                        key={idx}
                        className="relative w-24 aspect-[4/3] overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                      >
                        <img
                          src={resolveImageSrc(gUrl)}
                          alt={`Gallery ${idx + 1}`}
                          onError={handleImageFallback}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryUrls((p) => p.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove gallery photo"
                          className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-black cursor-pointer"
                        >
                          <X size={12} strokeWidth={2} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {formError && (
                <div className="rounded bg-[var(--status-error-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-error-ink)]">
                  {formError}
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded bg-[var(--btn-dark-bg)] px-5 py-2.5 text-[14px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? editingTourId
                      ? 'Saving...'
                      : 'Publishing...'
                    : editingTourId
                    ? 'Save changes'
                    : 'Publish tour'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setDrawerOpen(false);
                  }}
                  className="rounded border border-[var(--border-strong)] px-4 py-2.5 text-[14px] font-medium hover:border-[var(--ink-primary)] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Filter Strip */}
          <div className="grid gap-3 border-y border-[var(--border-hairline)] py-3.5 md:grid-cols-12">
            <div className="relative md:col-span-6">
              <Search
                size={15}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
              />
              <input
                type="text"
                value={tourSearch}
                onChange={(e) => setTourSearch(e.target.value)}
                placeholder="Search tours by title, destination, or region..."
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <select
                value={tourFilterCategory}
                onChange={(e) => setTourFilterCategory(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
              >
                <option value="">All categories</option>
                {TOUR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <select
                value={tourFilterRegion}
                onChange={(e) => setTourFilterRegion(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
              >
                <option value="">All regions</option>
                {TOUR_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {toursError && (
            <div className="rounded bg-[var(--status-error-bg)] px-4 py-3 text-[14px] text-[var(--status-error-ink)]">
              {toursError}
            </div>
          )}

          <div className="overflow-x-auto border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
            {toursLoading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-14 rounded editorial-skeleton-shimmer" />
                ))}
              </div>
            ) : filteredTours.length === 0 ? (
              <p className="p-8 text-center text-[14px] text-[var(--ink-secondary)]">
                No tours match this filter.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                    <th className="px-4 py-3 font-medium">Journey</th>
                    <th className="px-4 py-3 font-medium">Region &amp; Category</th>
                    <th className="px-4 py-3 font-medium">Days</th>
                    <th className="px-4 py-3 font-medium">Price / person</th>
                    <th className="px-4 py-3 font-medium">Featured</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredTours.map((tour) => (
                    <tr
                      key={tour._id}
                      className="hover:bg-[var(--bg-canvas)] transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <div className="w-16 shrink-0 aspect-[4/3] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
                            <img
                              src={resolveImageSrc(tour.coverImageUrl)}
                              alt={tour.title}
                              onError={handleImageFallback}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div>
                            <Link
                              to={`/tours/${tour._id}`}
                              className="font-editorial text-[17px] font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)]"
                            >
                              {tour.title}
                            </Link>
                            <p className="text-[12px] text-[var(--ink-secondary)]">
                              {tour.destination}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <p className="font-mono-label text-[11px] uppercase text-[var(--ink-primary)]">
                          {tour.category}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)]">
                          {tour.region || '—'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                        {tour.durationDays}d
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium tabular-nums">
                        {formatINR(tour.pricePerPerson)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <button
                          type="button"
                          disabled={togglingFeaturedId === tour._id}
                          onClick={() => handleToggleFeatured(tour)}
                          className={`rounded-full px-2.5 py-0.5 font-mono-label text-[11px] uppercase cursor-pointer ${
                            tour.featured
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                              : 'border border-[var(--border-strong)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {tour.featured ? 'Featured' : 'Standard'}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        {confirmDeleteId === tour._id ? (
                          <div className="inline-flex items-center gap-2 text-[12px]">
                            <button
                              type="button"
                              disabled={deletingId === tour._id}
                              onClick={() => handleDeleteTour(tour._id)}
                              className="rounded bg-[#9E2A2B] px-2.5 py-1 font-medium text-[#FFFFFF] cursor-pointer"
                            >
                              {deletingId === tour._id ? 'Deleting...' : 'Confirm'}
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
                          <div className="inline-flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => startEditTour(tour)}
                              className="inline-flex items-center gap-1 text-[13px] text-[var(--ink-primary)] hover:text-[var(--accent-primary)] cursor-pointer"
                            >
                              <Pencil size={13} strokeWidth={1.5} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tour._id)}
                              className="inline-flex items-center gap-1 text-[13px] text-[var(--status-error-ink)] hover:underline cursor-pointer"
                            >
                              <Trash2 size={14} strokeWidth={1.5} />
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BOOKINGS OPS */}
      {activeTab === 'bookings' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-editorial text-[32px] font-normal leading-tight text-[var(--ink-primary)]">
                Bookings operations
              </h1>
              <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                Review traveler contact details, update departure statuses, or export CSV.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={loadBookings}
                disabled={bookingsLoading}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-[13px] font-medium hover:border-[var(--ink-primary)] cursor-pointer"
              >
                <RefreshCw size={14} strokeWidth={1.5} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredBookings.length === 0}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--btn-dark-bg)] px-4 py-2 text-[13px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Download size={14} strokeWidth={1.5} />
                Export CSV
              </button>
            </div>
          </div>

          <div className="grid gap-3 border-y border-[var(--border-hairline)] py-3.5 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search
                size={15}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
              />
              <input
                type="text"
                value={bookingSearch}
                onChange={(e) => setBookingSearch(e.target.value)}
                placeholder="Search by booking code, traveler name, email, or tour..."
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] focus:border-[var(--ink-primary)] focus:outline-none"
              >
                <option value="">All statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {bookingsError && (
            <div className="rounded bg-[var(--status-error-bg)] px-4 py-3 text-[14px] text-[var(--status-error-ink)]">
              {bookingsError}
            </div>
          )}

          <div className="overflow-x-auto border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
            {bookingsLoading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2, 3].map((idx) => (
                  <div key={idx} className="h-14 rounded editorial-skeleton-shimmer" />
                ))}
              </div>
            ) : filteredBookings.length === 0 ? (
              <p className="p-8 text-center text-[14px] text-[var(--ink-secondary)]">
                No bookings match this filter.
              </p>
            ) : (
              <table className="w-full border-collapse text-left text-[14px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                    <th className="px-4 py-3 font-medium">Code</th>
                    <th className="px-4 py-3 font-medium">Traveler &amp; Notes</th>
                    <th className="px-4 py-3 font-medium">Journey</th>
                    <th className="px-4 py-3 font-medium">Departure</th>
                    <th className="px-4 py-3 font-medium">Guests</th>
                    <th className="px-4 py-3 font-medium">Total</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredBookings.map((booking) => {
                    const tourTitle =
                      booking.tour?.title ||
                      booking.tourSnapshot?.title ||
                      'Archived Journey';
                    return (
                      <tr
                        key={booking._id}
                        className="hover:bg-[var(--bg-canvas)] transition-colors"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-mono-label text-[12px] uppercase">
                          {booking.bookingCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-[var(--ink-primary)]">
                            {booking.user?.name || 'Traveler'}
                          </p>
                          <p className="text-[12px] text-[var(--ink-secondary)]">
                            {booking.user?.email || '—'}
                            {booking.contactPhone ? ` · ${booking.contactPhone}` : ''}
                          </p>
                          {booking.specialRequests && (
                            <p className="mt-1 max-w-xs text-[12px] italic text-[var(--ink-secondary)]">
                              &ldquo;{booking.specialRequests}&rdquo;
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          {booking.tour?._id ? (
                            <Link
                              to={`/tours/${booking.tour._id}`}
                              className="font-editorial text-[16px] font-medium hover:text-[var(--accent-primary)]"
                            >
                              {tourTitle}
                            </Link>
                          ) : (
                            <span className="font-editorial text-[16px]">
                              {tourTitle}
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ink-secondary)]">
                          {formatDate(booking.travelDate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                          {booking.guests}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium tabular-nums">
                          {formatINR(booking.totalPrice)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <select
                            aria-label={`Update status for ${booking.bookingCode}`}
                            value={booking.status}
                            disabled={updatingBookingId === booking._id}
                            onChange={(e) =>
                              handleBookingStatusChange(booking._id, e.target.value)
                            }
                            className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-label text-[11px] uppercase focus:border-[var(--ink-primary)] focus:outline-none"
                          >
                            <option value="confirmed">confirmed</option>
                            <option value="completed">completed</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: USERS & REVIEWS */}
      {activeTab === 'users' && (
        <div className="space-y-12">
          {usersError && (
            <div className="rounded bg-[var(--status-error-bg)] px-4 py-3 text-[14px] text-[var(--status-error-ink)]">
              {usersError}
            </div>
          )}

          {/* Users Table */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="font-editorial text-[30px] font-normal leading-tight text-[var(--ink-primary)]">
                  Users &amp; roles
                </h1>
                <p className="mt-1 text-[14px] text-[var(--ink-secondary)]">
                  Registered travelers and administrators (self-demotion and last-admin protected).
                </p>
              </div>
              <button
                type="button"
                onClick={loadUsersAndReviews}
                disabled={usersLoading}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-[13px] font-medium hover:border-[var(--ink-primary)] cursor-pointer"
              >
                <RefreshCw size={14} strokeWidth={1.5} />
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {usersLoading ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="h-12 rounded editorial-skeleton-shimmer" />
                  ))}
                </div>
              ) : (
                <table className="w-full border-collapse text-left text-[14px]">
                  <thead>
                    <tr className="border-b border-[var(--border-hairline)] font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                      <th className="px-4 py-3 font-medium">User</th>
                      <th className="px-4 py-3 font-medium">Phone &amp; City</th>
                      <th className="px-4 py-3 font-medium">Bookings</th>
                      <th className="px-4 py-3 font-medium">Joined</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {usersList.map((u) => {
                      const isSelf = String(u.id) === String(currentAdmin?.id);
                      return (
                        <tr key={u.id}>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-[var(--ink-primary)]">
                              {u.name}
                            </p>
                            <p className="text-[12px] text-[var(--ink-secondary)]">
                              {u.email}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-[13px] text-[var(--ink-secondary)]">
                            {[u.phone, u.homeCity].filter(Boolean).join(' · ') || '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                            {u.bookingsCount}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ink-secondary)]">
                            {formatDate(u.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-mono-label text-[11px] uppercase ${
                                u.role === 'admin'
                                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success-ink)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <button
                              type="button"
                              disabled={isSelf || updatingRoleUserId === u.id}
                              onClick={() => handleToggleUserRole(u)}
                              title={
                                isSelf ? 'You cannot change your own role' : undefined
                              }
                              className="rounded border border-[var(--border-strong)] px-3 py-1 text-[12px] font-medium hover:border-[var(--ink-primary)] disabled:opacity-40 cursor-pointer"
                            >
                              {u.role === 'admin' ? 'Make user' : 'Make admin'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>

          {/* Reviews Moderation */}
          <section className="space-y-4">
            <h2 className="font-editorial text-[24px] font-normal text-[var(--ink-primary)]">
              Reviews moderation ({reviewsList.length})
            </h2>

            <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)] bg-[var(--bg-elevated)]">
              {reviewsList.length === 0 ? (
                <p className="p-8 text-center text-[14px] text-[var(--ink-secondary)]">
                  No traveler reviews submitted yet.
                </p>
              ) : (
                reviewsList.map((rev) => (
                  <div
                    key={rev._id}
                    className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-editorial text-[18px] font-medium text-[var(--ink-primary)]">
                          {rev.tour?.title || 'Deleted tour'}
                        </span>
                        <RatingStars rating={rev.rating} size={13} />
                      </div>
                      <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                        {rev.user?.name || 'Traveler'} ({rev.user?.email || '—'}) ·{' '}
                        {formatDate(rev.createdAt)}
                      </p>
                      <p className="max-w-2xl text-[14px] text-[var(--ink-secondary)]">
                        {rev.comment}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-4">
                      {rev.photoUrl && (
                        <div className="w-20 aspect-[4/3] overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                          <img
                            src={resolveImageSrc(rev.photoUrl)}
                            alt="Review attachment"
                            onError={handleImageFallback}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      {confirmDeleteReviewId === rev._id ? (
                        <div className="flex items-center gap-2 text-[12px]">
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(rev._id)}
                            className="rounded bg-[#9E2A2B] px-2.5 py-1 font-medium text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteReviewId(null)}
                            className="text-[var(--ink-secondary)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteReviewId(rev._id)}
                          className="inline-flex items-center gap-1 text-[13px] text-[var(--status-error-ink)] hover:underline cursor-pointer"
                        >
                          <Trash2 size={14} strokeWidth={1.5} />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
