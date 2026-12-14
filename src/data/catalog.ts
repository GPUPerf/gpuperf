// Hardware-Katalog von GPUPERF.com.
// Technische Daten nach Herstellerangaben (gerundet). Preise sind Beispiel-Richtpreise
// in EUR netto für Demo-Zwecke und KEIN verbindliches Angebot.

export type Vendor = "NVIDIA" | "AMD";
export type Stack = "CUDA" | "ROCm";

export interface Gpu {
  id: string;
  vendor: Vendor;
  name: string;
  segment: "Workstation" | "Datacenter" | "Consumer";
  vramGb: number;
  memoryType: string;
  fp16Tflops: number; // dichte FP16-Tensor-/Matrix-Leistung, gerundet
  tdpW: number;
  slotWidth: 1 | 2 | 3 | 4;
  passiveCooling: boolean;
  stack: Stack;
  priceEur: number;
}

export interface Chassis {
  id: string;
  name: string;
  formFactor: string;
  maxGpus: number;
  maxSlotWidth: number; // max. Slotbreite je GPU
  supportsPassive: boolean;
  psuW: number; // nutzbare Netzteilleistung (redundant)
  heightU: number; // Höheneinheiten im 19"-Rack (Tower mit Rack-Kit)
  weightKg: number; // ohne GPUs
  basePowerW: number; // CPU, RAM, Lüfter, Storage
  cpu: string;
  ramGb: number;
  priceEur: number;
}

export const GPUS: Gpu[] = [
  { id: "rtx-4090", vendor: "NVIDIA", name: "GeForce RTX 4090", segment: "Consumer", vramGb: 24, memoryType: "GDDR6X", fp16Tflops: 165, tdpW: 450, slotWidth: 3, passiveCooling: false, stack: "CUDA", priceEur: 1850 },
  { id: "rtx-5090", vendor: "NVIDIA", name: "GeForce RTX 5090", segment: "Consumer", vramGb: 32, memoryType: "GDDR7", fp16Tflops: 210, tdpW: 575, slotWidth: 3, passiveCooling: false, stack: "CUDA", priceEur: 2400 },
  { id: "rtx-6000-ada", vendor: "NVIDIA", name: "RTX 6000 Ada", segment: "Workstation", vramGb: 48, memoryType: "GDDR6 ECC", fp16Tflops: 182, tdpW: 300, slotWidth: 2, passiveCooling: false, stack: "CUDA", priceEur: 6900 },
  { id: "l40s", vendor: "NVIDIA", name: "L40S", segment: "Datacenter", vramGb: 48, memoryType: "GDDR6 ECC", fp16Tflops: 362, tdpW: 350, slotWidth: 2, passiveCooling: true, stack: "CUDA", priceEur: 8200 },
  { id: "h100-pcie", vendor: "NVIDIA", name: "H100 PCIe", segment: "Datacenter", vramGb: 80, memoryType: "HBM2e", fp16Tflops: 756, tdpW: 350, slotWidth: 2, passiveCooling: true, stack: "CUDA", priceEur: 27500 },
  { id: "w7900", vendor: "AMD", name: "Radeon PRO W7900", segment: "Workstation", vramGb: 48, memoryType: "GDDR6 ECC", fp16Tflops: 122, tdpW: 295, slotWidth: 3, passiveCooling: false, stack: "ROCm", priceEur: 3900 },
  { id: "mi210", vendor: "AMD", name: "Instinct MI210", segment: "Datacenter", vramGb: 64, memoryType: "HBM2e", fp16Tflops: 181, tdpW: 300, slotWidth: 2, passiveCooling: true, stack: "ROCm", priceEur: 9800 },
];

export const CHASSIS: Chassis[] = [
  { id: "ws-tower", name: "GPUPERF Workstation Tower", formFactor: "Tower", maxGpus: 2, maxSlotWidth: 3, supportsPassive: false, psuW: 1600, heightU: 4, weightKg: 24, basePowerW: 350, cpu: "AMD Ryzen Threadripper 7960X (24C)", ramGb: 128, priceEur: 4200 },
  { id: "rack-2u", name: "GPUPERF 2U Inference Node", formFactor: "2U Rack", maxGpus: 4, maxSlotWidth: 2, supportsPassive: true, psuW: 2400, heightU: 2, weightKg: 28, basePowerW: 450, cpu: "AMD EPYC 9354 (32C)", ramGb: 256, priceEur: 7900 },
  { id: "rack-4u", name: "GPUPERF 4U Training Node", formFactor: "4U Rack", maxGpus: 8, maxSlotWidth: 2, supportsPassive: true, psuW: 4800, heightU: 4, weightKg: 52, basePowerW: 700, cpu: "2× AMD EPYC 9454 (48C)", ramGb: 1024, priceEur: 16500 },
];

export const GPU_WEIGHT_KG = 1.6; // Durchschnitt je Karte

export const findGpu = (id: string) => GPUS.find((g) => g.id === id);
export const findChassis = (id: string) => CHASSIS.find((c) => c.id === id);
