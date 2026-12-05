'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SupportShell from '@/components/support/SupportShell';
import {
  changePinAction,
  deleteAccountAction,
  exitSupportSession,
} from '@/lib/support/actions';
import type {
  RegisteredUserProfile,
  TrustedContact,
} from '@/lib/reporting/service';
import type { SafeContactMethod } from '@/lib/reporting/types';

type PinAccountInfo = {
  username: string;
  createdAt: string;
  lastLoginAt: string | null;
};

const CONTACT_METHOD_OPTIONS: Array<{ value: SafeContactMethod; label: string }> = [
  { value: 'none', label: 'Do not contact me' },
  { value: 'phone', label: 'Safe phone call / SMS' },
  { value: 'email', label: 'Safe email address' },
  { value: 'trusted_contact', label: 'Reach me via a trusted contact' },
  { value: 'in_person', label: 'In-person at a support center' },
];

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function ProfileSettingsClient() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [account, setAccount] = useState<PinAccountInfo | null>(null);

  const [profile, setProfile] = useState<RegisteredUserProfile>({
    displayName: '',
    preferredContactMethod: 'none',
    preferredContactValue: '',
    trustedContacts: [],
  });
  const [newContact, setNewContact] = useState<TrustedContact>({
    name: '',
    relationship: '',
    contact: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Change 4-digit PIN state
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [changingPin, setChangingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Account deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePin, setDeletePin] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function fetchProfileAndAccount() {
      try {
        const res = await fetch('/api/dashboard/profile', { cache: 'no-store' });
        if (!active) return;

        if (res.status === 401) {
          router.replace('/support/auth?next=/dashboard/profile');
          return;
        }

        const data = await res.json();
        if (!res.ok) {
          setLoadError(data.error || 'Could not load your profile.');
          return;
        }

        if (data.profile) setProfile(data.profile);
        if (data.account) setAccount(data.account);
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load profile.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void fetchProfileAndAccount();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const res = await fetch('/api/dashboard/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not save profile preferences.');
      }
      if (data.profile) setProfile(data.profile);
      setProfileFeedback({
        type: 'ok',
        text: 'Safety profile and trusted contacts saved.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save preferences.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddContact = () => {
    if (!newContact.name.trim() || !newContact.contact.trim()) {
      setProfileFeedback({
        type: 'err',
        text: 'Enter both a name and contact detail for your trusted person.',
      });
      return;
    }

    if (profile.trustedContacts.length >= 5) {
      setProfileFeedback({
        type: 'err',
        text: 'You can save up to 5 trusted emergency contacts.',
      });
      return;
    }

    setProfile((prev) => ({
      ...prev,
      trustedContacts: [
        ...prev.trustedContacts,
        {
          name: newContact.name.trim(),
          relationship: newContact.relationship.trim() || 'Trusted contact',
          contact: newContact.contact.trim(),
        },
      ],
    }));
    setNewContact({ name: '', relationship: '', contact: '' });
    setProfileFeedback(null);
  };

  const handleRemoveContact = (index: number) => {
    setProfile((prev) => ({
      ...prev,
      trustedContacts: prev.trustedContacts.filter((_, i) => i !== index),
    }));
  };

  const handlePinChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPin(true);
    setPinFeedback(null);

    try {
      const result = await changePinAction({
        currentPin,
        newPin,
        confirmNewPin,
      });

      if (!result.ok) {
        setPinFeedback({ type: 'err', text: result.error });
        return;
      }

      setCurrentPin('');
      setNewPin('');
      setConfirmNewPin('');
      setPinFeedback({ type: 'ok', text: result.message });
    } finally {
      setChangingPin(false);
    }
  };

  const handleSignOutAndLock = async () => {
    await exitSupportSession();
    router.replace('/support/pin');
    router.refresh();
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    setDeleteError(null);

    try {
      const result = await deleteAccountAction({ currentPin: deletePin });
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }

      window.location.replace('/recipes');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <SupportShell
      mode="registered"
      title="My Profile & Safety Settings"
      subtitle="Manage your safe alias, emergency trusted contacts, 4-digit PIN, and privacy controls."
    >
      <div className="space-y-6">
        {/* Account Overview & Quick Navigation */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e3dbf3] bg-white p-5 shadow-sm">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#f3effc] px-3 py-1 text-xs font-bold text-[#5b349a]">
                {account ? `@${account.username}` : 'Registered Account'}
              </span>
              <span className="rounded-full bg-[#eef8f6] px-2.5 py-0.5 text-[11px] font-semibold text-[#0f5e53]">
                4-Digit PIN Protected
              </span>
            </div>
            {account && (
              <p className="text-xs text-[#6f6387]">
                Created {formatDateTime(account.createdAt)} · Last PIN unlock{' '}
                {formatDateTime(account.lastLoginAt)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/dashboard/reports"
              className="rounded-xl border border-[#d6c9ef] bg-[#faf7ff] px-3.5 py-2 text-xs font-semibold text-[#5b349a] hover:bg-[#efe8fb]"
            >
              My Reports Dashboard
            </Link>
            <Link
              href="/support/report/registered/category"
              className="rounded-xl bg-[#5b349a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#492780]"
            >
              + New Registered Report
            </Link>
            <button
              type="button"
              onClick={handleSignOutAndLock}
              className="rounded-xl border border-[#e3dbf3] bg-white px-3.5 py-2 text-xs font-semibold text-[#5d5375] hover:bg-[#faf7ff]"
            >
              Lock &amp; Sign Out
            </button>
          </div>
        </section>

        {loadError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-[#e3dbf3] bg-white p-8 text-center text-sm text-[#5d5375]">
            Loading your safety profile...
          </div>
        ) : (
          <>
            {/* Safety Profile & Trusted Emergency Contacts */}
            <form
              onSubmit={handleSaveProfile}
              className="space-y-5 rounded-2xl border border-[#e3dbf3] bg-white p-6 shadow-sm"
            >
              <div className="border-b border-[#efeaf9] pb-3">
                <h2 className="text-base font-bold text-[#2b1a4d]">
                  Personal Safety Profile &amp; Contact Preferences
                </h2>
                <p className="mt-1 text-xs text-[#5d5375]">
                  Saving details here is optional and never automatically exposed on your reports
                  unless you explicitly choose disclosure during submission.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    Preferred Name or Alias
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={profile.displayName}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, displayName: e.target.value }))
                    }
                    placeholder="Safe name responders can use"
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    Safe Contact Method
                  </span>
                  <select
                    value={profile.preferredContactMethod}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        preferredContactMethod: e.target.value as SafeContactMethod,
                      }))
                    }
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  >
                    {CONTACT_METHOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    Safe Contact Details &amp; Hours
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={profile.preferredContactValue}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        preferredContactValue: e.target.value,
                      }))
                    }
                    placeholder="e.g. Call mornings 9am–12pm only"
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-sm text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                </label>
              </div>

              {/* Trusted Contacts */}
              <div className="space-y-3 rounded-xl border border-[#ebe4f7] bg-[#faf8fe] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#5b349a]">
                      Trusted Emergency Contacts
                    </h3>
                    <p className="text-xs text-[#6f6387]">
                      Up to 5 trusted people kept privately inside your account.
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#5b349a]">
                    {profile.trustedContacts.length} / 5
                  </span>
                </div>

                {profile.trustedContacts.length > 0 && (
                  <ul className="space-y-2">
                    {profile.trustedContacts.map((tc, idx) => (
                      <li
                        key={`${tc.name}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e3dbf3] bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div className="text-[#2b1a4d]">
                          <span className="font-bold">{tc.name}</span>{' '}
                          <span className="text-[#6f6387]">({tc.relationship})</span> —{' '}
                          <span>{tc.contact}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveContact(idx)}
                          className="font-semibold text-[#b91c1c] hover:underline"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="grid gap-2.5 sm:grid-cols-4">
                  <input
                    type="text"
                    maxLength={80}
                    value={newContact.name}
                    onChange={(e) =>
                      setNewContact((c) => ({ ...c, name: e.target.value }))
                    }
                    placeholder="Trusted person's name"
                    className="rounded-xl border border-[#d9cef0] bg-white px-3 py-2 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    value={newContact.relationship}
                    onChange={(e) =>
                      setNewContact((c) => ({
                        ...c,
                        relationship: e.target.value,
                      }))
                    }
                    placeholder="Relationship (e.g. Sister)"
                    className="rounded-xl border border-[#d9cef0] bg-white px-3 py-2 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={newContact.contact}
                    onChange={(e) =>
                      setNewContact((c) => ({ ...c, contact: e.target.value }))
                    }
                    placeholder="Phone number or safe contact"
                    className="rounded-xl border border-[#d9cef0] bg-white px-3 py-2 text-xs text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddContact}
                    className="rounded-xl border border-[#5b349a]/40 bg-white px-3 py-2 text-xs font-semibold text-[#5b349a] hover:bg-[#f4effc]"
                  >
                    + Add Contact
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {profileFeedback ? (
                  <p
                    className={`text-xs font-semibold ${
                      profileFeedback.type === 'ok'
                        ? 'text-[#137365]'
                        : 'text-[#b91c1c]'
                    }`}
                  >
                    {profileFeedback.text}
                  </p>
                ) : (
                  <span className="text-xs text-[#6f6387]">
                    Changes apply after clicking Save Profile.
                  </span>
                )}
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-[#137365] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0f5e53] disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>

            {/* Change 4-Digit PIN */}
            <form
              onSubmit={handlePinChange}
              autoComplete="off"
              className="space-y-4 rounded-2xl border border-[#e3dbf3] bg-white p-6 shadow-sm"
            >
              <div className="border-b border-[#efeaf9] pb-3">
                <h2 className="text-base font-bold text-[#2b1a4d]">
                  Change 4-Digit Sign-In PIN
                </h2>
                <p className="mt-1 text-xs text-[#5d5375]">
                  You will use your new 4-digit PIN the next time you unlock your account.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    Current 4-Digit PIN
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    autoComplete="off"
                    value={currentPin}
                    onChange={(e) =>
                      setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.4em] text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    New 4-Digit PIN
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    autoComplete="off"
                    value={newPin}
                    onChange={(e) =>
                      setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.4em] text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#3f2c65]">
                    Confirm New PIN
                  </span>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    autoComplete="off"
                    value={confirmNewPin}
                    onChange={(e) =>
                      setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="w-full rounded-xl border border-[#d9cef0] bg-[#fcfbfe] px-3.5 py-2.5 text-center font-mono text-base tracking-[0.4em] text-[#2b1a4d] focus:border-[#5b349a] focus:outline-none"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                {pinFeedback ? (
                  <p
                    className={`text-xs font-semibold ${
                      pinFeedback.type === 'ok'
                        ? 'text-[#137365]'
                        : 'text-[#b91c1c]'
                    }`}
                  >
                    {pinFeedback.text}
                  </p>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={changingPin}
                  className="rounded-xl bg-[#5b349a] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#492780] disabled:opacity-60"
                >
                  {changingPin ? 'Updating PIN...' : 'Update 4-Digit PIN'}
                </button>
              </div>
            </form>

            {/* Account Deletion & Other Controls */}
            <section className="space-y-4 rounded-2xl border border-[#f2d6d6] bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#7f1d1d]">
                    Account Removal &amp; Identity Scrubbing
                  </h2>
                  <p className="mt-1 max-w-2xl text-xs text-[#5d5375]">
                    You can permanently remove your username, PIN login, and saved profile details at
                    any time. Previously submitted reports will have your account link and personal
                    contact fields scrubbed so they remain anonymous.
                  </p>
                </div>

                {!showDeleteConfirm && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteConfirm(true);
                      setDeleteError(null);
                      setDeletePin('');
                    }}
                    className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    Delete My Account
                  </button>
                )}
              </div>

              {showDeleteConfirm && (
                <form
                  onSubmit={handleDeleteAccount}
                  autoComplete="off"
                  className="space-y-3 rounded-xl border border-red-200 bg-red-50/70 p-4"
                >
                  <p className="text-xs font-semibold text-red-800">
                    Confirm permanent deletion by entering your current 4-digit PIN:
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      pattern="\d{4}"
                      autoComplete="off"
                      value={deletePin}
                      onChange={(e) =>
                        setDeletePin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="••••"
                      className="w-36 rounded-xl border border-red-300 bg-white px-3 py-2 text-center font-mono text-base tracking-[0.4em] text-[#2b1a4d] focus:border-red-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={deletingAccount}
                      className="rounded-xl bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991b1b] disabled:opacity-60"
                    >
                      {deletingAccount ? 'Deleting...' : 'Confirm Delete Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="rounded-xl border border-[#d6c9ef] bg-white px-4 py-2 text-xs font-medium text-[#5d5375]"
                    >
                      Cancel
                    </button>
                  </div>
                  {deleteError && (
                    <p className="text-xs font-semibold text-red-700">{deleteError}</p>
                  )}
                </form>
              )}
            </section>
          </>
        )}
      </div>
    </SupportShell>
  );
}
