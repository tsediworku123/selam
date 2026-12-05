export const REGION_OPTIONS: Record<string, string[]> = {
  'Addis Ababa': [
    'Addis Ketema',
    'Akaky Kaliti',
    'Arada',
    'Bole',
    'Gullele',
    'Kirkos',
    'Kolfe Keranio',
    'Lemi Kura',
    'Lideta',
    'Nifas Silk-Lafto',
    'Yeka',
  ],
  Oromia: ['Adama', 'Bishoftu', 'Goba', 'Jimma', 'Shashamane', 'Other zone / woreda'],
  Amhara: ['Bahir Dar', 'Dessie', 'Gondar', 'Debre Birhan', 'Other zone / woreda'],
  Tigray: ['Mekelle', 'Adigrat', 'Axum', 'Shire', 'Other zone / woreda'],
  Sidama: ['Hawassa', 'Yirgalem', 'Other woreda'],
  'Dire Dawa': ['Dire Dawa City', 'Rural Kebeles'],
  Harari: ['Harar'],
  Somali: ['Jigjiga', 'Gode', 'Other zone'],
  Afar: ['Semera', 'Awash', 'Other zone'],
  'Central Ethiopia': ['Hossana', 'Wolkite', 'Other zone'],
  'South Ethiopia': ['Arba Minch', 'Wolaita Sodo', 'Dilla', 'Other zone'],
  'South West Ethiopia': ['Bonga', 'Mizan Aman', 'Other zone'],
  'Benishangul-Gumuz': ['Assosa', 'Other zone'],
  Gambela: ['Gambela', 'Other zone'],
};

export function getLocalDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTimeHm(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function parseDateAndTime(timeframe: string): { date: string; time: string } {
  const match = /^(\d{4}-\d{2}-\d{2})(?:\s+at\s+(\d{2}:\d{2}))?$/.exec(
    timeframe.trim()
  );
  if (match) {
    return { date: match[1] ?? '', time: match[2] ?? '' };
  }
  return { date: '', time: '' };
}

export function formatDateAndTime(date: string, time: string): string {
  if (!date && !time) return '';
  if (date && time) return `${date} at ${time}`;
  return date || time;
}

export function parseLocationParts(locationText: string): {
  region: string;
  subArea: string;
  detail: string;
} {
  const parts = locationText.split(' · ').map((p) => p.trim());
  if (parts.length >= 2 && REGION_OPTIONS[parts[0]]) {
    const region = parts[0];
    const subAreas = REGION_OPTIONS[region];
    if (subAreas.includes(parts[1])) {
      return {
        region,
        subArea: parts[1],
        detail: parts.slice(2).join(' · '),
      };
    }
    return {
      region,
      subArea: '',
      detail: parts.slice(1).join(' · '),
    };
  }
  return { region: '', subArea: '', detail: locationText };
}

export function buildLocationText(
  region: string,
  subArea: string,
  detail: string
): string {
  return [region, subArea, detail.trim()].filter(Boolean).join(' · ');
}

export function matchOption(value: string, candidates: string[]): string {
  const clean = value.trim().toLowerCase();
  if (!clean) return '';
  return (
    candidates.find((c) => c.toLowerCase() === clean) ||
    candidates.find(
      (c) => clean.includes(c.toLowerCase()) || c.toLowerCase().includes(clean)
    ) ||
    ''
  );
}

export async function reverseResolveLocation(
  lat: number,
  lng: number,
  accuracy: number,
  fallbackRegion: string,
  fallbackSubArea: string
): Promise<{ region: string; subArea: string; detail: string }> {
  try {
    const res = await fetch(
      `/api/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      { cache: 'no-store' }
    );
    const data = (await res.json()) as {
      region?: string;
      subCity?: string;
      detail?: string;
    };

    const matchedRegion = matchOption(
      data.region ?? '',
      Object.keys(REGION_OPTIONS)
    );
    const matchedSub = matchedRegion
      ? matchOption(data.subCity ?? '', REGION_OPTIONS[matchedRegion] ?? [])
      : '';

    const nextRegion = matchedRegion || fallbackRegion;
    const nextSub = matchedSub || (matchedRegion ? '' : fallbackSubArea);
    const extraPlace = !matchedSub && data.subCity ? `${data.subCity} · ` : '';
    const detailText = `${extraPlace}${data.detail || `GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`} (±${accuracy}m)`;

    return { region: nextRegion, subArea: nextSub, detail: detailText };
  } catch {
    return {
      region: fallbackRegion,
      subArea: fallbackSubArea,
      detail: `GPS (${lat.toFixed(5)}, ${lng.toFixed(5)}) (±${accuracy}m)`,
    };
  }
}
