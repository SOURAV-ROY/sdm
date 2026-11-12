/**
 * useCDN — Pure-logic algorithms and network topologies for CDN Edge Routing (Task 2.2.9).
 *
 * Implements:
 *   • Geodesic Haversine distance calculations
 *   • Anycast nearest Edge PoP resolution
 *   • RTT & TTFB latency modeling (Cache Hit vs Cache Miss vs Direct Origin)
 *   • Edge network metrics & origin offload modeling
 */

export interface GeoLocation {
  id: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  x: number; // SVG projection X (0–800)
  y: number; // SVG projection Y (0–400)
}

export interface EdgePoP extends GeoLocation {
  region: "NA" | "EU" | "AP" | "SA" | "OC";
  bandwidthGbps: number;
  cacheHitRatio: number;
}

export interface ClientLocation extends GeoLocation {
  isp: string;
}

export interface LatencyComparison {
  nearestPoP: EdgePoP;
  origin: GeoLocation;
  clientDistanceToPoPKm: number;
  clientDistanceToOriginKm: number;
  popDistanceToOriginKm: number;
  edgeHitLatencyMs: number;
  edgeMissLatencyMs: number;
  directOriginLatencyMs: number;
  savingsPercent: number;
}

/**
 * Global Edge Points of Presence (PoPs)
 */
export function getEdgePoPs(): EdgePoP[] {
  return [
    {
      id: "pop-iad",
      name: "Ashburn (IAD)",
      city: "Ashburn",
      country: "US",
      region: "NA",
      lat: 39.04,
      lon: -77.48,
      x: 215,
      y: 145,
      bandwidthGbps: 100,
      cacheHitRatio: 0.94,
    },
    {
      id: "pop-sjc",
      name: "San Jose (SJC)",
      city: "San Jose",
      country: "US",
      region: "NA",
      lat: 37.33,
      lon: -121.89,
      x: 130,
      y: 155,
      bandwidthGbps: 80,
      cacheHitRatio: 0.92,
    },
    {
      id: "pop-fra",
      name: "Frankfurt (FRA)",
      city: "Frankfurt",
      country: "DE",
      region: "EU",
      lat: 50.11,
      lon: 8.68,
      x: 480,
      y: 120,
      bandwidthGbps: 120,
      cacheHitRatio: 0.96,
    },
    {
      id: "pop-lhr",
      name: "London (LHR)",
      city: "London",
      country: "GB",
      region: "EU",
      lat: 51.5,
      lon: -0.12,
      x: 450,
      y: 110,
      bandwidthGbps: 100,
      cacheHitRatio: 0.95,
    },
    {
      id: "pop-nrt",
      name: "Tokyo (NRT)",
      city: "Tokyo",
      country: "JP",
      region: "AP",
      lat: 35.68,
      lon: 139.69,
      x: 720,
      y: 155,
      bandwidthGbps: 90,
      cacheHitRatio: 0.91,
    },
    {
      id: "pop-sin",
      name: "Singapore (SIN)",
      city: "Singapore",
      country: "SG",
      region: "AP",
      lat: 1.35,
      lon: 103.82,
      x: 650,
      y: 235,
      bandwidthGbps: 80,
      cacheHitRatio: 0.93,
    },
    {
      id: "pop-syd",
      name: "Sydney (SYD)",
      city: "Sydney",
      country: "AU",
      region: "OC",
      lat: -33.87,
      lon: 151.21,
      x: 755,
      y: 310,
      bandwidthGbps: 60,
      cacheHitRatio: 0.89,
    },
    {
      id: "pop-gru",
      name: "São Paulo (GRU)",
      city: "São Paulo",
      country: "BR",
      region: "SA",
      lat: -23.55,
      lon: -46.63,
      x: 285,
      y: 285,
      bandwidthGbps: 50,
      cacheHitRatio: 0.88,
    },
  ];
}

/**
 * Standard Central Origin Data Center
 */
export function getDefaultOrigin(): GeoLocation {
  return {
    id: "origin-us-central",
    name: "Origin Server (AWS us-east-1)",
    city: "North Virginia",
    country: "US",
    lat: 38.03,
    lon: -78.47,
    x: 210,
    y: 148,
  };
}

/**
 * Preset Client Test Locations
 */
export function getClientLocations(): ClientLocation[] {
  return [
    {
      id: "client-tokyo",
      name: "User in Tokyo",
      city: "Tokyo",
      country: "Japan",
      lat: 35.68,
      lon: 139.75,
      x: 720,
      y: 155,
      isp: "NTT Broadband",
    },
    {
      id: "client-london",
      name: "User in London",
      city: "London",
      country: "United Kingdom",
      lat: 51.51,
      lon: -0.13,
      x: 450,
      y: 110,
      isp: "BT Superfast",
    },
    {
      id: "client-sydney",
      name: "User in Sydney",
      city: "Sydney",
      country: "Australia",
      lat: -33.86,
      lon: 151.2,
      x: 755,
      y: 310,
      isp: "Telstra 5G",
    },
    {
      id: "client-saopaulo",
      name: "User in São Paulo",
      city: "São Paulo",
      country: "Brazil",
      lat: -23.55,
      lon: -46.63,
      x: 285,
      y: 285,
      isp: "Claro Fibra",
    },
    {
      id: "client-singapore",
      name: "User in Singapore",
      city: "Singapore",
      country: "Singapore",
      lat: 1.35,
      lon: 103.82,
      x: 650,
      y: 235,
      isp: "Singtel Fiber",
    },
    {
      id: "client-sf",
      name: "User in San Francisco",
      city: "San Francisco",
      country: "United States",
      lat: 37.77,
      lon: -122.42,
      x: 125,
      y: 150,
      isp: "Comcast Xfinity",
    },
    {
      id: "client-berlin",
      name: "User in Berlin",
      city: "Berlin",
      country: "Germany",
      lat: 52.52,
      lon: 13.4,
      x: 490,
      y: 110,
      isp: "Deutsche Telekom",
    },
  ];
}

/**
 * Calculates geodesic distance between two latitude/longitude points via Haversine formula (km).
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's mean radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Finds the nearest Edge PoP for a client location using geodesic distance.
 */
export function findNearestPoP(
  client: GeoLocation,
  pops: EdgePoP[] = getEdgePoPs()
): { pop: EdgePoP; distanceKm: number } {
  let nearest = pops[0];
  let minDistance = Infinity;

  for (const pop of pops) {
    const dist = calculateHaversineDistance(
      client.lat,
      client.lon,
      pop.lat,
      pop.lon
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearest = pop;
    }
  }

  return { pop: nearest, distanceKm: minDistance };
}

/**
 * Calculates comprehensive network latency breakdown for CDN vs Direct Origin.
 */
export function calculateLatencyComparison(
  client: GeoLocation,
  origin: GeoLocation = getDefaultOrigin(),
  pops: EdgePoP[] = getEdgePoPs()
): LatencyComparison {
  const { pop: nearestPoP, distanceKm: clientDistanceToPoPKm } = findNearestPoP(
    client,
    pops
  );

  const clientDistanceToOriginKm = calculateHaversineDistance(
    client.lat,
    client.lon,
    origin.lat,
    origin.lon
  );

  const popDistanceToOriginKm = calculateHaversineDistance(
    nearestPoP.lat,
    nearestPoP.lon,
    origin.lat,
    origin.lon
  );

  // Speed-of-light in fiber (~200 km/ms) + BGP hops / last-mile overhead
  // Local edge last-mile: ~8ms base + 0.008 ms/km
  const edgeHitLatencyMs = Math.max(
    8,
    Math.round(8 + clientDistanceToPoPKm * 0.008)
  );

  // Backbone fiber link from PoP to Origin (persistent HTTP/2 connection pooling)
  const backboneTransitMs = Math.round(12 + popDistanceToOriginKm * 0.012);
  const edgeMissLatencyMs = edgeHitLatencyMs + backboneTransitMs;

  // Direct without CDN: 3x RTT (DNS lookup + TCP 3-way handshake + TLS 1.3 handshake + HTTP roundtrip)
  const baseRttToOrigin = Math.round(15 + clientDistanceToOriginKm * 0.018);
  const directOriginLatencyMs = Math.max(45, baseRttToOrigin * 2 + 10);

  const savingsPercent = Math.max(
    0,
    Math.round(
      ((directOriginLatencyMs - edgeHitLatencyMs) / directOriginLatencyMs) * 100
    )
  );

  return {
    nearestPoP,
    origin,
    clientDistanceToPoPKm,
    clientDistanceToOriginKm,
    popDistanceToOriginKm,
    edgeHitLatencyMs,
    edgeMissLatencyMs,
    directOriginLatencyMs,
    savingsPercent,
  };
}
