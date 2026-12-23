const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return inrFormatter.format(0);
  return inrFormatter.format(Math.round(numeric));
}

export function formatDate(iso, options = {}) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export const PLACEHOLDER_IMAGE = '/tour-placeholder.svg';

export function resolveImageSrc(url) {
  if (!url || typeof url !== 'string') return PLACEHOLDER_IMAGE;
  const trimmed = url.trim();
  if (!trimmed) return PLACEHOLDER_IMAGE;
  return trimmed;
}

export function handleImageFallback(event) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  img.dataset.fallbackApplied = 'true';
  img.src = PLACEHOLDER_IMAGE;
}

export const TOUR_CATEGORIES = [
  'Alpine',
  'Coastal',
  'Cultural',
  'Desert',
  'Culinary',
  'Wildlife',
  'Heritage',
  'Wellness',
];

export const TOUR_REGIONS = [
  'North & Himalayas',
  'Coast & Islands',
  'Rajasthan & West',
  'South & Backwaters',
  'Heritage & East',
  'Global',
];

export const HERO_FOREST_LAKE_IMAGE =
  'https://images.unsplash.com/photo-1783295542349-62ce2ccb7401?auto=format&fit=crop&w=1600&q=85';

export const REGION_SHOWCASE = [
  {
    region: 'North & Himalayas',
    subtitle: 'High passes, alpine lakes & cedar forests',
    imageUrl:
      'https://images.unsplash.com/photo-1787585497313-2e8f5e1eb251?auto=format&fit=crop&w=1200&q=80',
  },
  {
    region: 'Coast & Islands',
    subtitle: 'Quiet coves, coral reefs & Konkan trails',
    imageUrl:
      'https://images.unsplash.com/photo-1695453463057-aa5d48d9e3d4?auto=format&fit=crop&w=1200&q=80',
  },
  {
    region: 'Rajasthan & West',
    subtitle: 'Dune camps, salt flats & lakeside palaces',
    imageUrl:
      'https://images.unsplash.com/photo-1633319755208-26bef3342d34?auto=format&fit=crop&w=1200&q=80',
  },
  {
    region: 'South & Backwaters',
    subtitle: 'Spice hills, coffee estates & stone temples',
    imageUrl:
      'https://images.unsplash.com/photo-1491497895121-1334fc14d8c9?auto=format&fit=crop&w=1200&q=80',
  },
  {
    region: 'Heritage & East',
    subtitle: 'River ghats, old kitchens & Brahmaputra islands',
    imageUrl:
      'https://images.unsplash.com/photo-1560239069-e3225e68267a?auto=format&fit=crop&w=1200&q=80',
  },
  {
    region: 'Global',
    subtitle: 'Kyoto, Swiss Alps, Serengeti & Mediterranean coasts',
    imageUrl:
      'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1200&q=80',
  },
];

export const CURATED_TOUR_PRESETS = [
  {
    label: 'Kyoto Temple',
    url: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Alpine Peaks',
    url: 'https://images.unsplash.com/photo-1787585497313-2e8f5e1eb251?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Coastal Cove',
    url: 'https://images.unsplash.com/photo-1695453463057-aa5d48d9e3d4?auto=format&fit=crop&w=1200&q=80',
  },
  {
    label: 'Desert Dunes',
    url: 'https://images.unsplash.com/photo-1633319755208-26bef3342d34?auto=format&fit=crop&w=1200&q=80',
  },
];
