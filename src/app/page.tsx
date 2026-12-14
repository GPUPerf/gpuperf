import Link from "next/link";
import { CHASSIS, GPUS } from "@/data/catalog";

export default function Home() {
  return (
    <>
      <p className="tag">Hardware · Server · Linux · E-Commerce</p>
      <h1>GPU-Server, die zur Workload passen.</h1>
      <p className="lead">
        GPUPERF vergleicht {GPUS.length} GPUs von NVIDIA und AMD, prüft Konfigurationen in {CHASSIS.length} Server-Plattformen
        auf Slots, Kühlung und Netzteil, rechnet Strom- und Anschaffungskosten durch und liefert das passende Linux-Setup gleich mit.
      </p>
      <p style={{ display: "flex", gap: 12, marginTop: 24 }}>
        <Link className="btn" href="/konfigurator">Server konfigurieren</Link>
        <Link className="btn secondary" href="/katalog">Zum Katalog</Link>
      </p>

      <h2>Was die Plattform kann</h2>
      <div className="grid">
        <div className="card"><h3>Katalog</h3><p className="muted">VRAM, FP16-Leistung, TDP und Preis je TFLOP im direkten Vergleich, sortierbar.</p></div>
        <div className="card"><h3>Konfigurator</h3><p className="muted">Plausibilitätsprüfung (Slotbreite, Kühlung, Netzteil-Reserve) und LLM-Kapazität in Echtzeit.</p></div>
        <div className="card"><h3>Angebot</h3><p className="muted">Warenkorb mit Netto/MwSt./Brutto, Export als JSON über die REST-API.</p></div>
        <div className="card"><h3>Linux-Setup</h3><p className="muted">Bash-Skript für Ubuntu LTS: CUDA oder ROCm, Docker, Container-Toolkit, Monitoring.</p></div>
      </div>

      <h2>API</h2>
      <pre className="script">{`GET  /api/catalog
POST /api/quote          {"chassisId":"rack-2u","gpuId":"l40s","gpuCount":4}
GET  /api/setup-script?distro=ubuntu-24.04&stack=CUDA&docker=1&monitoring=1`}</pre>
    </>
  );
}
