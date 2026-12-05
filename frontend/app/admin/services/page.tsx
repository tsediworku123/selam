"use client";

import { Umbrella } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  adminCreateService,
  adminDeleteService,
  adminLogin,
  adminUpdateService,
  fetchServices,
} from "@/lib/team5/api";
import {
  TEAM5_CATEGORY_LABELS,
  TEAM5_TEXT,
  type Team5Locale,
} from "@/lib/team5/i18n";
import {
  ETHIOPIA_REGIONS,
  type ServiceCategory,
  type SupportService,
} from "@/lib/team5/types";

const CATEGORIES: ServiceCategory[] = [
  "one_stop_center",
  "medical",
  "legal",
  "shelter",
  "hotline",
  "psychosocial",
  "police",
  "pheoc",
];

export default function AdminServicesPage() {
  const [locale, setLocale] = useState<Team5Locale>("en");
  const t = TEAM5_TEXT[locale];
  const catLabels = TEAM5_CATEGORY_LABELS[locale];

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [services, setServices] = useState<SupportService[]>([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  // New service form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ServiceCategory>("one_stop_center");
  const [description, setDescription] = useState("");
  const [region, setRegion] = useState("Addis Ababa");
  const [cityOrWoreda, setCityOrWoreda] = useState("");
  const [phone, setPhone] = useState("");
  const [hours, setHours] = useState("");
  const [languages, setLanguages] = useState("Amharic, English");
  const [publicLocationNote, setPublicLocationNote] = useState("");
  const [acceptsReferrals, setAcceptsReferrals] = useState(false);
  const [isDemo, setIsDemo] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadServices() {
    setLoadingServices(true);
    try {
      const list = await fetchServices();
      setServices(list);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to load services."
      );
    } finally {
      setLoadingServices(false);
    }
  }

  useEffect(() => {
    void loadServices();
  }, []);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await adminLogin(username.trim(), pin.trim());
      setAccessToken(res.token);
      setSignedInUser(res.username);
      setPin("");
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Invalid username or PIN."
      );
    } finally {
      setSigningIn(false);
    }
  }

  function handleSignOut() {
    setAccessToken(null);
    setSignedInUser(null);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setActionError(null);
    setSaving(true);

    try {
      const isShelter = category === "shelter";
      await adminCreateService(accessToken, {
        name: name.trim(),
        category,
        description: description.trim(),
        region,
        city_or_woreda: cityOrWoreda.trim() || null,
        phone: phone.trim() || null,
        hours: hours.trim() || null,
        languages: languages
          .split(",")
          .map((l) => l.trim())
          .filter(Boolean),
        hide_address: isShelter,
        public_location_note: isShelter
          ? null
          : publicLocationNote.trim() || null,
        accepts_referrals: acceptsReferrals,
        is_demo: isDemo,
      });

      setName("");
      setDescription("");
      setCityOrWoreda("");
      setPhone("");
      setHours("");
      setPublicLocationNote("");
      await loadServices();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to create service."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleReferrals(service: SupportService) {
    if (!accessToken) return;
    setActionError(null);
    try {
      await adminUpdateService(accessToken, service.id, {
        accepts_referrals: !service.accepts_referrals,
      });
      await loadServices();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update service."
      );
    }
  }

  async function handleDeactivate(id: string) {
    if (!accessToken) return;
    setActionError(null);
    try {
      await adminDeleteService(accessToken, id);
      await loadServices();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to deactivate service."
      );
    }
  }

  return (
    <div
      className="min-h-screen text-[#251a35]"
      style={{
        background:
          "radial-gradient(ellipse at 96% 0%, rgba(15, 118, 110, 0.055), transparent 32%), linear-gradient(180deg, #fbfaff 0%, #f8f6fb 100%)",
      }}
    >
      <header className="border-b border-[#e9e3ef] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#6525a8] text-white shadow-xs">
              <Umbrella className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6525a8]">
                {t.adminBrand}
              </p>
              <h1 className="text-base font-bold text-[#35164f]">
                {t.adminTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale((prev) => (prev === "en" ? "am" : "en"))}
              className="rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-900 transition hover:bg-purple-100"
            >
              {locale === "en" ? "አማርኛ" : "English"}
            </button>

            <Link
              href="/support/services"
              className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              {t.publicDirectoryBtn}
            </Link>
            {accessToken ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                {t.signOutBtn} ({signedInUser})
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        {!accessToken ? (
          <form
            onSubmit={handleSignIn}
            className="mx-auto max-w-md space-y-4 rounded-lg border border-stone-200 bg-white p-6"
          >
            <h2 className="text-lg font-semibold text-stone-900">
              {t.adminSignInTitle}
            </h2>
            <p className="text-xs leading-relaxed text-stone-600">
              {t.adminSignInDesc}
            </p>

            {authError ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {authError}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="admin-username"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {t.usernameLabel}
              </label>
              <input
                id="admin-username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
              />
            </div>

            <div>
              <label
                htmlFor="admin-pin"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                {t.pinLabel}
              </label>
              <input
                id="admin-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                required
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 font-mono text-sm tracking-widest text-stone-900 focus:border-purple-700 focus:outline-none focus:ring-1 focus:ring-purple-700"
              />
            </div>

            <button
              type="submit"
              disabled={signingIn}
              className="w-full rounded-md bg-purple-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-purple-700 disabled:opacity-50"
            >
              {signingIn ? t.signingInBtn : t.signInBtn}
            </button>
          </form>
        ) : (
          <>
            {actionError ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                {actionError}
              </div>
            ) : null}

            <form
              onSubmit={handleCreate}
              className="space-y-4 rounded-lg border border-stone-200 bg-white p-6"
            >
              <h2 className="text-base font-semibold text-stone-900">
                {t.addServiceTitle}
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.serviceNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.categoryLabel}
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ServiceCategory)
                    }
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {catLabels[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.regionField}
                  </label>
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  >
                    {ETHIOPIA_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.cityWoredaLabel}
                  </label>
                  <input
                    type="text"
                    value={cityOrWoreda}
                    onChange={(e) => setCityOrWoreda(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.phoneOptionalLabel}
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.hoursOptionalLabel}
                  </label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="24/7"
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.languagesCommaLabel}
                  </label>
                  <input
                    type="text"
                    value={languages}
                    onChange={(e) => setLanguages(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    {t.publicLocationNoteLabel}
                  </label>
                  <input
                    type="text"
                    disabled={category === "shelter"}
                    value={
                      category === "shelter"
                        ? t.shelterHiddenAuto
                        : publicLocationNote
                    }
                    onChange={(e) => setPublicLocationNote(e.target.value)}
                    className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 disabled:bg-stone-100 disabled:text-stone-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  {t.descriptionLabel}
                </label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-purple-700 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-xs text-stone-700">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={acceptsReferrals}
                    onChange={(e) => setAcceptsReferrals(e.target.checked)}
                    className="h-4 w-4 accent-purple-800"
                  />
                  {t.acceptsReferralsCheck}
                </label>

                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isDemo}
                    onChange={(e) => setIsDemo(e.target.checked)}
                    className="h-4 w-4 accent-purple-800"
                  />
                  {t.markDemoCheck}
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-purple-800 px-5 py-2 text-sm font-medium text-white transition hover:bg-purple-700 disabled:opacity-50"
              >
                {saving ? t.savingBtn : t.createServiceBtn}
              </button>
            </form>

            <section className="space-y-3">
              <h2 className="text-base font-semibold text-stone-900">
                {t.activeServicesTitle} ({services.length})
              </h2>

              {loadingServices ? (
                <p className="text-sm text-stone-500">{t.loadingServices}</p>
              ) : (
                <div className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
                  {services.map((svc) => (
                    <div
                      key={svc.id}
                      className="flex flex-wrap items-center justify-between gap-4 p-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-stone-900">
                          {svc.name}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-500">
                          {catLabels[svc.category]} · {svc.region} ·{" "}
                          {svc.accepts_referrals
                            ? t.requestReferralBtn
                            : t.callDirectly}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleReferrals(svc)}
                          className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          {svc.accepts_referrals
                            ? t.disableReferrals
                            : t.enableReferrals}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeactivate(svc.id)}
                          className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                        >
                          {t.deactivateBtn}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
