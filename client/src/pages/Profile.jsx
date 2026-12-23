import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bookmark, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ImageUploader from '../components/ImageUploader';
import PasswordInput from '../components/PasswordInput';
import {
  formatDate,
  formatINR,
  handleImageFallback,
  resolveImageSrc,
} from '../utils/media';

export default function Profile() {
  const { user, updateUser, toggleSavedTour } = useAuth();

  // Avatar state
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarMsg, setAvatarMsg] = useState('');

  // Personal details state
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [homeCity, setHomeCity] = useState(user?.homeCity || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileMsg, setProfileMsg] = useState('');

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwMsg, setPwMsg] = useState('');

  // Saved tours state
  const [allTours, setAllTours] = useState([]);

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setHomeCity(user?.homeCity || '');
  }, [user?.name, user?.phone, user?.homeCity]);

  useEffect(() => {
    if (!user?.savedTours?.length) {
      setAllTours([]);
      return undefined;
    }
    let active = true;
    api
      .get('/api/tours')
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : data?.tours || [];
        setAllTours(list);
      })
      .catch(() => {
        if (active) setAllTours([]);
      });
    return () => {
      active = false;
    };
  }, [user?.savedTours?.length]);

  const savedTours = useMemo(() => {
    const savedSet = new Set((user?.savedTours || []).map((id) => String(id)));
    return allTours.filter((t) => savedSet.has(String(t._id)));
  }, [allTours, user?.savedTours]);

  if (!user) return null;

  const handleAvatarSubmit = async (e) => {
    e.preventDefault();
    if (!avatarFile && !avatarUrl.trim()) {
      setAvatarError('Select an image file or enter an HTTPS image URL.');
      return;
    }

    setAvatarBusy(true);
    setAvatarError('');
    setAvatarMsg('');

    try {
      let payload;
      if (avatarFile) {
        const formData = new FormData();
        formData.append('avatar', avatarFile);
        payload = formData;
      } else {
        payload = { avatarUrl: avatarUrl.trim() };
      }

      const data = await api.patch('/api/auth/avatar', payload);
      updateUser(data?.user || data);
      setAvatarFile(null);
      setAvatarUrl('');
      setAvatarMsg('Profile photograph updated.');
    } catch (err) {
      setAvatarError(err.message || 'Unable to update profile photograph.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setAvatarError('');
    setAvatarMsg('');
    try {
      const data = await api.delete('/api/auth/avatar');
      updateUser(data?.user || data);
      setAvatarFile(null);
      setAvatarUrl('');
      setAvatarMsg('Profile photograph removed.');
    } catch (err) {
      setAvatarError(err.message || 'Unable to remove photograph.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setProfileError('Name cannot be empty.');
      return;
    }
    setProfileBusy(true);
    setProfileError('');
    setProfileMsg('');
    try {
      const data = await api.patch('/api/auth/profile', {
        name: name.trim(),
        phone: phone.trim(),
        homeCity: homeCity.trim(),
      });
      updateUser(data?.user || data);
      setProfileMsg('Personal details saved.');
    } catch (err) {
      setProfileError(err.message || 'Unable to update profile.');
    } finally {
      setProfileBusy(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwMsg('');
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwBusy(true);
    try {
      await api.patch('/api/auth/password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwMsg('Password updated.');
    } catch (err) {
      setPwError(err.message || 'Unable to update password.');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 md:px-8 space-y-8">
      {/* Admin Account Callout */}
      {user.role === 'admin' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-[var(--accent-pine)] bg-[var(--status-success-bg)] p-5 text-[var(--status-success-ink)]">
          <div className="flex items-start gap-3">
            <ShieldCheck size={20} strokeWidth={1.5} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-mono-label text-[11px] uppercase font-medium">
                ADMINISTRATION ACCOUNT
              </p>
              <p className="mt-0.5 text-[14px] text-[var(--ink-primary)]">
                Manage departures, bookings, users, and traveler reviews in the Operations Portal.
              </p>
            </div>
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-pine)] px-4 py-2 text-[13px] font-medium text-[#FBF9F5] hover:opacity-90"
          >
            Open Admin Operations Portal
            <ArrowRight size={14} strokeWidth={1.5} />
          </Link>
        </div>
      )}

      {/* Main Profile Sheet */}
      <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-7 md:p-9 space-y-8">
        <div className="flex flex-col items-start gap-6 border-b border-[var(--border-hairline)] pb-7 sm:flex-row sm:items-center">
          {user.avatarUrl ? (
            <img
              src={resolveImageSrc(user.avatarUrl)}
              alt={user.name}
              onError={handleImageFallback}
              className="h-24 w-24 shrink-0 rounded-full border border-[var(--border-strong)] object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] font-editorial text-[34px] text-[var(--ink-primary)]">
              {(user.name || 'T').slice(0, 1).toUpperCase()}
            </div>
          )}

          <div>
            <p className="font-mono-label text-[11px] uppercase text-[var(--ink-secondary)]">
              {user.role === 'admin' ? 'ADMINISTRATION ACCOUNT' : 'TRAVELER PROFILE'}
            </p>
            <h1 className="mt-1 font-editorial text-[30px] font-normal leading-tight text-[var(--ink-primary)]">
              {user.name}
            </h1>
            <p className="mt-0.5 text-[14px] text-[var(--ink-secondary)]">
              {user.email}
            </p>
          </div>
        </div>

        {/* Avatar Upload & Removal */}
        <form
          onSubmit={handleAvatarSubmit}
          className="space-y-4 border-b border-[var(--border-hairline)] pb-8"
        >
          <ImageUploader
            label="Profile photograph"
            file={avatarFile}
            url={avatarUrl}
            onFileChange={setAvatarFile}
            onUrlChange={setAvatarUrl}
            currentImageUrl={user.avatarUrl || ''}
            previewAspect="aspect-square"
          />

          {avatarError && (
            <p className="rounded bg-[var(--status-error-bg)] px-3 py-2 text-[13px] text-[var(--status-error-ink)]">
              {avatarError}
            </p>
          )}
          {avatarMsg && (
            <p className="rounded bg-[var(--status-success-bg)] px-3 py-2 text-[13px] text-[var(--status-success-ink)]">
              {avatarMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={avatarBusy || (!avatarFile && !avatarUrl.trim())}
              className="rounded bg-[var(--btn-dark-bg)] px-4 py-2 text-[14px] font-medium text-[var(--btn-dark-ink)] hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {avatarBusy ? 'Saving...' : 'Save photo'}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={handleRemoveAvatar}
                className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] px-3.5 py-2 text-[13px] font-medium text-[var(--status-error-ink)] hover:border-[var(--status-error-ink)] cursor-pointer"
              >
                <Trash2 size={14} strokeWidth={1.5} />
                Remove photo
              </button>
            )}
          </div>
        </form>

        {/* Personal Details Form */}
        <form
          onSubmit={handleProfileSave}
          className="space-y-4 border-b border-[var(--border-hairline)] pb-8"
        >
          <h2 className="font-editorial text-[22px] font-normal text-[var(--ink-primary)]">
            Personal details
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="profile-name"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Full name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-phone"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Contact phone
              </label>
              <input
                id="profile-phone"
                type="tel"
                maxLength={25}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98200 00000"
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profile-city"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Home city
              </label>
              <input
                id="profile-city"
                type="text"
                maxLength={80}
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                placeholder="Mumbai, Pune, Bengaluru..."
                className="mt-1.5 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] focus:border-[var(--ink-primary)] focus:outline-none"
              />
            </div>
          </div>

          {profileError && (
            <p className="rounded bg-[var(--status-error-bg)] px-3 py-2 text-[13px] text-[var(--status-error-ink)]">
              {profileError}
            </p>
          )}
          {profileMsg && (
            <p className="rounded bg-[var(--status-success-bg)] px-3 py-2 text-[13px] text-[var(--status-success-ink)]">
              {profileMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={profileBusy}
            className="rounded bg-[var(--accent-primary)] px-4 py-2 text-[14px] font-medium text-[#FBF9F5] hover:bg-[var(--accent-hover)] disabled:opacity-55 transition-colors cursor-pointer"
          >
            {profileBusy ? 'Saving...' : 'Save details'}
          </button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={handlePasswordChange}
          className="space-y-4 border-b border-[var(--border-hairline)] pb-8"
        >
          <h2 className="font-editorial text-[22px] font-normal text-[var(--ink-primary)]">
            Security &amp; password
          </h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="pw-current"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Current password
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="pw-current"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pw-new"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                New password
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="pw-new"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  minLength={6}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pw-confirm"
                className="block text-[13px] font-medium text-[var(--ink-primary)]"
              >
                Confirm new
              </label>
              <div className="mt-1.5">
                <PasswordInput
                  id="pw-confirm"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repeat new"
                  minLength={6}
                  autoComplete="new-password"
                />
              </div>
            </div>
          </div>

          {pwError && (
            <p className="rounded bg-[var(--status-error-bg)] px-3 py-2 text-[13px] text-[var(--status-error-ink)]">
              {pwError}
            </p>
          )}
          {pwMsg && (
            <p className="rounded bg-[var(--status-success-bg)] px-3 py-2 text-[13px] text-[var(--status-success-ink)]">
              {pwMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={pwBusy}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-[14px] font-medium text-[var(--ink-primary)] hover:border-[var(--ink-primary)] disabled:opacity-55 cursor-pointer"
          >
            {pwBusy ? 'Updating...' : 'Update password'}
          </button>
        </form>

        {/* Account Metadata */}
        <dl className="divide-y divide-[var(--border-hairline)] text-[14px]">
          <div className="flex items-center justify-between gap-4 py-3.5">
            <dt className="shrink-0 text-[var(--ink-secondary)]">Email</dt>
            <dd className="break-all text-right font-medium text-[var(--ink-primary)]">
              {user.email}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3.5">
            <dt className="shrink-0 text-[var(--ink-secondary)]">Account role</dt>
            <dd className="font-mono-label text-[12px] uppercase text-[var(--ink-primary)]">
              {user.role || 'user'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3.5">
            <dt className="shrink-0 text-[var(--ink-secondary)]">Member since</dt>
            <dd className="text-right text-[var(--ink-primary)]">
              {formatDate(user.createdAt)}
            </dd>
          </div>
        </dl>

        {/* Saved Journeys Quick View */}
        <div className="border-t border-[var(--border-hairline)] pt-7">
          <div className="flex items-center justify-between gap-4">
            <h2 className="inline-flex items-center gap-2 font-editorial text-[22px] font-normal text-[var(--ink-primary)]">
              <Bookmark size={18} strokeWidth={1.5} className="text-[var(--accent-primary)]" />
              Saved journeys ({user.savedTours?.length || 0})
            </h2>
            <Link
              to="/tours?saved=true"
              className="text-[13px] font-medium text-[var(--accent-primary)] hover:underline underline-offset-4"
            >
              Open in catalog
            </Link>
          </div>

          {savedTours.length === 0 ? (
            <p className="mt-3 text-[14px] text-[var(--ink-secondary)]">
              No journeys saved yet. Bookmark departures in the catalog to keep a shortlist.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
              {savedTours.map((tour) => (
                <div
                  key={tour._id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/tours/${tour._id}`}
                      className="font-editorial text-[17px] font-medium text-[var(--ink-primary)] hover:text-[var(--accent-primary)] truncate block"
                    >
                      {tour.title}
                    </Link>
                    <p className="text-[12px] text-[var(--ink-secondary)] tabular-nums">
                      {tour.destination} · {tour.durationDays}d ·{' '}
                      {formatINR(tour.pricePerPerson)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSavedTour(tour._id)}
                    className="shrink-0 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--status-error-ink)] cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-hairline)] pt-6">
          <Link
            to="/bookings"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-primary)] hover:text-[var(--accent-hover)]"
          >
            View my bookings
            <ArrowRight size={15} strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </div>
  );
}
