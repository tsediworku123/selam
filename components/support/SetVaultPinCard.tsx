'use client';

import { useState } from 'react';
import { useSupportStore } from '@/lib/support/store';

export default function SetVaultPinCard() {
  const { vaultSession, oneTimeKeys, setOneTimeKeys } = useSupportStore();
  const [vaultName, setVaultName] = useState('');
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!vaultSession || !oneTimeKeys?.accessKey) {
    return null;
  }

  async function handleSavePin() {
    if (!vaultSession) return;
    if (!/^\d{4}$/.test(pin)) {
      setError('Enter a 4-digit PIN (numbers 0-9).');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/vault/pin', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          Authorization: `Bearer ${vaultSession.sessionToken}`,
        },
        body: JSON.stringify({
          vaultName: vaultName.trim() || undefined,
          pin,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Could not save 4-digit PIN.');
      }

      setOneTimeKeys({
        accessKey: null,
        recoveryKey: oneTimeKeys?.recoveryKey ?? '',
        kind: 'created',
        pinLabel: vaultName.trim()
          ? `${vaultName.trim()} + your 4-digit PIN`
          : 'Your 4-digit PIN',
      });
      setPin('');
      setVaultName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save PIN.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#dcd0fb] bg-[#f4f0fd] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[#4c2889]">
            Set Your Own 4-Digit PIN to Reopen This Vault Later
          </p>
          <p className="text-xs text-[#5d5375]">
            Choose a 4-digit PIN you will remember (no random code needed).
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="text"
          autoComplete="off"
          maxLength={40}
          value={vaultName}
          onChange={(e) => setVaultName(e.target.value)}
          placeholder="Optional vault name (e.g. home)"
          className="min-w-[180px] flex-1 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-xs text-[#1e1433]"
        />
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoComplete="new-password"
          value={pin}
          onChange={(e) =>
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
          }
          placeholder="4-digit PIN"
          className="w-32 rounded-xl border border-[#dcd0fb] bg-white px-3 py-2 text-center font-mono text-sm tracking-[0.25em] text-[#1e1433]"
        />
        <button
          type="button"
          disabled={saving}
          onClick={handleSavePin}
          className="rounded-full bg-[#4c2889] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3d1f70] disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save 4-Digit PIN'}
        </button>
      </div>

      {error && <p className="mt-2 text-xs text-rose-700">{error}</p>}
    </div>
  );
}
