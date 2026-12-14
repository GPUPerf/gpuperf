"use client";
import { useEffect, useMemo, useState, type DragEvent } from "react";
import {
  POWER_FEEDS, RACK_HEIGHT_U, RACK_TEMPLATES, canPlace, firstFreeSlot, summarizeRack, templateFromBuild,
  type RackItem, type RackTemplate,
} from "@/lib/rack";
import { num } from "@/lib/format";

const U_PX = 18;
const STORAGE_KEY = "gpuperf.rack";
const KIND_COLOR: Record<RackTemplate["kind"], string> = { server: "#2b5d3a", switch: "#1f4a6e", patch: "#4a4a5a", pdu: "#6b4b1f" };

type Drag = { source: "palette"; templateId: string } | { source: "rack"; uid: string };

export default function RackTetris() {
  const [items, setItems] = useState<RackItem[]>([]);
  const [feedId, setFeedId] = useState("2x16a");
  const [myBuild, setMyBuild] = useState<RackTemplate | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [hoverU, setHoverU] = useState<number | null>(null);

  useEffect(() => {
    try {
      const b = JSON.parse(localStorage.getItem("gpuperf.build") ?? "null");
      const t = b?.chassisId ? templateFromBuild(b) : null;
      if (t) setMyBuild({ ...t, id: `mine-${t.id}`, label: `Mein Build · ${t.label}` });
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (saved?.items) { setItems(saved.items); setFeedId(saved.feedId ?? "2x16a"); }
    } catch { /* ignorieren */ }
  }, []);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, feedId })); }, [items, feedId]);

  const templates = useMemo(() => (myBuild ? [myBuild, ...RACK_TEMPLATES] : RACK_TEMPLATES), [myBuild]);
  const feed = POWER_FEEDS.find((f) => f.id === feedId)!;
  const s = summarizeRack(items, feed);

  const newItem = (t: RackTemplate, startU: number): RackItem => ({ ...t, uid: `${t.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, startU });

  function addAuto(t: RackTemplate) {
    const u = firstFreeSlot(items, t.heightU);
    if (u === null) return setHint(`Kein Platz mehr für ${t.heightU} HE.`);
    setHint(null);
    setItems((xs) => [...xs, newItem(t, u)]);
  }

  // Maus-Y relativ zum Rack -> HE unter dem Cursor (oberste HE = 42)
  const uAt = (e: DragEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.max(1, Math.min(RACK_HEIGHT_U, RACK_HEIGHT_U - Math.floor((e.clientY - rect.top) / U_PX)));
  };

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setHoverU(null);
    const d = JSON.parse(e.dataTransfer.getData("application/json") || "null") as Drag | null;
    if (!d) return;
    const topU = uAt(e);
    if (d.source === "palette") {
      const t = templates.find((x) => x.id === d.templateId);
      if (!t) return;
      const startU = topU - t.heightU + 1;
      if (!canPlace(items, t.heightU, startU)) return setHint("Da ist kein Platz – das Teil passt nicht in die Lücke.");
      setHint(null);
      setItems((xs) => [...xs, newItem(t, startU)]);
    } else {
      const it = items.find((x) => x.uid === d.uid);
      if (!it) return;
      const startU = topU - it.heightU + 1;
      if (!canPlace(items, it.heightU, startU, it.uid)) return setHint("Verschieben nicht möglich – Platz belegt.");
      setHint(null);
      setItems((xs) => xs.map((x) => (x.uid === it.uid ? { ...x, startU } : x)));
    }
  }

  const drag = (d: Drag) => (e: DragEvent) => { e.dataTransfer.setData("application/json", JSON.stringify(d)); e.dataTransfer.effectAllowed = "move"; };

  return (
    <div className="two">
      <div>
        <div className="card">
          <h3>Teile</h3>
          <p className="muted" style={{ fontSize: ".85rem" }}>Ziehen oder auf + klicken (füllt von unten).</p>
          {templates.map((t) => (
            <div key={t.id} draggable onDragStart={drag({ source: "palette", templateId: t.id })}
              style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px", marginBottom: 6, borderRadius: 6, background: KIND_COLOR[t.kind], cursor: "grab" }}>
              <span style={{ flex: 1 }}>{t.label}<br /><span className="muted" style={{ fontSize: ".78rem" }}>{t.heightU} HE · {num(t.peakPowerW)} W · {num(t.weightKg, 1)} kg</span></span>
              <button className="btn secondary" style={{ padding: "2px 10px" }} aria-label={`${t.label} einbauen`} onClick={() => addAuto(t)}>+</button>
            </div>
          ))}
        </div>
        <div className="card" style={{ marginTop: 16 }}>
          <label htmlFor="feed">Absicherung</label>
          <select id="feed" value={feedId} onChange={(e) => setFeedId(e.target.value)}>
            {POWER_FEEDS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
          <p style={{ marginTop: 12 }}><button className="btn secondary" onClick={() => setItems([])}>Rack leeren</button></p>
        </div>
      </div>

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ padding: 10, background: "#1a1f27", border: "3px solid #3a4452", borderRadius: 6 }}>
          <div onDragOver={(e) => { e.preventDefault(); setHoverU(uAt(e)); }} onDragLeave={() => setHoverU(null)} onDrop={onDrop}
            aria-label="42-HE-Rack" role="region"
            style={{ position: "relative", width: 300, height: RACK_HEIGHT_U * U_PX, background: "repeating-linear-gradient(#0c1016 0 17px, #1b222c 17px 18px)" }}>
            {Array.from({ length: RACK_HEIGHT_U }, (_, i) => RACK_HEIGHT_U - i).map((u) => (
              <span key={u} className="mono" style={{ position: "absolute", left: -30, top: (RACK_HEIGHT_U - u) * U_PX + 2, fontSize: 10, color: hoverU === u ? "var(--accent)" : "#4a5563" }}>{u}</span>
            ))}
            {items.map((it) => (
              <div key={it.uid} draggable onDragStart={drag({ source: "rack", uid: it.uid })} title={`${it.label} – Doppelklick entfernt`}
                onDoubleClick={() => setItems((xs) => xs.filter((x) => x.uid !== it.uid))}
                style={{
                  position: "absolute", left: 0, right: 0, top: (RACK_HEIGHT_U - (it.startU + it.heightU - 1)) * U_PX, height: it.heightU * U_PX - 1,
                  background: KIND_COLOR[it.kind], border: "1px solid #ffffff22", borderRadius: 2, fontSize: 11, padding: "1px 6px",
                  display: "flex", alignItems: "center", gap: 6, cursor: "grab", overflow: "hidden",
                }}>
                <span style={{ width: 6, height: 6, borderRadius: 3, background: it.kind === "server" ? "var(--accent)" : "var(--accent2)", boxShadow: "0 0 4px currentColor", flex: "none" }} />
                <span style={{ flex: 1, whiteSpace: "nowrap" }}>{it.label}</span>
                <button aria-label={`${it.label} entfernen`} onClick={() => setItems((xs) => xs.filter((x) => x.uid !== it.uid))}
                  style={{ background: "none", border: 0, color: "#fff9", cursor: "pointer", fontSize: 12 }}>×</button>
              </div>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, minWidth: 240 }}>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
            <div className="card"><div className="muted">Belegt</div><div className="stat">{s.usedU} / {RACK_HEIGHT_U} HE</div></div>
            <div className="card"><div className="muted">Spitzenlast</div><div className="stat" style={{ color: s.powerPct > 100 ? "var(--danger)" : s.powerPct > 80 ? "var(--warn)" : undefined }}>{num(s.peakPowerW)} W</div><div className="muted">{s.powerPct} % der Absicherung</div></div>
            <div className="card"><div className="muted">Abwärme</div><div className="stat">{num(s.heatBtuH)} BTU/h</div><div className="muted">{num(s.peakPowerW / 1000, 1)} kW Kühlleistung</div></div>
            <div className="card"><div className="muted">Gewicht</div><div className="stat">{num(s.weightKg, 1)} kg</div></div>
          </div>
          <div style={{ marginTop: 12 }}>
            {hint && <p className="warn">⚠ {hint}</p>}
            {s.errors.map((e) => <p key={e} className="err">✕ {e}</p>)}
            {s.warnings.map((w) => <p key={w} className="warn">⚠ {w}</p>)}
            {items.length > 0 && !s.errors.length && !s.warnings.length && <p style={{ color: "var(--accent)" }}>✓ Rack ist sauber bestückt.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
