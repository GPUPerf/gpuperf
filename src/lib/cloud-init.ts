// Erzeugt cloud-init user-data (#cloud-config) für Ubuntu Server mit GPU-Stack.
// Einsetzbar mit MAAS, LXD, Multipass, OpenStack oder als NoCloud-Seed (cidata-ISO).

import { BASE_PACKAGES, HOSTNAME_RE, installSteps, validateSetup, verifyCommand, type SetupOptions } from "./setup-script";

export interface CloudInitOptions extends SetupOptions {
  username?: string;
  sshKey?: string;
}

const USER_RE = /^[a-z_][a-z0-9_-]{0,31}$/;
const SSH_KEY_RE = /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(256|384|521)|sk-ssh-ed25519@openssh\.com) [A-Za-z0-9+/]+={0,3}( [A-Za-z0-9@._+-]{1,64})?$/;

export function validateCloudInit(o: CloudInitOptions): string[] {
  const errors = validateSetup(o);
  if (o.username && !USER_RE.test(o.username)) errors.push("Ungültiger Benutzername.");
  if (o.sshKey && !SSH_KEY_RE.test(o.sshKey.trim())) errors.push("SSH-Key im OpenSSH-Format erwartet (z. B. ssh-ed25519 AAAA… name).");
  return errors;
}

/** YAML-Single-Quote: sicher für beliebige Shell-Strings. */
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;

export function generateCloudInit(o: CloudInitOptions): string {
  const errors = validateCloudInit(o);
  if (errors.length) throw new Error(errors.join(" "));
  const user = o.username || "gpuadmin";
  const hostname = o.hostname && HOSTNAME_RE.test(o.hostname) ? o.hostname : "gpu-node-01";
  const L: string[] = [];
  const add = (...l: string[]) => L.push(...l);

  add(
    "#cloud-config",
    `# GPUPERF.com – Ubuntu ${o.distro.split("-")[1]} mit ${o.stack}${o.docker ? " + Docker" : ""}${o.monitoring ? " + Monitoring" : ""}`,
    `hostname: ${hostname}`,
    "package_update: true",
    "package_upgrade: true",
    "packages:",
    ...BASE_PACKAGES.map((p) => `  - ${p}`),
    "",
    "users:",
    "  - default",
    `  - name: ${user}`,
    "    shell: /bin/bash",
    "    groups: [sudo, render, video]",
    "    sudo: 'ALL=(ALL) NOPASSWD:ALL'",
  );
  if (o.sshKey) add("    ssh_authorized_keys:", `      - ${q(o.sshKey.trim())}`);
  else add("    lock_passwd: true  # ohne SSH-Key kein Login möglich: Key ergänzen");

  if (o.stack === "CUDA")
    add("", "write_files:", "  - path: /etc/profile.d/cuda.sh", "    permissions: '0644'", "    content: |", "      export PATH=/usr/local/cuda/bin:$PATH");

  add("", "runcmd:", `  - ${q("apt-get install -y linux-headers-$(uname -r)")}`);
  for (const s of installSteps(o)) {
    add(`  # ${s.label}`);
    for (const c of s.cmds) add(`  - ${q(c)}`);
  }
  if (o.docker) add(`  - ${q(`usermod -aG docker ${user}`)}`);
  add(
    `  - ${q(`echo "gpuperf: ${o.stack}-Setup abgeschlossen" > /var/log/gpuperf-setup.log`)}`,
    "",
    "final_message: 'GPUPERF-Knoten bereit nach $UPTIME s – nach dem Reboot prüfen mit: " + verifyCommand(o.stack).split(" ")[0] + "'",
    "power_state:",
    "  mode: reboot",
    "  message: 'Reboot für GPU-Treiber'",
    "  condition: true",
    "",
  );
  return L.join("\n");
}
