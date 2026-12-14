// "Rack-Tetris": Belegung eines 19"-Racks mit Strom-, Abwärme- und Gewichtsbilanz.

import { GPU_WEIGHT_KG } from "@/data/catalog";
import { evaluateBuild, type BuildInput } from "./configurator";

export const RACK_HEIGHT_U = 42;
export const W_TO_BTU_H = 3.412;

export interface RackTemplate {
  id: string;
  label: string;
  kind: "server" | "switch" | "patch" | "pdu";
  heightU: number;
  peakPowerW: number;
  weightKg: number;
  build?: BuildInput;
}

export interface RackItem extends RackTemplate {
  uid: string;
  startU: number; // unterste belegte HE (1 = ganz unten)
}

export interface PowerFeed {
  id: string;
  label: string;
  watts: number;
}

export const POWER_FEEDS: PowerFeed[] = [
  { id: "1x16a", label: "1× 16 A einphasig (3,7 kW)", watts: 3680 },
  { id: "2x16a", label: "2× 16 A einphasig (7,4 kW)", watts: 7360 },
  { id: "3p32a", label: "CEE 32 A dreiphasig (22 kW)", watts: 22080 },
];

export const MAX_RACK_LOAD_KG = 1000;
export const HEAVY_ITEM_KG = 40;

export function templateFromBuild(build: BuildInput, label?: string): RackTemplate | null {
  const r = evaluateBuild(build);
  if (!r.ok || !r.chassis || !r.gpu) return null;
  return {
    id: `build-${build.chassisId}-${build.gpuId}-${build.gpuCount}`,
    label: label ?? `${r.chassis.formFactor}: ${r.gpuCount}× ${r.gpu.name}`,
    kind: "server",
    heightU: r.chassis.heightU,
    peakPowerW: r.peakPowerW,
    weightKg: Math.round((r.chassis.weightKg + r.gpuCount * GPU_WEIGHT_KG) * 10) / 10,
    build,
  };
}

const presetBuilds: [BuildInput, string][] = [
  [{ chassisId: "rack-4u", gpuId: "h100-pcie", gpuCount: 8 }, "4U Training: 8× H100"],
  [{ chassisId: "rack-2u", gpuId: "l40s", gpuCount: 4 }, "2U Inference: 4× L40S"],
  [{ chassisId: "rack-2u", gpuId: "mi210", gpuCount: 4 }, "2U ROCm: 4× MI210"],
];

export const RACK_TEMPLATES: RackTemplate[] = [
  ...presetBuilds.map(([b, l]) => templateFromBuild(b, l)!),
  { id: "switch-1u", label: "1U Switch 48× 25G", kind: "switch", heightU: 1, peakPowerW: 180, weightKg: 8 },
  { id: "patch-1u", label: "1U Patchpanel", kind: "patch", heightU: 1, peakPowerW: 0, weightKg: 1.5 },
  { id: "pdu-1u", label: "1U PDU / Kabelmanagement", kind: "pdu", heightU: 1, peakPowerW: 10, weightKg: 4 },
];

export function overlaps(a: { startU: number; heightU: number }, b: { startU: number; heightU: number }) {
  return a.startU < b.startU + b.heightU && b.startU < a.startU + a.heightU;
}

/** Prüft, ob ein Gerät an startU passt. ignoreUid erlaubt das Verschieben eines bereits platzierten Geräts. */
export function canPlace(items: RackItem[], heightU: number, startU: number, ignoreUid?: string): boolean {
  if (!Number.isInteger(startU) || startU < 1 || startU + heightU - 1 > RACK_HEIGHT_U) return false;
  return !items.some((i) => i.uid !== ignoreUid && overlaps(i, { startU, heightU }));
}

/** Erste freie Position von unten (schwere Geräte gehören nach unten). */
export function firstFreeSlot(items: RackItem[], heightU: number): number | null {
  for (let u = 1; u + heightU - 1 <= RACK_HEIGHT_U; u++) if (canPlace(items, heightU, u)) return u;
  return null;
}

export interface RackSummary {
  usedU: number;
  freeU: number;
  peakPowerW: number;
  powerPct: number;
  heatBtuH: number;
  weightKg: number;
  errors: string[];
  warnings: string[];
}

export function summarizeRack(items: RackItem[], feed: PowerFeed): RackSummary {
  const usedU = items.reduce((s, i) => s + i.heightU, 0);
  const peakPowerW = items.reduce((s, i) => s + i.peakPowerW, 0);
  const weightKg = Math.round(items.reduce((s, i) => s + i.weightKg, 0) * 10) / 10;
  const powerPct = Math.round((peakPowerW / feed.watts) * 100);
  const errors: string[] = [];
  const warnings: string[] = [];

  if (peakPowerW > feed.watts) errors.push(`Stromkreis überlastet: ${peakPowerW} W bei ${feed.watts} W Absicherung. Die Sicherung fliegt.`);
  else if (peakPowerW > feed.watts * 0.8) warnings.push("Über 80 % der Absicherung – für Dauerlast zu knapp.");
  if (weightKg > MAX_RACK_LOAD_KG) errors.push(`Rack überladen: ${weightKg} kg (max. ${MAX_RACK_LOAD_KG} kg statisch).`);

  const topHeavy = items.filter((i) => i.weightKg >= HEAVY_ITEM_KG && i.startU > RACK_HEIGHT_U / 2);
  if (topHeavy.length) warnings.push(`${topHeavy.map((i) => i.label).join(", ")}: schwere Geräte gehören in die untere Hälfte (Kippgefahr).`);

  const servers = items.filter((i) => i.kind === "server").length;
  if (servers > 0 && !items.some((i) => i.kind === "switch")) warnings.push("Kein Switch im Rack – die Server reden nicht miteinander.");

  return { usedU, freeU: RACK_HEIGHT_U - usedU, peakPowerW, powerPct, heatBtuH: Math.round(peakPowerW * W_TO_BTU_H), weightKg, errors, warnings };
}
