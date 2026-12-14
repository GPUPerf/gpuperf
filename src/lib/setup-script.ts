// Erzeugt ein Bash-Setup-Skript für GPU-Server unter Ubuntu LTS.
// Bewusst idempotent und mit "set -euo pipefail"; nutzt nur offizielle Paketquellen.

export type Distro = "ubuntu-22.04" | "ubuntu-24.04";
export type Stack = "CUDA" | "ROCm";

export interface SetupOptions {
  distro: Distro;
  stack: Stack;
  docker: boolean;
  monitoring: boolean; // Prometheus-Exporter für GPU-Metriken
  hostname?: string;
}

const HOSTNAME_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

export function validateSetup(o: SetupOptions): string[] {
  const errors: string[] = [];
  if (!["ubuntu-22.04", "ubuntu-24.04"].includes(o.distro)) errors.push("Nicht unterstützte Distribution.");
  if (!["CUDA", "ROCm"].includes(o.stack)) errors.push("Stack muss CUDA oder ROCm sein.");
  if (o.hostname && !HOSTNAME_RE.test(o.hostname)) errors.push("Ungültiger Hostname (nur a-z, 0-9, Bindestrich).");
  return errors;
}

export function generateSetupScript(o: SetupOptions): string {
  const errors = validateSetup(o);
  if (errors.length) throw new Error(errors.join(" "));
  const ver = o.distro.split("-")[1]; // 22.04 / 24.04
  const repoId = "ubuntu" + ver.replace(".", ""); // ubuntu2404
  const codename = ver === "24.04" ? "noble" : "jammy";
  const out: string[] = [];
  const add = (...l: string[]) => out.push(...l);

  add(
    "#!/usr/bin/env bash",
    `# GPUPERF.com Setup – ${o.stack} auf Ubuntu ${ver}`,
    "# Ausführen als root: sudo bash gpuperf-setup.sh",
    "set -euo pipefail",
    "",
    'log() { printf "\\n[gpuperf] %s\\n" "$*"; }',
    '[[ $EUID -eq 0 ]] || { echo "Bitte als root ausführen." >&2; exit 1; }',
    `grep -q "VERSION_ID=\\"${ver}\\"" /etc/os-release || { echo "Erwartet Ubuntu ${ver}." >&2; exit 1; }`,
    "",
  );
  if (o.hostname) add(`log "Hostname setzen"`, `hostnamectl set-hostname ${o.hostname}`, "");
  add(
    'log "System aktualisieren"',
    "apt-get update && apt-get -y upgrade",
    "apt-get install -y build-essential curl gnupg ca-certificates pciutils linux-headers-$(uname -r)",
    "",
  );

  if (o.stack === "CUDA") {
    add(
      'log "NVIDIA CUDA-Repository einrichten"',
      `curl -fsSLo /tmp/cuda-keyring.deb https://developer.download.nvidia.com/compute/cuda/repos/${repoId}/x86_64/cuda-keyring_1.1-1_all.deb`,
      "dpkg -i /tmp/cuda-keyring.deb && apt-get update",
      'log "Treiber und CUDA-Toolkit installieren"',
      "apt-get install -y cuda-drivers cuda-toolkit",
      "echo 'export PATH=/usr/local/cuda/bin:$PATH' > /etc/profile.d/cuda.sh",
      'log "Persistence-Mode aktivieren"',
      "systemctl enable --now nvidia-persistenced || true",
      "",
    );
  } else {
    add(
      'log "AMD ROCm über amdgpu-install einrichten"',
      `ROCM_DEB=$(curl -fsSL https://repo.radeon.com/amdgpu-install/latest/ubuntu/${codename}/ | grep -o 'amdgpu-install_[^"]*_all.deb' | head -n1)`,
      `curl -fsSLo /tmp/amdgpu-install.deb "https://repo.radeon.com/amdgpu-install/latest/ubuntu/${codename}/$ROCM_DEB"`,
      "apt-get install -y /tmp/amdgpu-install.deb && apt-get update",
      "amdgpu-install -y --usecase=rocm",
      'log "Benutzer zu render/video hinzufügen"',
      'for u in $(ls /home); do usermod -aG render,video "$u" || true; done',
      "",
    );
  }

  if (o.docker) {
    add(
      'log "Docker Engine installieren"',
      "curl -fsSL https://get.docker.com | sh",
    );
    if (o.stack === "CUDA") {
      add(
        'log "NVIDIA Container Toolkit installieren"',
        "curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey | gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg",
        "curl -fsSL https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \\",
        "  | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \\",
        "  > /etc/apt/sources.list.d/nvidia-container-toolkit.list",
        "apt-get update && apt-get install -y nvidia-container-toolkit",
        "nvidia-ctk runtime configure --runtime=docker && systemctl restart docker",
      );
    }
    add("");
  }

  if (o.monitoring) {
    if (o.stack === "CUDA") {
      add(
        'log "GPU-Metriken: DCGM-Exporter (Port 9400)"',
        o.docker
          ? "docker run -d --restart unless-stopped --gpus all -p 9400:9400 --name dcgm-exporter nvcr.io/nvidia/k8s/dcgm-exporter:latest"
          : 'echo "Hinweis: DCGM-Exporter läuft als Container – Docker-Option aktivieren."',
      );
    } else {
      add(
        'log "GPU-Metriken: amd-smi verfügbar machen"',
        "apt-get install -y amd-smi-lib || true",
      );
    }
    add("apt-get install -y prometheus-node-exporter && systemctl enable --now prometheus-node-exporter", "");
  }

  add(
    'log "Prüfung"',
    o.stack === "CUDA" ? "nvidia-smi || echo 'Neustart erforderlich, danach nvidia-smi ausführen.'" : "rocminfo | grep -E 'Marketing Name' || echo 'Neustart erforderlich, danach rocminfo ausführen.'",
    'log "Fertig. Bitte neu starten: sudo reboot"',
    "",
  );
  return out.join("\n");
}
