// Erzeugt Installationsschritte für GPU-Server unter Ubuntu LTS.
// Dieselben Schritte nutzen das Bash-Skript (hier) und der cloud-init-Export (cloud-init.ts).
// Bewusst idempotent; nur offizielle Paketquellen.

export type Distro = "ubuntu-22.04" | "ubuntu-24.04";
export type Stack = "CUDA" | "ROCm";

export interface SetupOptions {
  distro: Distro;
  stack: Stack;
  docker: boolean;
  monitoring: boolean; // Prometheus-Exporter für GPU-Metriken
  hostname?: string;
}

export interface Step {
  label: string;
  cmds: string[];
}

export const HOSTNAME_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export function validateSetup(o: SetupOptions): string[] {
  const errors: string[] = [];
  if (!["ubuntu-22.04", "ubuntu-24.04"].includes(o.distro)) errors.push("Nicht unterstützte Distribution.");
  if (!["CUDA", "ROCm"].includes(o.stack)) errors.push("Stack muss CUDA oder ROCm sein.");
  if (o.hostname && !HOSTNAME_RE.test(o.hostname)) errors.push("Ungültiger Hostname (nur a-z, 0-9, Bindestrich).");
  return errors;
}

export function distroInfo(distro: Distro) {
  const version = distro.split("-")[1]; // 22.04 / 24.04
  return {
    version,
    repoId: "ubuntu" + version.replace(".", ""), // ubuntu2404
    codename: version === "24.04" ? "noble" : "jammy",
  };
}

/** Installationsschritte ohne Basis-Update und Hostname (die regelt der jeweilige Generator). */
export function installSteps(o: SetupOptions): Step[] {
  const { repoId, codename } = distroInfo(o.distro);
  const steps: Step[] = [];

  if (o.stack === "CUDA") {
    steps.push(
      {
        label: "NVIDIA CUDA-Repository einrichten",
        cmds: [
          `curl -fsSLo /tmp/cuda-keyring.deb https://developer.download.nvidia.com/compute/cuda/repos/${repoId}/x86_64/cuda-keyring_1.1-1_all.deb`,
          "dpkg -i /tmp/cuda-keyring.deb && apt-get update",
        ],
      },
      { label: "Treiber und CUDA-Toolkit installieren", cmds: ["apt-get install -y cuda-drivers cuda-toolkit"] },
      { label: "Persistence-Mode aktivieren", cmds: ["systemctl enable --now nvidia-persistenced || true"] },
    );
  } else {
    steps.push(
      {
        label: "AMD ROCm über amdgpu-install einrichten",
        cmds: [
          `ROCM_DEB=$(curl -fsSL https://repo.radeon.com/amdgpu-install/latest/ubuntu/${codename}/ | grep -o 'amdgpu-install_[^"]*_all.deb' | head -n1) && curl -fsSLo /tmp/amdgpu-install.deb "https://repo.radeon.com/amdgpu-install/latest/ubuntu/${codename}/$ROCM_DEB"`,
          "apt-get install -y /tmp/amdgpu-install.deb && apt-get update",
          "amdgpu-install -y --usecase=rocm",
        ],
      },
    );
  }

  if (o.docker) {
    steps.push({ label: "Docker Engine installieren", cmds: ["curl -fsSL https://get.docker.com | sh"] });
    if (o.stack === "CUDA") {
      steps.push({
        label: "NVIDIA Container Toolkit installieren",
        cmds: [
          "curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | gpg --dearmor --yes -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg",
          "curl -fsSL https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' > /etc/apt/sources.list.d/nvidia-container-toolkit.list",
          "apt-get update && apt-get install -y nvidia-container-toolkit",
          "nvidia-ctk runtime configure --runtime=docker && systemctl restart docker",
        ],
      });
    }
  }

  if (o.monitoring) {
    const cmds: string[] = [];
    if (o.stack === "CUDA" && o.docker)
      cmds.push("docker run -d --restart unless-stopped --gpus all -p 9400:9400 --name dcgm-exporter nvcr.io/nvidia/k8s/dcgm-exporter:latest");
    if (o.stack === "ROCm") cmds.push("apt-get install -y amd-smi-lib || true");
    cmds.push("apt-get install -y prometheus-node-exporter && systemctl enable --now prometheus-node-exporter");
    steps.push({ label: "Monitoring (Prometheus, GPU-Metriken)", cmds });
  }
  return steps;
}

export const BASE_PACKAGES = ["build-essential", "curl", "gnupg", "ca-certificates", "pciutils"];

export function verifyCommand(stack: Stack) {
  return stack === "CUDA"
    ? "nvidia-smi || echo 'Neustart erforderlich, danach nvidia-smi ausführen.'"
    : "rocminfo | grep -E 'Marketing Name' || echo 'Neustart erforderlich, danach rocminfo ausführen.'";
}

export function generateSetupScript(o: SetupOptions): string {
  const errors = validateSetup(o);
  if (errors.length) throw new Error(errors.join(" "));
  const { version } = distroInfo(o.distro);
  const out: string[] = [];
  const add = (...l: string[]) => out.push(...l);

  add(
    "#!/usr/bin/env bash",
    `# GPUPERF.com Setup – ${o.stack} auf Ubuntu ${version}`,
    "# Ausführen als root: sudo bash gpuperf-setup.sh",
    "set -euo pipefail",
    "",
    'log() { printf "\\n[gpuperf] %s\\n" "$*"; }',
    '[[ $EUID -eq 0 ]] || { echo "Bitte als root ausführen." >&2; exit 1; }',
    `grep -q "VERSION_ID=\\"${version}\\"" /etc/os-release || { echo "Erwartet Ubuntu ${version}." >&2; exit 1; }`,
    "",
  );
  if (o.hostname) add(`log "Hostname setzen"`, `hostnamectl set-hostname ${o.hostname}`, "");
  add(
    'log "System aktualisieren"',
    "apt-get update && apt-get -y upgrade",
    `apt-get install -y ${BASE_PACKAGES.join(" ")} linux-headers-$(uname -r)`,
    "",
  );
  for (const s of installSteps(o)) add(`log "${s.label}"`, ...s.cmds, "");
  if (o.stack === "CUDA") add("echo 'export PATH=/usr/local/cuda/bin:$PATH' > /etc/profile.d/cuda.sh", "");
  else add('for u in $(ls /home); do usermod -aG render,video "$u" || true; done', "");
  if (o.monitoring && o.stack === "CUDA" && !o.docker)
    add('echo "Hinweis: DCGM-Exporter läuft als Container – Docker-Option aktivieren."', "");
  add('log "Prüfung"', verifyCommand(o.stack), 'log "Fertig. Bitte neu starten: sudo reboot"', "");
  return out.join("\n");
}
