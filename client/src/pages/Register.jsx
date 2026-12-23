import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import { handleImageFallback } from '../utils/media';

const REGISTER_PHOTO =
  'https://images.unsplash.com/photo-1633319755208-26bef3342d34?auto=format&fit=crop&w=1200&q=80';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await register(name.trim(), email.trim(), password, confirmPassword);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to create account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="flex items-center justify-center px-5 py-14 md:px-10">
        <div className="w-full max-w-md">
          <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
            JOIN TRAVEL WORLD
          </p>
          <h1 className="mt-2 font-editorial text-[36px] font-normal leading-[1.1] text-[var(--ink-primary)]">
            Create your traveler profile
          </h1>
          <p className="mt-2 text-[15px] text-[var(--ink-secondary)]">
            Reserve small-group journeys, download boarding passes, and post trip reviews.
          </p>

          {error && (
            <div className="mt-5 rounded bg-[var(--status-error-bg)] px-3.5 py-2.5 text-[13px] text-[var(--status-error-ink)]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Mehta"
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="reg-password"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Password
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="reg-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  minLength={6}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-confirm-password"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Confirm password
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="reg-confirm-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  minLength={6}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded bg-[var(--btn-dark-bg)] px-4 py-2.5 text-[14px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {busy ? 'Creating profile...' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-[14px] text-[var(--ink-secondary)]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-[var(--ink-primary)] underline underline-offset-4 hover:text-[var(--accent-primary)]"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <div className="hidden lg:flex lg:flex-col lg:justify-center p-8">
        <div className="h-[calc(100vh-8rem)] overflow-hidden rounded-[2px] bg-[var(--bg-surface)]">
          <img
            src={REGISTER_PHOTO}
            alt="Golden desert dunes in Rajasthan at late afternoon"
            onError={handleImageFallback}
            className="h-full w-full object-cover"
          />
        </div>
        <p className="mt-2.5 font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
          THAR DESERT · JAISALMER, RAJASTHAN · 5 DAYS
        </p>
      </div>
    </div>
  );
}
