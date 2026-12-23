import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Landmark,
  Leaf,
  Mountain,
  PawPrint,
  ScrollText,
  Search,
  Sun,
  Utensils,
  Waves,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import TourCard from '../components/TourCard';
import { TOUR_CATEGORIES, TOUR_REGIONS } from '../utils/media';

const CATEGORY_ICONS = {
  Alpine: Mountain,
  Coastal: Waves,
  Cultural: Landmark,
  Desert: Sun,
  Culinary: Utensils,
  Wildlife: PawPrint,
  Heritage: ScrollText,
  Wellness: Leaf,
};

const DURATION_OPTIONS = [
  { label: 'Any length', value: '' },
  { label: '1–4 days', value: '1-4d' },
  { label: '5–6 days', value: '5-6d' },
  { label: '7+ days', value: '7+d' },
];

const PRICE_OPTIONS = [
  { label: 'Any price', value: '' },
  { label: 'Under ₹25,000', value: '25000' },
  { label: 'Under ₹50,000', value: '50000' },
  { label: 'Under ₹1,00,000', value: '100000' },
];

const SORT_OPTIONS = [
  { label: 'Top Rated', value: 'rating' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Duration', value: 'duration' },
];

export default function Tours() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(
    () => searchParams.get('search') || ''
  );
  const [tours, setTours] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const category = searchParams.get('category') || '';
  const region = searchParams.get('region') || '';
  const duration = searchParams.get('duration') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || 'rating';
  const committedSearch = searchParams.get('search') || '';
  const savedOnly = searchParams.get('saved') === 'true';

  const savedTourIds = useMemo(
    () => new Set((user?.savedTours || []).map((id) => String(id))),
    [user]
  );

  const visibleTours = useMemo(() => {
    if (!savedOnly || !user) return tours;
    return tours.filter((tour) => savedTourIds.has(String(tour._id)));
  }, [tours, savedOnly, user, savedTourIds]);

  useEffect(() => {
    setSearchInput(committedSearch);
  }, [committedSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() === committedSearch) return;
      const next = new URLSearchParams(searchParams);
      if (searchInput.trim()) {
        next.set('search', searchInput.trim());
      } else {
        next.delete('search');
      }
      setSearchParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, committedSearch, searchParams, setSearchParams]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (committedSearch) params.set('search', committedSearch);
    if (category) params.set('category', category);
    if (region) params.set('region', region);
    if (duration) params.set('duration', duration);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (sort) params.set('sort', sort);
    return params.toString();
  }, [committedSearch, category, region, duration, maxPrice, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .get(queryString ? `/api/tours?${queryString}` : '/api/tours')
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.tours || [];
        setTours(list);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load tours.');
        setTours([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [queryString, retryKey]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const toggleSavedOnly = () => {
    const next = new URLSearchParams(searchParams);
    if (savedOnly) {
      next.delete('saved');
    } else {
      next.set('saved', 'true');
    }
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    committedSearch ||
      category ||
      region ||
      duration ||
      maxPrice ||
      sort !== 'rating' ||
      savedOnly
  );

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8 lg:px-12">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-editorial text-[clamp(2.1rem,3.6vw,3.1rem)] font-normal leading-[1.1] text-[var(--ink-primary)]">
          {savedOnly ? 'Saved journeys' : 'All journeys'}
        </h1>
        <p className="font-mono-label text-[12px] uppercase text-[var(--ink-secondary)] tabular-nums">
          {loading
            ? 'LOADING...'
            : error
            ? 'DEPARTURES UNAVAILABLE'
            : `${visibleTours.length} AVAILABLE ${
                visibleTours.length === 1 ? 'DEPARTURE' : 'DEPARTURES'
              }`}
        </p>
      </div>

      {/* Unified Filter Bar */}
      <div className="mt-8 space-y-4 border-y border-[var(--border-hairline)] py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex flex-wrap items-center gap-5"
            role="tablist"
            aria-label="Tour categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === ''}
              onClick={() => updateParam('category', '')}
              className={`filter-tab-indicator pb-1 text-[14px] font-medium cursor-pointer ${
                category === '' ? 'is-active' : ''
              }`}
            >
              All
            </button>
            {TOUR_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat] || Mountain;
              const isActive = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => updateParam('category', cat)}
                  className={`filter-tab-indicator inline-flex items-center gap-1.5 pb-1 text-[14px] font-medium cursor-pointer ${
                    isActive ? 'is-active' : ''
                  }`}
                >
                  <Icon size={13} strokeWidth={1.5} />
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {user && (
              <button
                type="button"
                aria-pressed={savedOnly}
                onClick={toggleSavedOnly}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                  savedOnly
                    ? 'border-[var(--accent-primary)] bg-[var(--status-warn-bg)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Bookmark
                  size={12}
                  strokeWidth={1.5}
                  className={
                    savedOnly
                      ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : ''
                  }
                />
                Saved only ({savedTourIds.size})
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[13px] font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)] underline underline-offset-4 cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={15}
              strokeWidth={1.5}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-tertiary)]"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search destination, region, or title..."
              aria-label="Filter journeys by text"
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] py-2 pl-9 pr-3 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:flex lg:shrink-0 lg:items-center">
            <select
              value={region}
              onChange={(e) => updateParam('region', e.target.value)}
              aria-label="Filter by region"
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none lg:w-48"
            >
              <option value="">All regions</option>
              {TOUR_REGIONS.map((reg) => (
                <option key={reg} value={reg}>
                  {reg}
                </option>
              ))}
            </select>

            <select
              value={duration}
              onChange={(e) => updateParam('duration', e.target.value)}
              aria-label="Filter by duration"
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none lg:w-36"
            >
              {DURATION_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={maxPrice}
              onChange={(e) => updateParam('maxPrice', e.target.value)}
              aria-label="Filter by maximum price"
              className="w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none lg:w-40"
            >
              {PRICE_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              aria-label="Sort journeys"
              className="w-full shrink-0 whitespace-nowrap rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none lg:min-w-[170px] lg:w-auto"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="space-y-3">
              <div className="aspect-[4/5] rounded-[2px] editorial-skeleton-shimmer" />
              <div className="h-3 w-36 rounded editorial-skeleton-shimmer" />
              <div className="h-6 w-52 rounded editorial-skeleton-shimmer" />
              <div className="h-4 w-32 rounded editorial-skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="mt-10 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-10">
          <h2 className="font-editorial text-[24px] text-[var(--ink-primary)]">
            Unable to load journeys right now
          </h2>
          <p className="mt-2 text-[14px] text-[var(--ink-secondary)]">
            Check the database connection banner above and retry. ({error})
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="mt-5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : visibleTours.length === 0 ? (
        <div className="mt-12 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-12 text-center">
          <h2 className="font-editorial text-[24px] text-[var(--ink-primary)]">
            {savedOnly ? 'No saved journeys match these filters' : 'No journeys match these filters'}
          </h2>
          <p className="mt-2 text-[14px] text-[var(--ink-secondary)]">
            {savedOnly
              ? 'Save departures from the catalog or clear the saved filter.'
              : 'Try broadening your region, duration, or price ceiling.'}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTours.map((tour, idx) => (
            <TourCard key={tour._id} tour={tour} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
