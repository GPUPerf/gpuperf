"use client";
import { useEffect, useMemo, useState } from "react";
import { CHASSIS, GPUS } from "@/data/catalog";
import { evaluateBuild, type Quote } from "@/lib/configurator";
import { eur, num } from "@/lib/format";

const STORAGE_KEY = "gpuperf.build";

export default function Configurator() {
  const [chassisId, setChassisId] = useState("rack-2u");
  const [gpuId, setGpuId] = useState("l40s");
  const [gpuCount, setGpuCount] = useState(4);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.chassisId) { setChassisId(saved.chassisId); setGpuId(saved.gpuId); setGpuCount(saved.gpuCount); }
    } catch { /* ignorieren */ }
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ chassisId, gpuId, gpuCount }));
    setQuote(null);
  }, [chassisId, gpuId, gpuCount]);

  const r = useMemo(() => evaluateBuild({ chassisId, gpuId, gpuCount }), [chassisId, gpuId, gpuCount]);
  const chassis = CHASSIS.find((c) => c.id === chassisId)!;

  async function requestQuote() {
    setApiError(null);
    const res = await fetch("/api/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chassisId, gpuId, gpuCount }) });
    const data = await res.json();
    if (!res.ok) { setApiError(data.error ?? "Fehler"); return; }
    setQuote(data);
  }

  function downloadQuote() {
    if (!quote) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(quote, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${quote.id}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="two">
      <div className="card">
        <label htmlFor="chassis">Plattform</label>
        <select id="chassis" value={chassisId} onChange={(e) => setChassisId(e.target.value)}>
          {CHASSIS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label htmlFor="gpu">GPU</label>
        <select id="gpu" value={gpuId} onChange={(e) => setGpuId(e.target.value)}>
          {GPUS.map((g) => <option key={g.id} value={g.id}>{g.vendor} {g.name} ({g.vramGb} GB)</option>)}
        </select>
        <label htmlFor="count">Anzahl GPUs (max. {chassis.maxGpus})</label>
        <input id="count" type="number" min={1} max={8} value={gpuCount}
          onChange={(e) => setGpuCount(Math.max(1, Math.min(8, Number(e.target.value) || 1)))} />
        {r.errors.map((e) => <p key={e} className="err">✕ {e}</p>)}
        {r.warnings.map((w) => <p key={w} className="warn">⚠ {w}</p>)}
        {r.ok && <p style={{ color: "var(--accent)" }}>✓ Konfiguration ist baubar.</p>}
        <p style={{ marginTop: 16 }}>
          <button className="btn" disabled={!r.ok} onClick={requestQuote} style={{ opacity: r.ok ? 1 : .5 }}>In den Warenkorb / Angebot</button>
        </p>
        {apiError && <p className="err">{apiError}</p>}
      </div>

      <div>
        <div className="grid">
          <div className="card"><div className="muted">VRAM gesamt</div><div className="stat">{r.totalVramGb} GB</div></div>
          <div className="card"><div className="muted">FP16-Leistung</div><div className="stat">{num(r.totalFp16Tflops)} TFLOPS</div></div>
          <div className="card"><div className="muted">Spitzenlast</div><div className="stat">{num(r.peakPowerW)} W</div><div className="muted">Reserve {r.psuHeadroomPct} %</div></div>
          <div className="card"><div className="muted">LLM in FP16 (ca.)</div><div className="stat">≤ {r.maxLlmParamsB} Mrd. Param.</div></div>
          <div className="card"><div className="muted">Strom / Monat (60 % Last, 0,30 €/kWh)</div><div className="stat">{eur(r.energyCostPerMonthEur)}</div></div>
          <div className="card"><div className="muted">Preis netto</div><div className="stat">{eur(r.priceEur)}</div><div className="muted">{num(r.eurPerTflop, 1)} €/TFLOP</div></div>
        </div>

        {quote && (
          <div className="card" style={{ marginTop: 16 }}>
            <h3>Angebot {quote.id}</h3>
            <table>
              <thead><tr><th>Position</th><th className="num">Menge</th><th className="num">Einzel</th><th className="num">Summe</th></tr></thead>
              <tbody>
                {quote.lines.map((l) => (
                  <tr key={l.label}><td>{l.label}</td><td className="num">{l.qty}</td><td className="num">{eur(l.unitEur)}</td><td className="num">{eur(l.totalEur)}</td></tr>
                ))}
                <tr><td colSpan={3}>Netto</td><td className="num">{eur(quote.netEur)}</td></tr>
                <tr><td colSpan={3}>MwSt. 19 %</td><td className="num">{eur(quote.vatEur)}</td></tr>
                <tr><td colSpan={3}><b>Brutto</b></td><td className="num"><b>{eur(quote.grossEur)}</b></td></tr>
              </tbody>
            </table>
            <p className="muted">{quote.note}</p>
            <p><button className="btn secondary" onClick={downloadQuote}>Angebot als JSON herunterladen</button>{" "}
              <a className="btn secondary" href={`/api/cloud-init?stack=${r.gpu?.stack}&docker=1&monitoring=1&hostname=${r.chassis?.id}-01`}>cloud-init (user-data)</a>{" "}
              <a href={`/linux?stack=${r.gpu?.stack}`}>Linux-Setup anpassen →</a>{" "}
              <a href="/rack">Ins Rack einbauen →</a></p>
          </div>
        )}
      </div>
    </div>
  );
}
