import { GoogleRoutesClient } from '../src/maps/google/google-routes.client';
import { TravelMode } from '../src/maps/dto/travel-mode.enum';

/**
 * LIVE check against the real Google Routes API.
 *
 * Skipped unless you opt in, because it spends a few cents of Google quota:
 *
 *   Git Bash:   RUN_LIVE_MAPS=true GOOGLE_MAPS_API_KEY=your-key npm run test:e2e -- maps-live
 *
 * It proves three things the mocked tests cannot: Routes API is enabled,
 * billing works, and our request format is accepted by Google.
 */
const live = process.env.RUN_LIVE_MAPS === 'true' && !!process.env.GOOGLE_MAPS_API_KEY;
const suite = live ? describe : describe.skip;

suite('Google Routes API (live)', () => {
  jest.setTimeout(30000);

  let client: GoogleRoutesClient;

  // Lekki Phase 1  ->  Victoria Island, Lagos
  const origin = { latitude: 6.4474, longitude: 3.4736 };
  const destination = { latitude: 6.4281, longitude: 3.4219 };

  beforeAll(() => {
    client = new GoogleRoutesClient({
      get: (key: string, fallback?: unknown) => {
        if (key === 'googleMaps.apiKey') return process.env.GOOGLE_MAPS_API_KEY;
        if (key === 'googleMaps.routesBaseUrl') {
          return process.env.GOOGLE_ROUTES_BASE_URL || 'https://routes.googleapis.com';
        }
        return fallback;
      },
    } as any);
  });

  it('computes a driving route with a polyline', async () => {
    const route = await client.computeRoute(origin, destination, TravelMode.DRIVE, {
      trafficAware: false,
      includePolyline: true,
    });

    expect(route).not.toBeNull();
    expect(route!.distance_meters).toBeGreaterThan(1000);
    expect(route!.duration_seconds).toBeGreaterThan(60);
    expect(route!.polyline).toEqual(expect.any(String));
  });

  it('computes a traffic-aware driving commute', async () => {
    const route = await client.computeRoute(origin, destination, TravelMode.DRIVE, {
      trafficAware: true,
      includePolyline: false,
    });

    expect(route).not.toBeNull();
    expect(route!.duration_seconds).toBeGreaterThanOrEqual(
      route!.static_duration_seconds * 0.5,
    );
  });

  it('computes a walking route', async () => {
    const route = await client.computeRoute(origin, destination, TravelMode.WALK, {
      trafficAware: false,
      includePolyline: false,
    });

    expect(route).not.toBeNull();
  });

  it('computes a 2 x 2 distance matrix', async () => {
    const elements = await client.computeMatrix(
      [origin, destination],
      [destination, origin],
      TravelMode.DRIVE,
      { trafficAware: false },
    );

    expect(elements).toHaveLength(4);
    expect(elements.some((element) => element.route_found)).toBe(true);
  });
});