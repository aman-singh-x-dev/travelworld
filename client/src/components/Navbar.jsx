import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Moon, Scale, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCompare } from '../context/CompareContext';
import { useTheme } from '../context/ThemeContext';
import { handleImageFallback, resolveImageSrc } from '../utils/media';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { compareTours, setCompareOpen } = useCompare();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const savedCount = user?.savedTours?.length || 0;

  const linkClass = ({ isActive }) =>
    `text-[14px] font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'text-[var(--ink-primary)]'
        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
    }`;

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header
      className={`sticky top-0 z-40 sticky-header-glass no-print ${
        scrolled ? 'header-scrolled' : ''
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 md:px-8 lg:px-12">
        <Link
          to="/"
          className="font-editorial text-[22px] font-medium tracking-[-0.01em] text-[var(--ink-primary)] whitespace-nowrap"
        >
          Travel World
        </Link>

        <nav
          className="hidden items-center gap-6 md:flex"
          aria-label="Main navigation"
        >
          <NavLink to="/tours" className={linkClass}>
            Tours
          </NavLink>

          {user && (
            <NavLink
              to="/tours?saved=true"
              className="text-[14px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors whitespace-nowrap"
            >
              Saved{savedCount > 0 ? ` (${savedCount})` : ''}
            </NavLink>
          )}

          {user && (
            <NavLink to="/bookings" className={linkClass}>
              My Bookings
            </NavLink>
          )}

          {compareTours.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-pine)] bg-[var(--status-success-bg)] px-3 py-1 font-mono-label text-[11px] uppercase font-medium text-[var(--status-success-ink)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              <Scale size={12} strokeWidth={1.5} />
              Compare ({compareTours.length})
            </button>
          )}

          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-[13px] font-medium text-[var(--ink-primary)] hover:border-[var(--accent-primary)] whitespace-nowrap transition-colors"
            >
              Admin Portal
            </NavLink>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Morning Mist (Light)' : 'Emerald Night (Dark)'}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:border-[var(--ink-primary)] transition-colors cursor-pointer"
          >
            {isDark ? (
              <Sun size={15} strokeWidth={1.5} />
            ) : (
              <Moon size={15} strokeWidth={1.5} />
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-4 border-l border-[var(--border-hairline)] pl-5">
              <Link
                to="/profile"
                className="flex items-center gap-2 text-[14px] font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] transition-colors whitespace-nowrap"
              >
                {user.avatarUrl ? (
                  <img
                    src={resolveImageSrc(user.avatarUrl)}
                    alt={user.name}
                    onError={handleImageFallback}
                    className="h-7 w-7 rounded-full border border-[var(--border-hairline)] object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] font-mono-label text-[11px] font-medium text-[var(--ink-primary)]">
                    {(user.name || 'T').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span>{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="text-[13px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-1.5 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] transition-colors whitespace-nowrap"
            >
              Sign in
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 md:hidden">
          {compareTours.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-pine)] bg-[var(--status-success-bg)] px-2.5 py-1 font-mono-label text-[10px] uppercase font-medium text-[var(--status-success-ink)]"
            >
              <Scale size={11} strokeWidth={1.5} />
              {compareTours.length}
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
          >
            {isDark ? (
              <Sun size={16} strokeWidth={1.5} />
            ) : (
              <Moon size={16} strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X size={18} strokeWidth={1.5} />
            ) : (
              <Menu size={18} strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile navigation">
            <NavLink
              to="/tours"
              onClick={() => setMobileOpen(false)}
              className={linkClass}
            >
              Tours
            </NavLink>
            {user && (
              <NavLink
                to="/tours?saved=true"
                onClick={() => setMobileOpen(false)}
                className={linkClass}
              >
                Saved{savedCount > 0 ? ` (${savedCount})` : ''}
              </NavLink>
            )}
            {user && (
              <NavLink
                to="/bookings"
                onClick={() => setMobileOpen(false)}
                className={linkClass}
              >
                My Bookings
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className={linkClass}
              >
                Admin Portal
              </NavLink>
            )}
            {user ? (
              <>
                <NavLink
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className={linkClass}
                >
                  Profile ({user.name})
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-left text-[14px] font-medium text-[var(--status-error-ink)]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-1 inline-block w-fit rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-1.5 text-[14px] font-medium text-[var(--ink-primary)]"
              >
                Sign in
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
