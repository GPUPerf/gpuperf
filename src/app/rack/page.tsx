import type { Metadata } from "next";
import RackTetris from "./RackTetris";

export const metadata: Metadata = { title: "Rack-Tetris" };

export default function Page() {
  return (
    <>
      <h1>Rack-Tetris</h1>
      <p className="lead">
        Server, Switches und Patchpanels per Drag &amp; Drop in ein 42-HE-Rack ziehen. Strom, Abwärme und Gewicht werden live
        gegen Absicherung und Traglast geprüft. Der zuletzt im Konfigurator gebaute Server steht oben in der Liste.
      </p>
      <RackTetris />
    </>
  );
}
