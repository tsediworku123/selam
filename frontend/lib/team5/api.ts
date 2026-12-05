import type {
  CreateReferralPayload,
  CreateReferralResponse,
  ReferralStatusResponse,
  SupportService,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:4000";

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string }).error || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchServices(filters?: {
  region?: string;
  category?: string;
  q?: string;
  accepts_referrals?: boolean;
}): Promise<SupportService[]> {
  const params = new URLSearchParams();
  if (filters?.region && filters.region !== "all") {
    params.set("region", filters.region);
  }
  if (filters?.category && filters.category !== "all") {
    params.set("category", filters.category);
  }
  if (filters?.q?.trim()) {
    params.set("q", filters.q.trim());
  }
  if (filters?.accepts_referrals) {
    params.set("accepts_referrals", "true");
  }

  const qs = params.toString();
  const res = await fetch(`${API_BASE}/api/services${qs ? `?${qs}` : ""}`, {
    cache: "no-store",
  });
  const data = await parseJsonOrThrow<{ services: SupportService[] }>(res);
  return data.services;
}

export async function fetchServiceById(id: string): Promise<SupportService> {
  const res = await fetch(`${API_BASE}/api/services/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  const data = await parseJsonOrThrow<{ service: SupportService }>(res);
  return data.service;
}

export async function createReferral(
  payload: CreateReferralPayload
): Promise<CreateReferralResponse> {
  const res = await fetch(`${API_BASE}/api/referrals`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<CreateReferralResponse>(res);
}

export async function fetchReferralStatus(
  referenceCode: string
): Promise<ReferralStatusResponse["referral"]> {
  const res = await fetch(
    `${API_BASE}/api/referrals/status/${encodeURIComponent(referenceCode.trim().toUpperCase())}`,
    { cache: "no-store" }
  );
  const data = await parseJsonOrThrow<ReferralStatusResponse>(res);
  return data.referral;
}

export async function adminLogin(
  username: string,
  pin: string
): Promise<{ token: string; username: string }> {
  const res = await fetch(`${API_BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, pin }),
  });
  return parseJsonOrThrow<{ token: string; username: string }>(res);
}

export async function adminCreateService(
  token: string,
  payload: Partial<SupportService>
): Promise<SupportService> {
  const res = await fetch(`${API_BASE}/api/services`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ service: SupportService }>(res);
  return data.service;
}

export async function adminUpdateService(
  token: string,
  id: string,
  payload: Partial<SupportService>
): Promise<SupportService> {
  const res = await fetch(`${API_BASE}/api/services/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ service: SupportService }>(res);
  return data.service;
}

export async function adminDeleteService(
  token: string,
  id: string
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/services/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  await parseJsonOrThrow<{ deactivated: boolean }>(res);
}
