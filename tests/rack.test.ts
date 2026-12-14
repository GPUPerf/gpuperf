import { describe, expect, it } from "vitest";
import { POWER_FEEDS, RACK_TEMPLATES, canPlace, firstFreeSlot, summarizeRack, templateFromBuild, type RackItem } from "@/lib/rack";

const feed = (id: string) => POWER_FEEDS.find((f) => f.id === id)!;
const tpl = (id: string) => RACK_TEMPLATES.find((t) => t.id.includes(id))!;
let n = 0;
const place = (t: ReturnType<typeof tpl>, startU: number): RackItem => ({ ...t, uid: `u${n++}`, startU });

describe("Rack-Tetris", () => {
  it("leitet Höhe, Last und Gewicht aus dem Konfigurator ab", () => {
    const t = templateFromBuild({ chassisId: "rack-4u", gpuId: "h100-pcie", gpuCount: 8 })!;
    expect(t.heightU).toBe(4);
    expect(t.peakPowerW).toBe(700 + 8 * 350);
    expect(t.weightKg).toBeCloseTo(52 + 8 * 1.6, 1);
    expect(templateFromBuild({ chassisId: "ws-tower", gpuId: "l40s", gpuCount: 1 })).toBeNull();
  });

  it("verhindert Überlappung und Überstand", () => {
    const items = [place(tpl("rack-4u"), 1)]; // belegt HE 1–4
    expect(canPlace(items, 2, 4)).toBe(false);
    expect(canPlace(items, 2, 5)).toBe(true);
    expect(canPlace(items, 2, 42)).toBe(false);
    expect(canPlace(items, 4, 1, items[0].uid)).toBe(true); // Verschieben auf sich selbst
    expect(firstFreeSlot(items, 1)).toBe(5);
  });

  it("meldet ein volles Rack", () => {
    const sw = tpl("switch");
    const items: RackItem[] = Array.from({ length: 42 }, (_, i) => place(sw, i + 1));
    expect(firstFreeSlot(items, 1)).toBeNull();
  });

  it("warnt bei Überlast, Kopflastigkeit und fehlendem Switch", () => {
    const big = tpl("rack-4u");
    const items = [place(big, 1), place(big, 5), place(big, 30)];
    const s = summarizeRack(items, feed("2x16a"));
    expect(s.peakPowerW).toBe(3 * 3500);
    expect(s.heatBtuH).toBe(Math.round(10500 * 3.412));
    expect(s.errors.join()).toMatch(/überlastet/);
    expect(s.warnings.join()).toMatch(/untere Hälfte/);
    expect(s.warnings.join()).toMatch(/Kein Switch/);
  });

  it("ist mit Drehstrom und Switch sauber", () => {
    const s = summarizeRack([place(tpl("rack-4u"), 1), place(tpl("switch"), 42)], feed("3p32a"));
    expect(s.errors).toHaveLength(0);
    expect(s.warnings).toHaveLength(0);
    expect(s.usedU).toBe(5);
  });
});
