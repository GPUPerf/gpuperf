import { describe, expect, it } from "vitest";
import { generateSetupScript, validateSetup } from "@/lib/setup-script";

describe("generateSetupScript", () => {
  it("erzeugt CUDA-Skript mit Container-Toolkit", () => {
    const s = generateSetupScript({ distro: "ubuntu-24.04", stack: "CUDA", docker: true, monitoring: true });
    expect(s.startsWith("#!/usr/bin/env bash")).toBe(true);
    expect(s).toContain("set -euo pipefail");
    expect(s).toContain("repos/ubuntu2404/");
    expect(s).toContain("nvidia-container-toolkit");
    expect(s).toContain("dcgm-exporter");
  });

  it("erzeugt ROCm-Skript für 22.04 ohne NVIDIA-Pakete", () => {
    const s = generateSetupScript({ distro: "ubuntu-22.04", stack: "ROCm", docker: false, monitoring: false });
    expect(s).toContain("ubuntu/jammy/");
    expect(s).toContain("--usecase=rocm");
    expect(s).not.toMatch(/nvidia/i);
  });

  it("lehnt Hostnamen mit Shell-Sonderzeichen ab", () => {
    expect(validateSetup({ distro: "ubuntu-24.04", stack: "CUDA", docker: false, monitoring: false, hostname: "a;rm -rf /" })).not.toHaveLength(0);
    expect(() => generateSetupScript({ distro: "ubuntu-24.04", stack: "CUDA", docker: false, monitoring: false, hostname: "$(id)" })).toThrow();
  });
});
