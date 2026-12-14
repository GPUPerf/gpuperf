import type { Metadata } from "next";
import Configurator from "./Configurator";

export const metadata: Metadata = { title: "Konfigurator" };

export default function Page() {
  return (
    <>
      <h1>Server-Konfigurator</h1>
      <p className="lead">Plattform und GPU wählen. GPUPERF prüft Slots, Kühlung und Netzteil-Reserve und berechnet Kosten live.</p>
      <Configurator />
    </>
  );
}
