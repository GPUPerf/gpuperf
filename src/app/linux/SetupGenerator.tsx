"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { generateSetupScript, type Distro, type Stack } from "@/lib/setup-script";
import { generateCloudInit, validateCloudInit } from "@/lib/cloud-init";

type Format = "bash" | "cloud-init";

export default function SetupGenerator() {
  const params = useSearchParams();
  const [format, setFormat] = useState<Format>("cloud-init");
  const [distro, setDistro] = useState<Distro>("ubuntu-24.04");
  const [stack, setStack] = useState<Stack>(params.get("stack") === "ROCm" ? "ROCm" : "CUDA");
  const [docker, setDocker] = useState(true);
  const [monitoring, setMonitoring] = useState(true);
  const [hostname, setHostname] = useState("gpu-node-01");
  const [username, setUsername] = useState("gpuadmin");
  const [sshKey, setSshKey] = useState("");
  const opts = { distro, stack, docker, monitoring, hostname: hostname || undefined, username: username || undefined, sshKey: sshKey.trim() || undefined };
  const errors = validateCloudInit(opts);
  const output = errors.length ? "" : format === "bash" ? generateSetupScript(opts) : generateCloudInit(opts);

  const qs = new URLSearchParams({ distro, stack, docker: docker ? "1" : "0", monitoring: monitoring ? "1" : "0", ...(hostname ? { hostname } : {}) });
  const usage =
    format === "bash"
      ? `curl -o gpuperf-setup.sh \\\n  "https://gpuperf.com/api/setup-script?${qs}"\nsudo bash gpuperf-setup.sh`
      : `# Lokal testen mit Multipass:\nmultipass launch ${distro.split("-")[1]} --name ${hostname || "gpu-node"} \\\n  --cloud-init user-data\n\n# Bare Metal: als User-Data in MAAS hinterlegen\n# oder als NoCloud-Seed (cidata-ISO) booten.`;

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain" }));
    Object.assign(document.createElement("a"), { href: url, download: format === "bash" ? "gpuperf-setup.sh" : "user-data" }).click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="two">
      <div className="card">
        <div role="tablist" style={{ display: "flex", gap: 8 }}>
          {(["cloud-init", "bash"] as const).map((f) => (
            <button key={f} role="tab" aria-selected={format === f} className={format === f ? "btn" : "btn secondary"} onClick={() => setFormat(f)}>
              {f === "bash" ? "Bash-Skript" : "cloud-init"}
            </button>
          ))}
        </div>
        <label htmlFor="distro">Distribution</label>
        <select id="distro" value={distro} onChange={(e) => setDistro(e.target.value as Distro)}>
          <option value="ubuntu-24.04">Ubuntu 24.04 LTS (Noble)</option>
          <option value="ubuntu-22.04">Ubuntu 22.04 LTS (Jammy)</option>
        </select>
        <label htmlFor="stack">GPU-Stack</label>
        <select id="stack" value={stack} onChange={(e) => setStack(e.target.value as Stack)}>
          <option value="CUDA">NVIDIA CUDA</option>
          <option value="ROCm">AMD ROCm</option>
        </select>
        <label htmlFor="host">Hostname</label>
        <input id="host" type="text" value={hostname} onChange={(e) => setHostname(e.target.value.toLowerCase())} />
        {format === "cloud-init" && (
          <>
            <label htmlFor="user">Admin-Benutzer</label>
            <input id="user" type="text" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} />
            <label htmlFor="key">SSH Public Key (optional)</label>
            <input id="key" type="text" placeholder="ssh-ed25519 AAAA… name@host" value={sshKey} onChange={(e) => setSshKey(e.target.value)} />
          </>
        )}
        <label><input type="checkbox" checked={docker} onChange={(e) => setDocker(e.target.checked)} /> Docker + GPU-Runtime</label>
        <label><input type="checkbox" checked={monitoring} onChange={(e) => setMonitoring(e.target.checked)} /> Monitoring (Prometheus)</label>
        {errors.map((e) => <p key={e} className="err">{e}</p>)}
        <p className="muted" style={{ marginTop: 16, fontSize: ".85rem" }}>Verwendung:</p>
        <pre className="script">{usage}</pre>
      </div>
      <div>
        <p style={{ display: "flex", gap: 8 }}>
          <button className="btn" disabled={!output} onClick={download}>Herunterladen</button>
          <button className="btn secondary" disabled={!output} onClick={() => navigator.clipboard.writeText(output)}>Kopieren</button>
        </p>
        <pre className="script">{output}</pre>
      </div>
    </div>
  );
}
