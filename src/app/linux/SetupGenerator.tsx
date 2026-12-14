"use client";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { generateSetupScript, validateSetup, type Distro, type Stack } from "@/lib/setup-script";

export default function SetupGenerator() {
  const params = useSearchParams();
  const [distro, setDistro] = useState<Distro>("ubuntu-24.04");
  const [stack, setStack] = useState<Stack>(params.get("stack") === "ROCm" ? "ROCm" : "CUDA");
  const [docker, setDocker] = useState(true);
  const [monitoring, setMonitoring] = useState(true);
  const [hostname, setHostname] = useState("gpu-node-01");
  const opts = { distro, stack, docker, monitoring, hostname: hostname || undefined };
  const errors = validateSetup(opts);
  const script = useMemo(() => (errors.length ? "" : generateSetupScript(opts)), [distro, stack, docker, monitoring, hostname]); // eslint-disable-line react-hooks/exhaustive-deps
  const qs = new URLSearchParams({ distro, stack, docker: docker ? "1" : "0", monitoring: monitoring ? "1" : "0", ...(hostname ? { hostname } : {}) });

  return (
    <div className="two">
      <div className="card">
        <label htmlFor="distro">Distribution</label>
        <select id="distro" value={distro} onChange={(e) => setDistro(e.target.value as Distro)}>
          <option value="ubuntu-24.04">Ubuntu 24.04 LTS</option>
          <option value="ubuntu-22.04">Ubuntu 22.04 LTS</option>
        </select>
        <label htmlFor="stack">GPU-Stack</label>
        <select id="stack" value={stack} onChange={(e) => setStack(e.target.value as Stack)}>
          <option value="CUDA">NVIDIA CUDA</option>
          <option value="ROCm">AMD ROCm</option>
        </select>
        <label htmlFor="host">Hostname</label>
        <input id="host" type="text" value={hostname} onChange={(e) => setHostname(e.target.value.toLowerCase())} />
        <label><input type="checkbox" checked={docker} onChange={(e) => setDocker(e.target.checked)} /> Docker + GPU-Runtime</label>
        <label><input type="checkbox" checked={monitoring} onChange={(e) => setMonitoring(e.target.checked)} /> Monitoring (Prometheus)</label>
        {errors.map((e) => <p key={e} className="err">{e}</p>)}
        <p className="muted" style={{ marginTop: 16, fontSize: ".85rem" }}>Per API:</p>
        <pre className="script">{`curl -o gpuperf-setup.sh \\
  "https://gpuperf.com/api/setup-script?${qs}"
sudo bash gpuperf-setup.sh`}</pre>
      </div>
      <div>
        <p><button className="btn secondary" disabled={!script} onClick={() => navigator.clipboard.writeText(script)}>Skript kopieren</button></p>
        <pre className="script">{script}</pre>
      </div>
    </div>
  );
}
