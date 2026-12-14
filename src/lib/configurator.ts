import { findChassis, findGpu, type Chassis, type Gpu } from "@/data/catalog";

export interface BuildInput {
  chassisId: string;
  gpuId: string;
  gpuCount: number;
}

export interface BuildResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  chassis?: Chassis;
  gpu?: Gpu;
  gpuCount: number;
  totalVramGb: number;
  totalFp16Tflops: number;
  peakPowerW: number;
  psuHeadroomPct: number;
  /** Grobe Abschätzung: Parameter (Mrd.) eines LLM, das in FP16 inkl. ~20 % Overhead in den VRAM passt. */
  maxLlmParamsB: number;
  energyCostPerMonthEur: number;
  priceEur: number;
  eurPerTflop: number;
}

export const ENERGY_PRICE_EUR_PER_KWH = 0.3;
export const HOURS_PER_MONTH = 730;
export const PSU_SAFETY_MARGIN = 0.8; // Dauerlast max. 80 % der Netzteilleistung

export function evaluateBuild(input: BuildInput, utilization = 0.6): BuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const chassis = findChassis(input.chassisId);
  const gpu = findGpu(input.gpuId);
  const gpuCount = Math.floor(input.gpuCount);

  if (!chassis) errors.push(`Unbekanntes Gehäuse: ${input.chassisId}`);
  if (!gpu) errors.push(`Unbekannte GPU: ${input.gpuId}`);
  if (!Number.isFinite(gpuCount) || gpuCount < 1) errors.push("Mindestens eine GPU erforderlich.");

  const empty: BuildResult = {
    ok: false, errors, warnings, chassis, gpu, gpuCount: Math.max(0, gpuCount || 0),
    totalVramGb: 0, totalFp16Tflops: 0, peakPowerW: 0, psuHeadroomPct: 0,
    maxLlmParamsB: 0, energyCostPerMonthEur: 0, priceEur: 0, eurPerTflop: 0,
  };
  if (!chassis || !gpu || errors.length) return empty;

  if (gpuCount > chassis.maxGpus) errors.push(`${chassis.name} nimmt maximal ${chassis.maxGpus} GPUs auf.`);
  if (gpu.slotWidth > chassis.maxSlotWidth)
    errors.push(`${gpu.name} belegt ${gpu.slotWidth} Slots, ${chassis.name} erlaubt max. ${chassis.maxSlotWidth}.`);
  if (gpu.passiveCooling && !chassis.supportsPassive)
    errors.push(`${gpu.name} ist passiv gekühlt und braucht ein Rack-Gehäuse mit Durchzugslüftung.`);
  if (!gpu.passiveCooling && chassis.supportsPassive && gpu.segment === "Consumer")
    warnings.push("Consumer-Karten mit Axiallüftern sind im Rack-Dauerbetrieb thermisch kritisch.");

  const peakPowerW = chassis.basePowerW + gpu.tdpW * gpuCount;
  const usable = chassis.psuW * PSU_SAFETY_MARGIN;
  if (peakPowerW > chassis.psuW) errors.push(`Spitzenlast ${peakPowerW} W übersteigt das Netzteil (${chassis.psuW} W).`);
  else if (peakPowerW > usable) warnings.push(`Spitzenlast über ${PSU_SAFETY_MARGIN * 100} % der Netzteilleistung – wenig Reserve.`);

  const totalVramGb = gpu.vramGb * gpuCount;
  const totalFp16Tflops = gpu.fp16Tflops * gpuCount;
  const priceEur = chassis.priceEur + gpu.priceEur * gpuCount;
  const avgPowerW = chassis.basePowerW + gpu.tdpW * gpuCount * utilization;
  const energyCostPerMonthEur = (avgPowerW / 1000) * HOURS_PER_MONTH * ENERGY_PRICE_EUR_PER_KWH;

  return {
    ok: errors.length === 0,
    errors, warnings, chassis, gpu, gpuCount,
    totalVramGb,
    totalFp16Tflops,
    peakPowerW,
    psuHeadroomPct: Math.round((1 - peakPowerW / chassis.psuW) * 100),
    maxLlmParamsB: Math.floor(totalVramGb / (2 * 1.2)),
    energyCostPerMonthEur: round2(energyCostPerMonthEur),
    priceEur,
    eurPerTflop: round2(priceEur / totalFp16Tflops),
  };
}

export interface QuoteLine { label: string; qty: number; unitEur: number; totalEur: number }
export interface Quote {
  id: string;
  createdAt: string;
  lines: QuoteLine[];
  netEur: number;
  vatEur: number;
  grossEur: number;
  note: string;
}

export const VAT_RATE = 0.19;

export function buildQuote(input: BuildInput, now = new Date()): Quote {
  const r = evaluateBuild(input);
  if (!r.ok || !r.chassis || !r.gpu) throw new Error(r.errors.join(" ") || "Ungültige Konfiguration");
  const lines: QuoteLine[] = [
    { label: `${r.chassis.name} (${r.chassis.cpu}, ${r.chassis.ramGb} GB RAM)`, qty: 1, unitEur: r.chassis.priceEur, totalEur: r.chassis.priceEur },
    { label: `${r.gpu.vendor} ${r.gpu.name} ${r.gpu.vramGb} GB`, qty: r.gpuCount, unitEur: r.gpu.priceEur, totalEur: r.gpu.priceEur * r.gpuCount },
    { label: `Linux-Vorinstallation (Ubuntu 24.04 LTS, ${r.gpu.stack})`, qty: 1, unitEur: 0, totalEur: 0 },
  ];
  const netEur = lines.reduce((s, l) => s + l.totalEur, 0);
  const vatEur = round2(netEur * VAT_RATE);
  const stamp = now.toISOString().slice(0, 10).replace(/-/g, "");
  return {
    id: `GP-${stamp}-${r.chassis.id}-${r.gpu.id}-${r.gpuCount}`.toUpperCase(),
    createdAt: now.toISOString(),
    lines, netEur, vatEur, grossEur: round2(netEur + vatEur),
    note: "Demo-Angebot mit Beispielpreisen – nicht verbindlich.",
  };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
