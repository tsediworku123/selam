import { NextResponse } from 'next/server';

type NominatimAddress = {
  house_number?: string;
  building?: string;
  amenity?: string;
  shop?: string;
  office?: string;
  public_building?: string;
  leisure?: string;
  tourism?: string;
  road?: string;
  quarter?: string;
  neighbourhood?: string;
  suburb?: string;
  city_district?: string;
  borough?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state_district?: string;
  state?: string;
  country?: string;
};

type NominatimResponse = {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
};

const ADDIS_SUBCITIES: Array<{
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
}> = [
  { name: 'Lideta', aliases: ['lideta', 'ledeta'], lat: 9.013, lng: 38.738 },
  { name: 'Kirkos', aliases: ['kirkos', 'chirkos', 'qirqos'], lat: 9.008, lng: 38.761 },
  { name: 'Arada', aliases: ['arada'], lat: 9.033, lng: 38.753 },
  { name: 'Addis Ketema', aliases: ['addis ketema', 'adis ketema'], lat: 9.035, lng: 38.729 },
  { name: 'Bole', aliases: ['bole'], lat: 8.995, lng: 38.79 },
  { name: 'Yeka', aliases: ['yeka'], lat: 9.045, lng: 38.805 },
  { name: 'Gullele', aliases: ['gullele', 'gulele'], lat: 9.06, lng: 38.742 },
  { name: 'Kolfe Keranio', aliases: ['kolfe', 'keranio', 'keranyo'], lat: 9.02, lng: 38.698 },
  { name: 'Nifas Silk-Lafto', aliases: ['nifas silk', 'nefas silk', 'lafto'], lat: 8.965, lng: 38.735 },
  { name: 'Akaky Kaliti', aliases: ['akaky', 'akaki', 'kaliti', 'kality'], lat: 8.905, lng: 38.775 },
  { name: 'Lemi Kura', aliases: ['lemi kura', 'lemi-kura'], lat: 9.015, lng: 38.86 },
];

function matchAddisSubcity(candidates: string[], lat: number, lng: number): string {
  const combined = candidates
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  for (const sub of ADDIS_SUBCITIES) {
    if (sub.aliases.some((alias) => combined.includes(alias))) {
      return sub.name;
    }
  }

  // Fallback by nearest Addis Ababa sub-city centroid if coordinates fall inside Addis Ababa
  if (lat >= 8.84 && lat <= 9.11 && lng >= 38.64 && lng <= 38.93) {
    let best = ADDIS_SUBCITIES[0].name;
    let bestDist = Infinity;
    for (const sub of ADDIS_SUBCITIES) {
      const d = (lat - sub.lat) ** 2 + (lng - sub.lng) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = sub.name;
      }
    }
    return best;
  }

  return '';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get('lat'));
  const lng = Number(searchParams.get('lng'));

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      { error: 'Invalid latitude or longitude.' },
      { status: 400 }
    );
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&zoom=18&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'SafeSpace-Support-App/1.0',
        'Accept-Language': 'en',
      },
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({
        region: '',
        subCity: matchAddisSubcity([], lat, lng),
        detail: `GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      });
    }

    const data = (await res.json()) as NominatimResponse;
    const addr = data.address ?? {};

    const region =
      addr.city || addr.state || addr.town || addr.village || '';

    const subCityCandidates = [
      addr.city_district ?? '',
      addr.borough ?? '',
      addr.suburb ?? '',
      addr.county ?? '',
      addr.state_district ?? '',
      data.display_name ?? '',
    ];

    const isAddis =
      region.toLowerCase().includes('addis') ||
      (lat >= 8.84 && lat <= 9.11 && lng >= 38.64 && lng <= 38.93);

    const subCity = isAddis
      ? matchAddisSubcity(subCityCandidates, lat, lng)
      : addr.city_district || addr.suburb || addr.borough || addr.county || '';

    const buildingOrLandmark =
      data.name ||
      addr.building ||
      addr.amenity ||
      addr.public_building ||
      addr.office ||
      addr.shop ||
      addr.leisure ||
      addr.tourism ||
      '';

    const streetParts = [
      addr.house_number && addr.road
        ? `${addr.road} #${addr.house_number}`
        : addr.road,
      addr.quarter,
      addr.neighbourhood,
    ].filter(Boolean);

    const detailItems = Array.from(
      new Set(
        [
          buildingOrLandmark,
          ...streetParts,
          `(${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        ].filter(Boolean)
      )
    );

    return NextResponse.json({
      region: isAddis && !region ? 'Addis Ababa' : region,
      subCity,
      detail: detailItems.join(' · '),
      fullAddress: data.display_name ?? '',
    });
  } catch {
    return NextResponse.json({
      region:
        lat >= 8.84 && lat <= 9.11 && lng >= 38.64 && lng <= 38.93
          ? 'Addis Ababa'
          : '',
      subCity: matchAddisSubcity([], lat, lng),
      detail: `GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    });
  }
}
