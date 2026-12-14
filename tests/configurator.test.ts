import { describe, expect, it } from "vitest";
import { buildQuote, evaluateBuild } from "@/lib/configurator";

describe("evaluateBuild", () => {
  it("akzeptiert eine gültige 2U-Konfiguration mit 4× L40S", () => {
    const r = evaluateBuild({ chassisId: "rack-2u", gpuId: "l40s", gpuCount: 4 });
    expect(r.ok).toBe(true);
    expect(r.totalVramGb).toBe(192);
    expect(r.peakPowerW).toBe(450 + 4 * 350);
    expect(r.maxLlmParamsB).toBe(80);
  });

  it("lehnt passive Karten im Tower ab", () => {
    const r = evaluateBuild({ chassisId: "ws-tower", gpuId: "h100-pcie", gpuCount: 1 });
    expect(r.ok).toBe(false);
    expect(r.errors.join()).toMatch(/passiv/);
  });

  it("lehnt 3-Slot-Karten im 2U-Rack ab", () => {
    const r = evaluateBuild({ chassisId: "rack-2u", gpuId: "rtx-4090", gpuCount: 1 });
    expect(r.errors.join()).toMatch(/Slots/);
  });

  it("erkennt Überschreitung der GPU-Anzahl", () => {
    const r = evaluateBuild({ chassisId: "ws-tower", gpuId: "rtx-6000-ada", gpuCount: 3 });
    expect(r.errors.join()).toMatch(/maximal 2/);
  });

  it("erkennt Netzteil-Überlast", () => {
    const r = evaluateBuild({ chassisId: "ws-tower", gpuId: "rtx-5090", gpuCount: 2 });
    // 350 + 2*575 = 1500 W bei 1600 W Netzteil -> Warnung (über 80 %)
    expect(r.ok).toBe(true);
    expect(r.warnings.join()).toMatch(/Reserve/);
  });

  it("meldet unbekannte IDs", () => {
    const r = evaluateBuild({ chassisId: "x", gpuId: "y", gpuCount: 1 });
    expect(r.ok).toBe(false);
    expect(r.errors).toHaveLength(2);
  });
});

describe("buildQuote", () => {
  it("berechnet Netto, MwSt. und Brutto", () => {
    const q = buildQuote({ chassisId: "rack-2u", gpuId: "l40s", gpuCount: 2 }, new Date("2026-12-14T10:00:00Z"));
    expect(q.netEur).toBe(7900 + 2 * 8200);
    expect(q.vatEur).toBeCloseTo(q.netEur * 0.19, 2);
    expect(q.grossEur).toBeCloseTo(q.netEur * 1.19, 2);
    expect(q.id).toBe("GP-20261214-RACK-2U-L40S-2");
  });

  it("wirft bei ungültiger Konfiguration", () => {
    expect(() => buildQuote({ chassisId: "ws-tower", gpuId: "l40s", gpuCount: 1 })).toThrow();
  });
});
