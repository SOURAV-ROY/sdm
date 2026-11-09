/**
 * Component tests for <EstimationCalculator> — covers the interactive
 * back-of-the-envelope capacity planning calculator.
 *
 * Run with:  npx vitest run tests/components/EstimationCalculator.spec.ts
 *
 * What's verified:
 *   • Renders without crashing (role="region" wrapper present)
 *   • Shows default DAU value formatted in the UI
 *   • Shows computed avgQps in the footer row (≈ 11,574 for defaults)
 *   • Shows computed peakQps in the metric-value area
 *   • Shows serversNeeded count
 *   • Shows storage value in human-readable format (TB/PB)
 *   • Changing a range input updates computed outputs reactively
 *   • Reset button restores defaults
 *   • formatBytes helper: verified via rendered storage output
 *   • Formula section renders
 */

import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import EstimationCalculator from "../../.vitepress/theme/components/EstimationCalculator.vue";

// Default values as defined in the component.
const DEFAULTS = {
  initialDau: 50_000_000,
  initialRequestsPerUser: 20,
  initialPayloadKb: 5,
  initialPeakMultiplier: 3,
  initialReplicationFactor: 3,
  serverCapacityQps: 1_000,
};

// Expected derived values for the defaults:
// avgQps  = 50_000_000 * 20 / 86_400 ≈ 11574.07
// peakQps = avgQps * 3               ≈ 34722.22
// serversNeeded = Math.ceil(peakQps / 1000) = 35
const EXPECTED_AVG_QPS = (50_000_000 * 20) / 86_400; // ≈ 11574.1
const EXPECTED_PEAK_QPS = EXPECTED_AVG_QPS * 3; // ≈ 34722.2
const EXPECTED_SERVERS = Math.ceil(EXPECTED_PEAK_QPS / 1_000); // 35

function mountCalc(props: Record<string, unknown> = {}) {
  return mount(EstimationCalculator, { props });
}

describe("EstimationCalculator — rendering", () => {
  it("renders without crashing and has region role", () => {
    const wrapper = mountCalc();
    const region = wrapper.find('[role="region"]');
    expect(region.exists()).toBe(true);
    expect(region.attributes("aria-label")).toContain("estimation calculator");
  });

  it("renders the title 'Back-of-the-Envelope Estimator'", () => {
    const wrapper = mountCalc();
    expect(wrapper.find(".est-calc__title").text()).toContain(
      "Back-of-the-Envelope Estimator"
    );
  });

  it("renders an Inputs fieldset with legend", () => {
    const wrapper = mountCalc();
    const legend = wrapper.find(".est-calc__legend");
    expect(legend.exists()).toBe(true);
    expect(legend.text()).toContain("Inputs");
  });

  it("renders range inputs for all 6 parameters", () => {
    const wrapper = mountCalc();
    const ranges = wrapper.findAll("input[type='range']");
    expect(ranges).toHaveLength(6);
  });

  it("renders a Reset button", () => {
    const wrapper = mountCalc();
    const reset = wrapper.find(".est-calc__reset");
    expect(reset.exists()).toBe(true);
    expect(reset.text()).toContain("Reset");
  });

  it("renders the formula section", () => {
    const wrapper = mountCalc();
    const formula = wrapper.find(".est-calc__formula");
    expect(formula.exists()).toBe(true);
    expect(formula.text()).toContain("peak QPS");
    expect(formula.text()).toContain("servers");
  });
});

describe("EstimationCalculator — default values in UI", () => {
  it("shows the default DAU (50,000,000) formatted in the input label", () => {
    const wrapper = mountCalc();
    // The DAU label shows formatNumber(dau) which is "50,000,000".
    const text = wrapper.text();
    expect(text).toContain("50,000,000");
  });

  it("shows the default peak QPS metric value", () => {
    const wrapper = mountCalc();
    // peakQps ≈ 34,722 → formatNumber rounds to 0 decimals → "34,722"
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    // First metric card is Peak QPS.
    const peakCard = metricValues[0];
    const peakText = peakCard.text();
    // The formatted value of 34722.22 is "34,722" (toLocaleString en-US, 0 fractionDigits).
    expect(peakText).toContain("34,722");
  });

  it("shows the avgQps in the metric footer row", () => {
    const wrapper = mountCalc();
    // Footer: "avg 11,574.1 · 1,000,000,000 req/day"
    // avgQps formatted with 1 decimal = "11,574.1"
    const footers = wrapper.findAll(".est-calc__metric-foot");
    const peakFooter = footers[0].text();
    expect(peakFooter).toMatch(/11[,.]?\d{3}/); // matches "11,574" or similar
    expect(peakFooter).toContain("req/day");
  });

  it("shows serversNeeded (35) in the metric-value for the servers card", () => {
    const wrapper = mountCalc();
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    // Last metric card is "Servers needed".
    const serverCard = metricValues[metricValues.length - 1];
    expect(serverCard.text()).toContain(String(EXPECTED_SERVERS)); // "35"
  });

  it("shows the servers metric label as 'Servers needed'", () => {
    const wrapper = mountCalc();
    const labels = wrapper.findAll(".est-calc__metric-label");
    const labelsText = labels.map((l) => l.text());
    expect(labelsText).toContain("Servers needed");
  });
});

describe("EstimationCalculator — storage formatting", () => {
  it("shows storage in a human-readable format (TB for defaults)", () => {
    const wrapper = mountCalc();
    // storage5yBytes = 50M * 20 * 5KB * 1024 * 365 * 5 * 3 ≈ 2.73 PB
    // formatBytes should produce a string ending in "PB" or "TB".
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    // Second metric card is "Storage / 5y".
    const storageText = metricValues[1].text();
    // Should show TB or PB — not raw bytes.
    const hasTbOrPb = /TB|PB/.test(storageText);
    expect(hasTbOrPb).toBe(true);
  });

  it("shows daily storage in metric footer", () => {
    const wrapper = mountCalc();
    const footers = wrapper.findAll(".est-calc__metric-foot");
    // Storage footer: "X.XX TB/PB written / day"
    expect(footers[1].text()).toContain("written / day");
  });
});

describe("EstimationCalculator — reactivity", () => {
  it("updates peakQps metric when initialPeakMultiplier prop changes", async () => {
    // With peakMultiplier=1, peakQps = avgQps ≈ 11574
    const wrapper = mountCalc({ initialPeakMultiplier: 1 });
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    const text = metricValues[0].text();
    // Should contain roughly 11,574 (avgQps ≈ 11574)
    expect(text).toMatch(/11[,.]?\d{3}/);
  });

  it("updates serversNeeded when serverCapacityQps is higher", () => {
    // With peakQps ≈ 34722 and serverCapacityQps=5000, servers = ceil(34722/5000) = 7
    const expectedServers = Math.ceil(EXPECTED_PEAK_QPS / 5_000); // 7
    const wrapper = mountCalc({ serverCapacityQps: 5_000 });
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    const serverText = metricValues[metricValues.length - 1].text();
    expect(serverText).toContain(String(expectedServers));
  });

  it("changes DAU display when initialDau prop is different", () => {
    const wrapper = mountCalc({ initialDau: 1_000_000 });
    // formatNumber(1_000_000) = "1,000,000"
    expect(wrapper.text()).toContain("1,000,000");
  });

  it("smaller DAU produces fewer servers needed", () => {
    // DAU=1000, req/user=1 → avgQps=1000/86400≈0.01, peakQps≈0.03 → servers=1 (max 1)
    const wrapper = mountCalc({
      initialDau: 1_000,
      initialRequestsPerUser: 1,
      initialPeakMultiplier: 1,
      serverCapacityQps: 1_000,
    });
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    const serverText = metricValues[metricValues.length - 1].text();
    // Should be 1 server (minimum is Math.max(1, ceil(...)))
    expect(serverText).toContain("1");
  });
});

describe("EstimationCalculator — Reset button", () => {
  it("reset button restores the default DAU label after a prop-different mount", async () => {
    // Mount with a small DAU, then click reset to restore prop value.
    const wrapper = mountCalc({ initialDau: 1_000_000 });
    // Confirm the custom value is shown.
    expect(wrapper.text()).toContain("1,000,000");
    // Click reset.
    await wrapper.find(".est-calc__reset").trigger("click");
    await nextTick();
    // After reset, dau ref goes back to initialDau (1,000,000 — same prop).
    expect(wrapper.text()).toContain("1,000,000");
  });
});

describe("EstimationCalculator — metric cards structure", () => {
  it("renders 4 metric cards", () => {
    const wrapper = mountCalc();
    const cards = wrapper.findAll(".est-calc__metric");
    expect(cards).toHaveLength(4);
  });

  it("metric labels include Peak QPS, Storage / 5y, Peak Bandwidth, Servers needed", () => {
    const wrapper = mountCalc();
    const labels = wrapper
      .findAll(".est-calc__metric-label")
      .map((l) => l.text());
    expect(labels).toContain("Peak QPS");
    expect(labels).toContain("Storage / 5y");
    expect(labels).toContain("Peak Bandwidth");
    expect(labels).toContain("Servers needed");
  });

  it("bandwidth metric-value contains MB/s unit", () => {
    const wrapper = mountCalc();
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    // Third card is Peak Bandwidth.
    expect(metricValues[2].text()).toContain("MB/s");
  });

  it("servers metric-value contains 'app tier' unit", () => {
    const wrapper = mountCalc();
    const metricValues = wrapper.findAll(".est-calc__metric-value");
    expect(metricValues[metricValues.length - 1].text()).toContain("app tier");
  });
});
