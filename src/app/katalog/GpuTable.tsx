"use client";
import { useMemo, useState } from "react";
import { GPUS, type Gpu } from "@/data/catalog";
import { eur, num } from "@/lib/format";

type Key = "name" | "vramGb" | "fp16Tflops" | "tdpW" | "priceEur" | "eurPerTflop" | "tflopsPerW";
const cols: { key: Key; label: string; num?: boolean }[] = [
  { key: "name", label: "Modell" },
  { key: "vramGb", label: "VRAM (GB)", num: true },
  { key: "fp16Tflops", label: "FP16 TFLOPS", num: true },
  { key: "tdpW", label: "TDP (W)", num: true },
  { key: "tflopsPerW", label: "TFLOPS/W", num: true },
  { key: "priceEur", label: "Preis", num: true },
  { key: "eurPerTflop", label: "€/TFLOP", num: true },
];
const derive = (g: Gpu) => ({ ...g, eurPerTflop: g.priceEur / g.fp16Tflops, tflopsPerW: g.fp16Tflops / g.tdpW });

export default function GpuTable() {
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: "fp16Tflops", asc: false });
  const [vendor, setVendor] = useState<"alle" | "NVIDIA" | "AMD">("alle");
  const rows = useMemo(() => {
    const r = GPUS.map(derive).filter((g) => vendor === "alle" || g.vendor === vendor);
    return r.sort((a, b) => {
      const x = a[sort.key], y = b[sort.key];
      const c = typeof x === "string" ? x.localeCompare(String(y)) : (x as number) - (y as number);
      return sort.asc ? c : -c;
    });
  }, [sort, vendor]);

  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <p>
        {(["alle", "NVIDIA", "AMD"] as const).map((v) => (
          <button key={v} className={v === vendor ? "btn" : "btn secondary"} style={{ marginRight: 8 }} onClick={() => setVendor(v)}>{v}</button>
        ))}
      </p>
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} className={c.num ? "num" : ""} style={{ cursor: "pointer" }}
                onClick={() => setSort((s) => ({ key: c.key, asc: s.key === c.key ? !s.asc : false }))}
                aria-sort={sort.key === c.key ? (sort.asc ? "ascending" : "descending") : "none"}>
                {c.label}{sort.key === c.key ? (sort.asc ? " ▲" : " ▼") : ""}
              </th>
            ))}
            <th>Stack</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.id}>
              <td>{g.vendor} {g.name}<br /><span className="muted" style={{ fontSize: ".8rem" }}>{g.segment} · {g.memoryType}{g.passiveCooling ? " · passiv" : ""}</span></td>
              <td className="num">{g.vramGb}</td>
              <td className="num">{num(g.fp16Tflops)}</td>
              <td className="num">{g.tdpW}</td>
              <td className="num">{num(g.tflopsPerW, 2)}</td>
              <td className="num">{eur(g.priceEur)}</td>
              <td className="num">{num(g.eurPerTflop, 1)}</td>
              <td><span className="tag">{g.stack}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
