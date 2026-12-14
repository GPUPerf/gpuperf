import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GPUPERF – GPU-Server konfigurieren", template: "%s · GPUPERF" },
  description: "GPU-Hardware vergleichen, Server konfigurieren und Linux-Setup für CUDA und ROCm erzeugen.",
  metadataBase: new URL("https://gpuperf.com"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body>
        <header className="top">
          <nav>
            <Link href="/" className="brand">GPU<span>PERF</span></Link>
            <Link href="/katalog">Katalog</Link>
            <Link href="/konfigurator">Konfigurator</Link>
            <Link href="/rack">Rack-Tetris</Link>
            <Link href="/linux">Linux-Setup</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer>GPUPERF.com · Portfolio-Projekt · Preise sind Beispielwerte, kein verbindliches Angebot.</footer>
      </body>
    </html>
  );
}
