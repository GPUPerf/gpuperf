import type { Metadata } from "next";
import { Suspense } from "react";
import SetupGenerator from "./SetupGenerator";

export const metadata: Metadata = { title: "Linux-Setup" };

export default function Page() {
  return (
    <>
      <h1>Linux-Setup für GPU-Server</h1>
      <p className="lead">
        Erzeugt ein idempotentes Bash-Skript für Ubuntu LTS: Treiber und CUDA bzw. ROCm aus den offiziellen Repositories,
        optional Docker mit GPU-Runtime und Prometheus-Monitoring. Vor dem Einsatz bitte lesen und testen.
      </p>
      <Suspense><SetupGenerator /></Suspense>
    </>
  );
}
