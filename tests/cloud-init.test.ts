import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { generateCloudInit, validateCloudInit } from "@/lib/cloud-init";

const base = { distro: "ubuntu-24.04" as const, stack: "CUDA" as const, docker: true, monitoring: true };

describe("generateCloudInit", () => {
  it("erzeugt gültiges YAML mit #cloud-config-Header", () => {
    const out = generateCloudInit({ ...base, hostname: "gpu-a1", sshKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBx+test florian@laptop" });
    expect(out.split("\n")[0]).toBe("#cloud-config");
    const doc = parse(out);
    expect(doc.hostname).toBe("gpu-a1");
    expect(doc.package_update).toBe(true);
    expect(doc.users[1].ssh_authorized_keys[0]).toMatch(/^ssh-ed25519 /);
    expect(doc.runcmd.join("\n")).toContain("cuda-drivers");
    expect(doc.runcmd.join("\n")).toContain("nvidia-container-toolkit");
    expect(doc.runcmd).toContain("usermod -aG docker gpuadmin");
    expect(doc.write_files[0].path).toBe("/etc/profile.d/cuda.sh");
    expect(doc.power_state.mode).toBe("reboot");
  });

  it("bewahrt Shell-Quotes in runcmd (ROCm)", () => {
    const doc = parse(generateCloudInit({ ...base, stack: "ROCm", distro: "ubuntu-22.04", docker: false }));
    const rocm = doc.runcmd.find((c: string) => c.startsWith("ROCM_DEB="));
    expect(rocm).toContain("grep -o 'amdgpu-install_[^\"]*_all.deb'");
    expect(rocm).toContain("ubuntu/jammy/");
    expect(doc.write_files).toBeUndefined();
  });

  it("lehnt manipulierte SSH-Keys und Benutzernamen ab", () => {
    expect(validateCloudInit({ ...base, sshKey: "ssh-ed25519 AAAA\nruncmd: [rm -rf /]" })).not.toHaveLength(0);
    expect(validateCloudInit({ ...base, username: "root; id" })).not.toHaveLength(0);
    expect(() => generateCloudInit({ ...base, hostname: "x'y" })).toThrow();
  });
});
