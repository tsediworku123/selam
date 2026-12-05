'use client';

import { useState } from 'react';
import Link from 'next/link';
import SupportShell from '@/components/support/SupportShell';
import { useSupportStore } from '@/lib/support/store';

export default function VaultAccessPage() {
  const {
    vaultSession,
    setVaultSession,
    oneTimeKeys,
    setOneTimeKeys,
    refreshVaultEvidence,
  } = useSupportStore();

  const [tab, setTab] = useState<'create' | 'unlock' | 'recover'>('unlock');
  const [vaultName, setVaultName] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [legacyKeyInput, setLegacyKeyInput] = useState('');
  const [useLegacyKey, setUseLegacyKey] = useState(false);
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  async function handleCreateVault(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!/^\d{4}$/.test(pin)) {
      setError('Please enter a 4-digit PIN (numbers 0-9).');
      return;
    }
    if (pin !== confirmPin) {
      setError('The two 4-digit PINs do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/vault', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          vaultName: vaultName.trim() || undefined,
          pin,
        }),
      });
      const data = (await res.json()) as {
        vaultId?: string;
        accessKey?: string | null;
        recoveryKey?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };

      if (
        !res.ok ||
        !data.vaultId ||
        !data.recoveryKey ||
        !data.sessionToken ||
        !data.expiresAt
      ) {
        throw new Error(data.error ?? 'Could not create private vault.');
      }

      setVaultSession({
        vaultId: data.vaultId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      });
      setOneTimeKeys({
        accessKey: data.accessKey ?? null,
        recoveryKey: data.recoveryKey,
        kind: 'created',
        pinLabel: vaultName.trim()
          ? `${vaultName.trim()} + your 4-digit PIN`
          : 'Your 4-digit PIN',
      });
      setPin('');
      setConfirmPin('');
      setVaultName('');
      await refreshVaultEvidence(data.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create vault.');
    } finally {
      setLoading(false);
    }
  }

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!useLegacyKey && !/^\d{4}$/.test(pin)) {
      setError('Please enter your 4-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/vault/unlock', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          useLegacyKey
            ? { accessKey: legacyKeyInput }
            : { vaultName: vaultName.trim() || undefined, pin }
        ),
      });
      const data = (await res.json()) as {
        vaultId?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || !data.vaultId || !data.sessionToken || !data.expiresAt) {
        throw new Error(data.error ?? 'Invalid PIN or vault name.');
      }
      setVaultSession({
        vaultId: data.vaultId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      });
      setPin('');
      setLegacyKeyInput('');
      await refreshVaultEvidence(data.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRecover(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!/^\d{4}$/.test(pin)) {
      setError('Please set a new 4-digit PIN.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/vault/recover', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          recoveryKey: recoveryKeyInput,
          vaultName: vaultName.trim() || undefined,
          pin,
        }),
      });
      const data = (await res.json()) as {
        vaultId?: string;
        newAccessKey?: string | null;
        newRecoveryKey?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (
        !res.ok ||
        !data.vaultId ||
        !data.newRecoveryKey ||
        !data.sessionToken ||
        !data.expiresAt
      ) {
        throw new Error(data.error ?? 'Invalid recovery key.');
      }
      setVaultSession({
        vaultId: data.vaultId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      });
      setOneTimeKeys({
        accessKey: data.newAccessKey ?? null,
        recoveryKey: data.newRecoveryKey,
        kind: 'recovered',
        pinLabel: vaultName.trim()
          ? `${vaultName.trim()} + your new 4-digit PIN`
          : 'Your new 4-digit PIN',
      });
      setRecoveryKeyInput('');
      setPin('');
      setVaultName('');
      await refreshVaultEvidence(data.sessionToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Recovery failed.');
    } finally {
      setLoading(false);
    }
  }

  async function copyKey(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard may be blocked
    }
  }

  return (
    <SupportShell
      title="Private Vault PIN & Recovery"
      subtitle="Protect your private vault with your own memorable 4-digit PIN—never stored in plaintext."
    >
      <div className="space-y-6">
        {oneTimeKeys && (
          <div className="rounded-3xl border-2 border-[#4c2889] bg-white p-6 shadow-sm">
            <span className="inline-block rounded-full bg-[#efeafd] px-3 py-1 text-xs font-semibold text-[#4c2889]">
              {oneTimeKeys.kind === 'created'
                ? 'Private Vault Ready'
                : 'Vault Recovered & New PIN Set'}
            </span>
            <h2 className="mt-3 text-lg font-bold text-[#1e1433]">
              Your vault is protected with your 4-digit PIN
            </h2>
            <p className="mt-1 text-xs text-[#5d5375]">
              Keep the optional backup Recovery Key below in case you ever
              forget your PIN.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#dcd0fb] bg-[#f6f3fd] p-4">
                <p className="text-xs font-semibold text-[#4c2889]">
                  Vault Unlock Method
                </p>
                <p className="mt-1 text-sm font-bold text-[#1e1433]">
                  {oneTimeKeys.pinLabel || oneTimeKeys.accessKey || '4-Digit PIN'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-4">
                <p className="text-xs font-semibold text-[#0f766e]">
                  Backup Recovery Key (Optional)
                </p>
                <p className="mt-1 font-mono text-base font-bold tracking-wide text-[#1e1433] select-all">
                  {oneTimeKeys.recoveryKey}
                </p>
                <button
                  type="button"
                  onClick={() => copyKey(oneTimeKeys.recoveryKey, 'recovery')}
                  className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#0f766e] ring-1 ring-[#bceae3]"
                >
                  {copiedField === 'recovery' ? 'Copied' : 'Copy Recovery Key'}
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/support/vault/capture"
                onClick={() => setOneTimeKeys(null)}
                className="rounded-full bg-[#4c2889] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3d1f70]"
              >
                Continue to Capture Evidence
              </Link>
              <Link
                href="/support/report/category"
                onClick={() => setOneTimeKeys(null)}
                className="rounded-full border border-[#dcd0fb] bg-[#f4f0fd] px-5 py-2.5 text-xs font-semibold text-[#4c2889]"
              >
                Go to Report Page
              </Link>
            </div>
          </div>
        )}

        {vaultSession && !oneTimeKeys && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#bceae3] bg-[#eaf8f6] p-5">
            <div>
              <p className="text-sm font-semibold text-[#0f766e]">
                Your vault is unlocked in session memory.
              </p>
              <p className="text-xs text-[#2d5753]">
                Capture new evidence, view saved items, or attach them on the
                Report page.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/support/report/category"
                className="rounded-full bg-[#4c2889] px-4 py-2 text-xs font-semibold text-white"
              >
                Open Report Page →
              </Link>
              <Link
                href="/support/vault/capture"
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#4c2889] ring-1 ring-[#dcd0fb]"
              >
                Capture Evidence
              </Link>
              <Link
                href="/support/vault/evidence"
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0f766e] ring-1 ring-[#bceae3]"
              >
                Saved Evidence
              </Link>
            </div>
          </div>
        )}

        <div className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm">
          <div className="flex flex-wrap gap-2 border-b border-[#efeafd] pb-4">
            <button
              type="button"
              onClick={() => {
                setTab('unlock');
                setError(null);
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'unlock'
                  ? 'bg-[#4c2889] text-white'
                  : 'bg-[#f4f0fd] text-[#4c2889]'
              }`}
            >
              Unlock With 4-Digit PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('create');
                setError(null);
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'create'
                  ? 'bg-[#4c2889] text-white'
                  : 'bg-[#f4f0fd] text-[#4c2889]'
              }`}
            >
              Create Vault With 4-Digit PIN
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('recover');
                setError(null);
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                tab === 'recover'
                  ? 'bg-[#0f766e] text-white'
                  : 'bg-[#eaf8f6] text-[#0f766e]'
              }`}
            >
              Forgot PIN? Use Recovery Key
            </button>
          </div>

          {error && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              {error}
            </p>
          )}

          {tab === 'unlock' && (
            <form onSubmit={handleUnlock} className="mt-5 space-y-4">
              {!useLegacyKey ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#1e1433]">
                      Vault Name / Word (optional)
                    </label>
                    <p className="mt-0.5 text-xs text-[#5d5375]">
                      Leave blank if you did not set a vault name.
                    </p>
                    <input
                      type="text"
                      name="unlock-vault-name"
                      autoComplete="off"
                      value={vaultName}
                      onChange={(e) => setVaultName(e.target.value)}
                      placeholder="e.g., home, rose"
                      className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#1e1433]">
                      4-Digit PIN
                    </label>
                    <input
                      type="password"
                      name="unlock-vault-pin"
                      inputMode="numeric"
                      maxLength={4}
                      autoComplete="new-password"
                      required
                      value={pin}
                      onChange={(e) =>
                        setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="••••"
                      className="mt-1.5 w-40 rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-[#1e1433]">
                    Auto-Generated Vault Key
                  </label>
                  <input
                    type="password"
                    name="unlock-legacy-key"
                    autoComplete="new-password"
                    required
                    value={legacyKeyInput}
                    onChange={(e) => setLegacyKeyInput(e.target.value)}
                    placeholder="VLT-XXXX-XXXX-XXXX"
                    className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 font-mono text-sm text-[#1e1433]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70] disabled:opacity-50"
                >
                  {loading ? 'Unlocking...' : 'Unlock Vault'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseLegacyKey((prev) => !prev);
                    setError(null);
                  }}
                  className="text-xs font-medium text-[#4c2889] underline"
                >
                  {useLegacyKey
                    ? 'Use 4-Digit PIN instead'
                    : 'Have a VLT-... key instead?'}
                </button>
              </div>
            </form>
          )}

          {tab === 'create' && (
            <form onSubmit={handleCreateVault} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#1e1433]">
                  Personal Vault Name / Word (optional)
                </label>
                <p className="mt-0.5 text-xs text-[#5d5375]">
                  Adding any word you remember helps keep your 4-digit PIN unique
                  to you.
                </p>
                <input
                  type="text"
                  name="create-vault-name"
                  autoComplete="off"
                  maxLength={40}
                  value={vaultName}
                  onChange={(e) => setVaultName(e.target.value)}
                  placeholder="e.g., sunflower, home (optional)"
                  className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 text-sm text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#1e1433]">
                    Choose 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    name="create-vault-pin"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="new-password"
                    required
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1e1433]">
                    Confirm 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    name="confirm-vault-pin"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="new-password"
                    required
                    value={confirmPin}
                    onChange={(e) =>
                      setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="mt-1.5 w-full rounded-xl border border-[#dcd0fb] bg-[#faf8fe] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#1e1433] focus:border-[#4c2889] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-[#4c2889] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#3d1f70] disabled:opacity-50"
              >
                {loading ? 'Creating Private Vault...' : 'Create Vault With PIN'}
              </button>
            </form>
          )}

          {tab === 'recover' && (
            <form onSubmit={handleRecover} className="mt-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#1e1433]">
                  Backup Recovery Key
                </label>
                <input
                  type="password"
                  name="vault-recovery-key"
                  autoComplete="new-password"
                  required
                  value={recoveryKeyInput}
                  onChange={(e) => setRecoveryKeyInput(e.target.value)}
                  placeholder="RCV-XXXX-XXXX-XXXX-XXXX"
                  className="mt-1.5 w-full rounded-xl border border-[#bceae3] bg-[#f5fbfa] px-4 py-2.5 font-mono text-sm text-[#1e1433] focus:border-[#0f766e] focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#1e1433]">
                    New Vault Name (optional)
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={vaultName}
                    onChange={(e) => setVaultName(e.target.value)}
                    placeholder="Optional word"
                    className="mt-1.5 w-full rounded-xl border border-[#bceae3] bg-[#f5fbfa] px-4 py-2.5 text-sm text-[#1e1433]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#1e1433]">
                    Set New 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="new-password"
                    required
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder="••••"
                    className="mt-1.5 w-full rounded-xl border border-[#bceae3] bg-[#f5fbfa] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#1e1433]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-[#0f766e] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0c625b] disabled:opacity-50"
              >
                {loading ? 'Recovering...' : 'Recover & Set New PIN'}
              </button>
            </form>
          )}
        </div>
      </div>
    </SupportShell>
  );
}
