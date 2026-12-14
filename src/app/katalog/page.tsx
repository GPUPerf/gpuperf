import type { Metadata } from "next";
import { CHASSIS } from "@/data/catalog";
import { eur } from "@/lib/format";
import GpuTable from "./GpuTable";

export const metadata: Metadata = { title: "Katalog" };

export default function Katalog() {
  return (
    <>
      <h1>Hardware-Katalog</h1>
      <p className="lead">Technische Daten gerundet nach Herstellerangaben. Preise sind Beispiel-Richtpreise (netto).</p>
      <h2>GPUs</h2>
      <GpuTable />
      <h2>Server-Plattformen</h2>
      <div className="grid">
        {CHASSIS.map((c) => (
          <div className="card" key={c.id}>
            <span className="tag">{c.formFactor}</span>
            <h3>{c.name}</h3>
            <p className="muted">{c.cpu} · {c.ramGb} GB RAM<br />bis {c.maxGpus} GPUs · {c.psuW} W Netzteil
              {c.supportsPassive ? " · Durchzugslüftung" : ""}</p>
            <p className="stat">{eur(c.priceEur)}</p>
          </div>
        ))}
      </div>
    </>
  );
}
