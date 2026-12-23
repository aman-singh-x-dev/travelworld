import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import { handleImageFallback } from '../utils/media';

const LOGIN_PHOTO =
  'https://images.unsplash.com/photo-1695453463057-aa5d48d9e3d4?auto=format&fit=crop&w=1200&q=80';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromState = location.state?.from;
  const savedFrom =
    fromState?.pathname &&
    fromState.pathname !== '/login' &&
    fromState.pathname !== '/register'
      ? `${fromState.pathname}${fromState.search || ''}`
      : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const signedInUser = await login(email.trim(), password);
      if (savedFrom) {
        navigate(savedFrom, { replace: true });
      } else if (signedInUser?.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-14 md:px-10">
        <div className="w-full max-w-md">
          <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
            TRAVEL WORLD ACCOUNT
          </p>
          <h1 className="mt-2 font-editorial text-[36px] font-normal leading-[1.1] text-[var(--ink-primary)]">
            Welcome back
          </h1>
          <p className="mt-2 text-[15px] text-[var(--ink-secondary)]">
            Sign in to view your upcoming departures, boarding passes, and saved journeys.
          </p>

          {error && (
            <div className="mt-5 rounded bg-[var(--status-error-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-error-ink)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Password
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="login-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded bg-[var(--btn-dark-bg)] px-4 py-2.5 text-[14px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="mt-6 text-[14px] text-[var(--ink-secondary)]">
            New to Travel World?{' '}
            <Link
              to="/register"
              className="font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--accent-primary)]"
            >
              Create an account
            </Link>
          </p>

          <div className="mt-6 flex items-start gap-2.5 border-t border-[var(--border-hairline)] pt-5 text-[12px] text-[var(--ink-secondary)]">
            <ShieldCheck
              size={15}
              strokeWidth={1.5}
              className="mt-0.5 shrink-0 text-[var(--accent-pine)]"
            />
            <p>
              Operating departures? Sign in with an administrator account to access the
              Operations Portal.
            </p>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex lg:flex-col lg:justify-center p-8">
        <div className="h-[calc(100vh-8rem)] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
          <img
            src={LOGIN_PHOTO}
            alt="Palm-lined coastal cove in South Goa"
            onError={handleImageFallback}
            className="h-full w-full object-cover"
          />
        </div>
        <p className="mt-2.5 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
          SOUTH GOA · ARABIAN SEA COAST · 4 DAYS
        </p>
      </div>
    </div>
  );
}
