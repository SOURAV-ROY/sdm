import { describe, it, expect } from "vitest";
import {
  normalizeWeights,
  determineArchetype,
  getDatabaseCatalog,
  calculateDatabaseMatches,
  barycentricToCartesian,
  cartesianToBarycentric,
  simulatePartitionBehavior,
} from "../../.vitepress/theme/composables/useCAP";

describe("useCAP composable", () => {
  describe("normalizeWeights", () => {
    it("normalizes arbitrary positive values to sum to 100", () => {
      const norm = normalizeWeights(50, 50, 50);
      expect(Math.round(norm.c + norm.a + norm.p)).toBe(100);
      expect(norm.c).toBe(33.3);
      expect(norm.a).toBe(33.3);
      expect(norm.p).toBe(33.3);
    });

    it("handles zero sum gracefully by distributing equally", () => {
      const norm = normalizeWeights(0, 0, 0);
      expect(Math.round(norm.c + norm.a + norm.p)).toBe(100);
    });

    it("handles boundary single-property dominance", () => {
      const norm = normalizeWeights(100, 0, 0);
      expect(norm.c).toBe(100);
      expect(norm.a).toBe(0);
      expect(norm.p).toBe(0);
    });
  });

  describe("determineArchetype", () => {
    it("identifies CP architecture when Consistency and Partition Tolerance dominate", () => {
      expect(determineArchetype({ c: 45, a: 10, p: 45 })).toBe("CP");
      expect(determineArchetype({ c: 50, a: 0, p: 50 })).toBe("CP");
    });

    it("identifies AP architecture when Availability and Partition Tolerance dominate", () => {
      expect(determineArchetype({ c: 10, a: 45, p: 45 })).toBe("AP");
      expect(determineArchetype({ c: 0, a: 50, p: 50 })).toBe("AP");
    });

    it("identifies CA architecture when Partition Tolerance is below threshold", () => {
      expect(determineArchetype({ c: 50, a: 50, p: 0 })).toBe("CA");
      expect(determineArchetype({ c: 45, a: 45, p: 10 })).toBe("CA");
    });

    it("identifies TUNABLE architecture when balanced", () => {
      expect(determineArchetype({ c: 33.3, a: 33.3, p: 33.4 })).toBe("TUNABLE");
    });
  });

  describe("getDatabaseCatalog", () => {
    it("returns comprehensive catalog with required real-world databases", () => {
      const catalog = getDatabaseCatalog();
      expect(catalog.length).toBeGreaterThanOrEqual(8);

      const ids = catalog.map((db) => db.id);
      expect(ids).toContain("spanner");
      expect(ids).toContain("cockroachdb");
      expect(ids).toContain("mongodb");
      expect(ids).toContain("cassandra");
      expect(ids).toContain("dynamodb");
      expect(ids).toContain("postgres");
      expect(ids).toContain("etcd");
    });

    it("ensures each database entry has valid weights and taxonomy", () => {
      const catalog = getDatabaseCatalog();
      for (const db of catalog) {
        expect(db.name).toBeDefined();
        expect(["CP", "AP", "CA", "TUNABLE"]).toContain(db.archetype);
        expect(db.pacelc).toBeDefined();
        expect(db.partitionBehavior).toBeDefined();
        const sum = db.weights.c + db.weights.a + db.weights.p;
        expect(sum).toBeGreaterThanOrEqual(95);
        expect(sum).toBeLessThanOrEqual(105);
      }
    });
  });

  describe("calculateDatabaseMatches", () => {
    it("ranks databases by distance to current weights", () => {
      // Pick CP weights
      const matches = calculateDatabaseMatches({ c: 48, a: 4, p: 48 });
      expect(matches.length).toBeGreaterThan(0);

      // Top match should be Spanner or CockroachDB
      const topMatch = matches[0];
      expect(["spanner", "cockroachdb", "etcd"]).toContain(topMatch.db.id);
      expect(topMatch.isHighlighted).toBe(true);
      expect(topMatch.matchScore).toBeGreaterThanOrEqual(85);
    });

    it("highlights Cassandra and DynamoDB when AP weights are set", () => {
      const matches = calculateDatabaseMatches({ c: 8, a: 46, p: 46 });
      const topMatch = matches[0];
      expect(["cassandra", "couchdb", "dynamodb"]).toContain(topMatch.db.id);
      expect(topMatch.isHighlighted).toBe(true);
    });

    it("highlights Postgres when CA weights are set", () => {
      const matches = calculateDatabaseMatches({ c: 50, a: 50, p: 0 });
      const topMatch = matches[0];
      expect(["postgres", "redis"]).toContain(topMatch.db.id);
      expect(topMatch.isHighlighted).toBe(true);
    });
  });

  describe("Barycentric and Cartesian conversions", () => {
    const size = { width: 400, height: 340, padding: 40 };

    it("maps top vertex to 100% Consistency", () => {
      const topPoint = { x: 200, y: 40 };
      const weights = cartesianToBarycentric(topPoint, size);
      expect(weights.c).toBeGreaterThan(95);
      expect(weights.a).toBeLessThan(5);
      expect(weights.p).toBeLessThan(5);
    });

    it("maps bottom-left vertex to 100% Availability", () => {
      const bLeftPoint = { x: 40, y: 300 };
      const weights = cartesianToBarycentric(bLeftPoint, size);
      expect(weights.a).toBeGreaterThan(95);
      expect(weights.c).toBeLessThan(5);
      expect(weights.p).toBeLessThan(5);
    });

    it("maps bottom-right vertex to 100% Partition Tolerance", () => {
      const bRightPoint = { x: 360, y: 300 };
      const weights = cartesianToBarycentric(bRightPoint, size);
      expect(weights.p).toBeGreaterThan(95);
      expect(weights.c).toBeLessThan(5);
      expect(weights.a).toBeLessThan(5);
    });

    it("performs round-trip conversion with low error", () => {
      const initial = { c: 45, a: 10, p: 45 };
      const point = barycentricToCartesian(initial, size);
      const roundTrip = cartesianToBarycentric(point, size);

      expect(Math.abs(roundTrip.c - initial.c)).toBeLessThanOrEqual(2);
      expect(Math.abs(roundTrip.a - initial.a)).toBeLessThanOrEqual(2);
      expect(Math.abs(roundTrip.p - initial.p)).toBeLessThanOrEqual(2);
    });
  });

  describe("simulatePartitionBehavior", () => {
    it("returns rejected write simulation for CP archetype", () => {
      const sim = simulatePartitionBehavior("CP", "testKey", "testVal");
      expect(sim.archetype).toBe("CP");
      expect(sim.status).toBe("rejected");
      expect(sim.explanation).toContain("minority partition");
    });

    it("returns eventual consistency simulation for AP archetype", () => {
      const sim = simulatePartitionBehavior("AP", "testKey", "testVal");
      expect(sim.archetype).toBe("AP");
      expect(sim.status).toBe("eventual");
      expect(sim.clientResponse).toContain("200 OK");
    });

    it("returns split-brain / deadlock warning for CA archetype", () => {
      const sim = simulatePartitionBehavior("CA", "testKey", "testVal");
      expect(sim.archetype).toBe("CA");
      expect(sim.status).toBe("split-brain");
      expect(sim.explanation).toContain("network partitions never occur");
    });
  });
});
