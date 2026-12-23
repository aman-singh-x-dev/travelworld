import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Map,
  Moon,
  ShieldCheck,
  Sun,
  Ticket,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const ADMIN_TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'tours', label: 'Tours Catalog', icon: Map },
  { key: 'bookings', label: 'Bookings Ops', icon: Ticket },
  { key: 'users', label: 'Users & Reviews', icon: Users },
];

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const currentTab = searchParams.get('tab') || 'overview';

  const setTab = (tabKey) => {
    setSearchParams(tabKey === 'overview' ? {} : { tab: tabKey });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[var(--admin-header-bg)] text-[var(--admin-header-ink)] no-print">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 md:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded border border-white/20 bg-white/5 text-[var(--admin-brass)]">
              <ShieldCheck size={18} strokeWidth={1.5} />
            </span>
            <div>
              <p className="font-mono-label text-[10px] uppercase text-[var(--admin-brass)]">
                ADMIN OPERATIONS PORTAL
              </p>
              <p className="font-editorial text-[20px] font-medium leading-tight">
                Travel World Console
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            {user && (
              <span className="hidden font-mono-label text-[11px] uppercase text-white/75 sm:inline">
                {user.name}
              </span>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-white/20 bg-white/5 text-[var(--admin-header-ink)] hover:border-white/50 cursor-pointer"
            >
              {isDark ? (
                <Sun size={15} strokeWidth={1.5} />
              ) : (
                <Moon size={15} strokeWidth={1.5} />
              )}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded border border-white/25 bg-white/5 px-3 py-1.5 font-medium text-[var(--admin-header-ink)] hover:border-[var(--admin-brass)] transition-colors"
            >
              View live site
              <ExternalLink size={13} strokeWidth={1.5} />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded border border-white/20 px-3 py-1.5 text-white/85 hover:border-white/50 hover:text-white cursor-pointer"
            >
              <LogOut size={13} strokeWidth={1.5} />
              Sign out
            </button>
          </div>
        </div>

        {/* 4-Tab Operations Rail */}
        <div className="border-t border-white/10 bg-black/15">
          <nav
            aria-label="Admin portal sections"
            className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-5 md:px-8 lg:px-12"
          >
            {ADMIN_TABS.map(({ key, label, icon: Icon }) => {
              const active = currentTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--admin-brass)] text-[var(--admin-brass)]'
                      : 'border-transparent text-white/75 hover:text-white'
                  }`}
                >
                  <Icon size={15} strokeWidth={1.5} />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
