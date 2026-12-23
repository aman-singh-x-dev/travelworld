import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] no-print">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-3 md:px-8 lg:px-12">
        <div>
          <p className="font-editorial text-[22px] font-medium text-[var(--ink-primary)]">
            Travel World
          </p>
          <p className="mt-2 max-w-xs text-[14px] leading-relaxed text-[var(--ink-secondary)]">
            Small-group journeys across India and beyond, published with clear
            itineraries and transparent land-package pricing in INR.
          </p>
        </div>

        <div>
          <p className="font-mono-label text-[12px] uppercase text-[var(--ink-secondary)]">
            Explore
          </p>
          <ul className="mt-3 space-y-2 text-[14px] text-[var(--ink-primary)]">
            <li>
              <Link
                to="/tours"
                className="hover:text-[var(--accent-primary)] transition-colors"
              >
                All destinations
              </Link>
            </li>
            <li>
              <Link
                to="/bookings"
                className="hover:text-[var(--accent-primary)] transition-colors"
              >
                My bookings
              </Link>
            </li>
            <li>
              <Link
                to="/profile"
                className="hover:text-[var(--accent-primary)] transition-colors"
              >
                Traveler profile
              </Link>
            </li>
            <li>
              <Link
                to="/login"
                className="hover:text-[var(--accent-primary)] transition-colors"
              >
                Sign in
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-mono-label text-[12px] uppercase text-[var(--ink-secondary)]">
            Operations
          </p>
          <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
            Direct reservations confirmed with printable travel vouchers. No hidden
            service fees or third-party booking markups.
          </p>
          <p className="mt-3 font-mono-label text-[11px] uppercase text-[var(--ink-tertiary)]">
            INR (₹) · MAX GROUP 8–12
          </p>
        </div>
      </div>
    </footer>
  );
}
