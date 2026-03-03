export interface GeoInfo {
  country: string | null;
  city: string | null;
}

export function extractGeo(headers: Headers): GeoInfo {
  return {
    country: headers.get('CF-IPCountry') || null,
    city: headers.get('CF-IPCity') || null,
  };
}
