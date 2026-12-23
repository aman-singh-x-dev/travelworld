import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Globe2,
  IndianRupee,
  Landmark,
  Leaf,
  Mountain,
  Pause,
  PawPrint,
  ScrollText,
  Search,
  ShieldCheck,
  Sun,
  Ticket,
  Trees,
  Users,
  Utensils,
  Waves,
  Wind,
} from 'lucide-react';
import { api } from '../api/client';
import TourCard from '../components/TourCard';
import {
  HERO_FOREST_LAKE_IMAGE,
  REGION_SHOWCASE,
  TOUR_CATEGORIES,
  handleImageFallback,
} from '../utils/media';

const AMBIENT_KEY = 'tw_ambient_motion';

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

const REGION_ICONS = {
  'North & Himalayas': Mountain,
  'Coast & Islands': Waves,
  'Rajasthan & West': Sun,
  'South & Backwaters': Trees,
  'Heritage & East': Landmark,
  Global: Globe2,
};

const LEAF_SPECS = [
  { left: '6%', delay: '0s', fallDur: '11.5s', swayDur: '4.1s', drift: '45px', sway: '22px', spin: '240deg', color: '#88B09A', size: 15 },
  { left: '15%', delay: '2.1s', fallDur: '13s', swayDur: '4.8s', drift: '-32px', sway: '18px', spin: '-210deg', color: '#D88C5A', size: 13 },
  { left: '24%', delay: '4.4s', fallDur: '10.5s', swayDur: '3.9s', drift: '52px', sway: '24px', spin: '280deg', color: '#C9A66B', size: 14 },
  { left: '34%', delay: '1.2s', fallDur: '12.5s', swayDur: '4.5s', drift: '-28px', sway: '20px', spin: '200deg', color: '#88B09A', size: 16 },
  { left: '46%', delay: '5.5s', fallDur: '11s', swayDur: '4.3s', drift: '36px', sway: '19px', spin: '-250deg', color: '#D88C5A', size: 12 },
  { left: '57%', delay: '3.0s', fallDur: '13.5s', swayDur: '5.0s', drift: '-40px', sway: '26px', spin: '230deg', color: '#C9A66B', size: 15 },
  { left: '68%', delay: '0.8s', fallDur: '11.8s', swayDur: '4.2s', drift: '30px', sway: '18px', spin: '-190deg', color: '#88B09A', size: 14 },
  { left: '78%', delay: '6.2s', fallDur: '12.2s', swayDur: '4.6s', drift: '-36px', sway: '22px', spin: '270deg', color: '#D88C5A', size: 13 },
  { left: '88%', delay: '2.8s', fallDur: '10.8s', swayDur: '3.8s', drift: '-44px', sway: '20px', spin: '-240deg', color: '#C9A66B', size: 15 },
  { left: '94%', delay: '4.9s', fallDur: '12.8s', swayDur: '4.4s', drift: '-24px', sway: '16px', spin: '215deg', color: '#88B09A', size: 12 },
];

const TRUST_PILLARS = [
  {
    icon: IndianRupee,
    title: 'Upfront INR Pricing',
    detail: 'Land-package rates in ₹ with zero hidden checkout fees.',
  },
  {
    icon: Users,
    title: 'Small Groups (8–12)',
    detail: 'Paced for local stays, daylight routes, and unhurried transit.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Trip Reviews',
    detail: 'Moderated notes and trip photos tied directly to real routes.',
  },
  {
    icon: Ticket,
    title: 'Printable Boarding Passes',
    detail: 'Instant confirmation codes formatted for crisp voucher printouts.',
  },
];

function getInitialAmbient() {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const stored = localStorage.getItem(AMBIENT_KEY);
    if (stored === 'false') return false;
  } catch {
    // Ignore storage issues
  }
  return true;
}

export default function Home() {
  const navigate = useNavigate();
  const heroBgRef = useRef(null);
  const [search, setSearch] = useState('');
  const [heroCategory, setHeroCategory] = useState('');
  const [activeTab, setActiveTab] = useState('');
  const [tours, setTours] = useState([]);
  const [regionCounts, setRegionCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [ambientMotion, setAmbientMotion] = useState(getInitialAmbient);

  // Persist ambient motion preference
  useEffect(() => {
    try {
      localStorage.setItem(AMBIENT_KEY, String(ambientMotion));
    } catch {
      // Ignore storage issues
    }
  }, [ambientMotion]);

  // Subtle GPU-composited pointer + scroll parallax (±14px cap)
  useEffect(() => {
    const node = heroBgRef.current;
    if (!node) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!ambientMotion || reduced) {
      node.style.transform = 'translate3d(0px, 0px, 0) scale(1.04)';
      return undefined;
    }

    let rafId = null;
    let targetX = 0;
    let targetY = 0;

    const applyTransform = () => {
      rafId = null;
      const scrollY = Math.min(14, Math.max(-14, window.scrollY * 0.04));
      const clampedX = Math.min(14, Math.max(-14, targetX));
      const clampedY = Math.min(14, Math.max(-14, targetY + scrollY));
      node.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) scale(1.06)`;
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(applyTransform);
    };

    const onPointerMove = (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetX = nx * -16;
      targetY = ny * -12;
      schedule();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    schedule();

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', schedule);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [ambientMotion]);

  // Fetch region counts from /api/tours/summary
  useEffect(() => {
    let active = true;
    api
      .get('/api/tours/summary')
      .then((data) => {
        if (!active || !Array.isArray(data?.regions)) return;
        const map = {};
        for (const item of data.regions) {
          if (item.region) map[item.region] = item.count;
        }
        setRegionCounts(map);
      })
      .catch(() => {
        // Ignore summary errors gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const query = activeTab
      ? `/api/tours?category=${encodeURIComponent(activeTab)}`
      : '/api/tours?featured=true';

    api
      .get(query)
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.tours || [];
        setTours(list.slice(0, 6));
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Unable to load departures.');
        setTours([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, retryKey]);

  const handleHeroSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (heroCategory) params.set('category', heroCategory);
    const qs = params.toString();
    navigate(qs ? `/tours?${qs}` : '/tours');
  };

  return (
    <div>
      {/* Forest & Emerald Lake Parallax Hero + Falling Leaves */}
      <section
        className="relative min-h-[540px] md:min-h-[600px] overflow-hidden border-b border-[var(--border-hairline)]"
        style={{
          background: 'linear-gradient(135deg, #13261F 0%, #0D1411 100%)',
        }}
      >
        <div
          ref={heroBgRef}
          className="absolute inset-0 will-change-transform transition-transform duration-300 ease-out"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.06)' }}
        >
          <img
            src={HERO_FOREST_LAKE_IMAGE}
            alt="Emerald alpine lake bordered by dense evergreen pine forest"
            onError={handleImageFallback}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(13,20,17,0.44) 0%, rgba(13,20,17,0.74) 100%)',
          }}
        />

        {/* Pure-CSS Falling Leaves Overlay */}
        {ambientMotion && (
          <div className="tw-leaves-layer" aria-hidden="true">
            {LEAF_SPECS.map((leaf, idx) => (
              <span
                key={idx}
                className="tw-leaf"
                style={{
                  left: leaf.left,
                  '--delay': leaf.delay,
                  '--fall-dur': leaf.fallDur,
                  '--sway-dur': leaf.swayDur,
                  '--drift': leaf.drift,
                  '--sway': leaf.sway,
                  '--spin': leaf.spin,
                }}
              >
                <svg
                  width={leaf.size}
                  height={leaf.size}
                  viewBox="0 0 24 24"
                  fill={leaf.color}
                  fillOpacity="0.82"
                >
                  <path d="M17 3C11 3 6 7.5 5 14c-.4 2.5.4 4.8 2 6.4 1.6-1.4 3.4-2.4 5.5-2.9C17 16.4 21 11.7 21 5c0-.7-.1-1.4-.3-2H17z" />
                </svg>
              </span>
            ))}
          </div>
        )}

        <div className="relative z-10 mx-auto flex min-h-[540px] md:min-h-[600px] max-w-7xl flex-col justify-center px-5 py-16 md:px-8 lg:px-12">
          <div className="max-w-3xl">
            <p className="hero-editorial-entrance font-mono-label text-[11px] uppercase text-[#D8E2DC]">
              24 CURATED DEPARTURES · INDIA &amp; GLOBAL
            </p>
            <h1 className="hero-editorial-entrance mt-3 font-editorial text-[clamp(2.35rem,4.8vw,4.25rem)] font-normal leading-[1.06] text-[#FBF9F5]">
              Journeys shaped by place, paced for curiosity.
            </h1>
            <p className="hero-stagger-1 mt-5 max-w-xl text-[17px] md:text-[18px] leading-[1.6] text-[#E4E9E5]">
              Small-group departures across high Himalayan passes, quiet coasts, and
              heritage towns—with clear itineraries and transparent INR rates.
            </p>

            <form
              onSubmit={handleHeroSubmit}
              className="hero-stagger-2 mt-8 flex flex-col gap-2 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-1.5 sm:flex-row sm:items-center"
            >
              <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
                <Search
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-[var(--ink-tertiary)]"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Where to? e.g. Ladakh, Kyoto, Hampi, Coorg"
                  aria-label="Search destination"
                  className="w-full bg-transparent text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:outline-none"
                />
              </div>

              <div className="border-t border-[var(--border-hairline)] sm:border-l sm:border-t-0 sm:pl-2">
                <select
                  value={heroCategory}
                  onChange={(e) => setHeroCategory(e.target.value)}
                  aria-label="Select category"
                  className="w-full bg-[var(--bg-elevated)] px-3 py-2 text-[14px] text-[var(--ink-primary)] focus:outline-none sm:w-auto"
                >
                  <option value="">All categories</option>
                  {TOUR_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="rounded bg-[var(--accent-primary)] px-5 py-2.5 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 pt-2">
            <p className="font-mono-label text-[11px] uppercase text-[#C9D4CD]">
              EMERALD PINE &amp; HIGHLAND LAKES · SMALL-GROUP ROUTES
            </p>
            <button
              type="button"
              onClick={() => setAmbientMotion((prev) => !prev)}
              aria-pressed={ambientMotion}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3 py-1 font-mono-label text-[11px] uppercase text-[#F3EFE7] hover:border-white/50 transition-colors cursor-pointer"
            >
              {ambientMotion ? (
                <Pause size={12} strokeWidth={1.5} />
              ) : (
                <Wind size={12} strokeWidth={1.5} />
              )}
              Ambient motion: {ambientMotion ? 'On' : 'Off'}
            </button>
          </div>
        </div>
      </section>

      {/* Ruled 8-Category Index Strip */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-5 md:px-8 lg:px-12">
          <button
            type="button"
            onClick={() => setActiveTab('')}
            className={`filter-tab-indicator shrink-0 py-4 text-[14px] font-medium cursor-pointer ${
              activeTab === '' ? 'is-active' : ''
            }`}
          >
            All Journeys
          </button>
          {TOUR_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat] || Mountain;
            const isActive = activeTab === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveTab(cat)}
                className={`filter-tab-indicator inline-flex shrink-0 items-center gap-1.5 py-4 text-[14px] font-medium cursor-pointer ${
                  isActive ? 'is-active' : ''
                }`}
              >
                <Icon size={14} strokeWidth={1.5} />
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Departures (2x3 Balanced Grid) */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-20 lg:px-12">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="font-editorial text-[clamp(1.75rem,2.8vw,2.5rem)] font-normal leading-[1.15] text-[var(--ink-primary)]">
            {activeTab ? `${activeTab} departures` : 'Featured departures'}
          </h2>
          <Link
            to={activeTab ? `/tours?category=${encodeURIComponent(activeTab)}` : '/tours'}
            className="inline-flex items-center gap-1.5 border-b border-[var(--border-strong)] pb-0.5 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition-colors"
          >
            View all destinations
            <ArrowRight size={15} strokeWidth={1.5} />
          </Link>
        </div>

        {loading ? (
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="space-y-3">
                <div className="aspect-[4/5] rounded-[2px] editorial-skeleton-shimmer" />
                <div className="h-3 w-36 rounded editorial-skeleton-shimmer" />
                <div className="h-6 w-56 rounded editorial-skeleton-shimmer" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mt-10 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] px-6 py-8">
            <p className="font-editorial text-[22px] text-[var(--ink-primary)]">
              Unable to load departures right now
            </p>
            <p className="mt-1.5 text-[14px] text-[var(--ink-secondary)]">
              Check the database connection banner above and retry. ({error})
            </p>
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="mt-4 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : tours.length === 0 ? (
          <div className="mt-10 border-t border-[var(--border-hairline)] py-12 text-[15px] text-[var(--ink-secondary)]">
            No departures match this category yet.{' '}
            <button
              type="button"
              onClick={() => setActiveTab('')}
              className="underline hover:text-[var(--ink-primary)] cursor-pointer"
            >
              Show featured journeys
            </button>
          </div>
        ) : (
          <div className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-3">
            {tours.map((tour, idx) => (
              <TourCard key={tour._id} tour={tour} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* Explore by Landscape & Region Showcase */}
      <section className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-5 md:px-8 lg:px-12">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
                REGIONAL ATLAS
              </p>
              <h2 className="mt-1.5 font-editorial text-[clamp(1.75rem,2.8vw,2.45rem)] font-normal leading-[1.15] text-[var(--ink-primary)]">
                Explore by landscape &amp; region
              </h2>
            </div>
            <Link
              to="/tours"
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-primary)] hover:underline underline-offset-4"
            >
              Browse full catalog
              <ArrowRight size={15} strokeWidth={1.5} />
            </Link>
          </div>

          <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {REGION_SHOWCASE.map((item) => {
              const Icon = REGION_ICONS[item.region] || Globe2;
              const count = regionCounts[item.region];
              return (
                <Link
                  key={item.region}
                  to={`/tours?region=${encodeURIComponent(item.region)}`}
                  className="group relative aspect-[16/10] overflow-hidden rounded-[2px] border border-[var(--border-hairline)] bg-[#13261F]"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.region}
                    loading="lazy"
                    onError={handleImageFallback}
                    className="h-full w-full object-cover photo-ken-burns-hover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(13,20,17,0.12) 0%, rgba(13,20,17,0.82) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-[#FBF9F5]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono-label text-[11px] uppercase text-[#D8E2DC]">
                        <Icon size={13} strokeWidth={1.5} />
                        {typeof count === 'number'
                          ? `${count} ${count === 1 ? 'JOURNEY' : 'JOURNEYS'}`
                          : 'REGION'}
                      </span>
                      <ArrowRight
                        size={15}
                        strokeWidth={1.5}
                        className="opacity-75 transition-transform group-hover:translate-x-1"
                      />
                    </div>
                    <h3 className="mt-1.5 font-editorial text-[22px] font-medium leading-tight">
                      {item.region}
                    </h3>
                    <p className="mt-0.5 text-[13px] text-[#E4E9E5]/90">
                      {item.subtitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact 4-Pillar Trust & Operations Strip */}
      <section className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-12">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 sm:grid-cols-2 lg:grid-cols-4 md:px-8 lg:px-12">
          {TRUST_PILLARS.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="flex items-start gap-3.5">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--accent-primary)]">
                <Icon size={17} strokeWidth={1.5} />
              </span>
              <div>
                <h3 className="font-editorial text-[17px] font-medium text-[var(--ink-primary)]">
                  {title}
                </h3>
                <p className="mt-0.5 text-[13px] leading-snug text-[var(--ink-secondary)]">
                  {detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
