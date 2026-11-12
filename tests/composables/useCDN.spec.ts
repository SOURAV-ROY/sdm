import { describe, it, expect } from "vitest";
import {
  getEdgePoPs,
  getClientLocations,
  getDefaultOrigin,
  calculateHaversineDistance,
  findNearestPoP,
  calculateLatencyComparison,
} from "../../.vitepress/theme/composables/useCDN";

describe("useCDN composable", () => {
  describe("getEdgePoPs", () => {
    it("returns points of presence covering major world regions", () => {
      const pops = getEdgePoPs();
      expect(pops.length).toBeGreaterThanOrEqual(6);

      const regions = new Set(pops.map((p) => p.region));
      expect(regions.has("NA")).toBe(true);
      expect(regions.has("EU")).toBe(true);
      expect(regions.has("AP")).toBe(true);
      expect(regions.has("OC")).toBe(true);
      expect(regions.has("SA")).toBe(true);
    });
  });

  describe("calculateHaversineDistance", () => {
    it("calculates accurate distance between known geographic points", () => {
      // London (51.5, -0.12) to Frankfurt (50.11, 8.68) ~ 635 km
      const dist = calculateHaversineDistance(51.5, -0.12, 50.11, 8.68);
      expect(dist).toBeGreaterThan(600);
      expect(dist).toBeLessThan(680);
    });

    it("returns 0 distance for identical coordinates", () => {
      expect(calculateHaversineDistance(35.68, 139.69, 35.68, 139.69)).toBe(0);
    });
  });

  describe("findNearestPoP", () => {
    const clients = getClientLocations();
    const pops = getEdgePoPs();

    it("routes a Tokyo client to Tokyo PoP (NRT)", () => {
      const tokyoClient = clients.find((c) => c.city === "Tokyo")!;
      const nearest = findNearestPoP(tokyoClient, pops);
      expect(nearest.pop.id).toBe("pop-nrt");
      expect(nearest.distanceKm).toBeLessThan(50);
    });

    it("routes a London client to London PoP (LHR)", () => {
      const londonClient = clients.find((c) => c.city === "London")!;
      const nearest = findNearestPoP(londonClient, pops);
      expect(nearest.pop.id).toBe("pop-lhr");
      expect(nearest.distanceKm).toBeLessThan(50);
    });

    it("routes a Sydney client to Sydney PoP (SYD)", () => {
      const sydneyClient = clients.find((c) => c.city === "Sydney")!;
      const nearest = findNearestPoP(sydneyClient, pops);
      expect(nearest.pop.id).toBe("pop-syd");
      expect(nearest.distanceKm).toBeLessThan(50);
    });
  });

  describe("calculateLatencyComparison", () => {
    it("models latency reduction with edge cache hit", () => {
      const clients = getClientLocations();
      const tokyoClient = clients.find((c) => c.city === "Tokyo")!;
      const origin = getDefaultOrigin(); // US East

      const comparison = calculateLatencyComparison(tokyoClient, origin);

      // Edge hit should be under 30ms
      expect(comparison.edgeHitLatencyMs).toBeLessThanOrEqual(30);

      // Direct to origin should be high (>200ms) across Pacific
      expect(comparison.directOriginLatencyMs).toBeGreaterThan(200);

      // Latency savings should exceed 70%
      expect(comparison.savingsPercent).toBeGreaterThan(70);
    });

    it("calculates edge miss latency with connection pooling benefit", () => {
      const clients = getClientLocations();
      const tokyoClient = clients.find((c) => c.city === "Tokyo")!;
      const comparison = calculateLatencyComparison(tokyoClient);

      // Edge miss is edge latency + backbone transit
      expect(comparison.edgeMissLatencyMs).toBeGreaterThan(
        comparison.edgeHitLatencyMs
      );
      expect(comparison.edgeMissLatencyMs).toBeLessThan(
        comparison.directOriginLatencyMs
      );
    });
  });
});
