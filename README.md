![GPUPERF.com – Serverraum in Pixel-Art](docs/gpuperf-banner.png)

# GPUPERF.com

**GPU-Server konfigurieren, vergleichen und unter Linux in Betrieb nehmen.**

GPUPERF ist eine Web-Plattform an der Schnittstelle von GPU-Hardware, Server-Betrieb und E-Commerce.
Das Projekt ist ein Portfolio-Projekt und füllt die Domain gpuperf.com.

## Funktionen

| Bereich | Was es zeigt |
| --- | --- |
| **Katalog** (`/katalog`) | GPUs von NVIDIA und AMD mit VRAM, FP16-Leistung, TDP, TFLOPS/W und €/TFLOP, sortier- und filterbar |
| **Konfigurator** (`/konfigurator`) | Prüft Slotbreite, Kühlkonzept (passiv vs. Axiallüfter) und Netzteil-Reserve, berechnet LLM-Kapazität, Stromkosten und Preis live |
| **Angebot / Warenkorb** | Server-seitige Angebotserstellung mit Netto, 19 % MwSt. und Brutto, Export als JSON, Auswahl bleibt im Browser gespeichert |
| **Rack-Tetris** (`/rack`) | 42-HE-Rack per Drag & Drop bestücken: Spitzenlast gegen Absicherung (16 A bis CEE 32 A), Abwärme in BTU/h, Gewicht, Kippgefahr-Warnung bei schweren Geräten oben, Hinweis auf fehlenden Switch |
| **Linux-Setup** (`/linux`) | Zwei Formate: **cloud-init `user-data`** für Ubuntu Server (MAAS, Multipass, LXD, NoCloud) oder idempotentes Bash-Skript. Ubuntu 22.04/24.04, CUDA oder ROCm, Docker, NVIDIA Container Toolkit, Prometheus/DCGM-Monitoring |
| **REST-API** | `GET /api/catalog`, `POST /api/quote`, `GET /api/setup-script`, `GET /api/cloud-init` |
| **Betrieb** | Multi-Stage-Dockerfile (Non-root, Healthcheck), systemd-Unit und nginx-Reverse-Proxy unter `deploy/` |

## Tech-Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Vitest · cloud-init · Docker · nginx · systemd

## Schnellstart

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Unit-Tests für Konfigurator, Angebot und Setup-Skript
npm run build
```

### Mit Docker

```bash
docker build -t gpuperf .
docker run -p 3000:3000 gpuperf
```

### API-Beispiele

```bash
curl -s localhost:3000/api/catalog | jq '.gpus[].name'
curl -s -X POST localhost:3000/api/quote \
  -H 'content-type: application/json' \
  -d '{"chassisId":"rack-2u","gpuId":"l40s","gpuCount":4}'
curl -o gpuperf-setup.sh "localhost:3000/api/setup-script?distro=ubuntu-24.04&stack=CUDA&docker=1&monitoring=1"

# cloud-init: konfigurierten GPU-Knoten lokal als VM hochfahren
curl -o user-data "localhost:3000/api/cloud-init?stack=CUDA&docker=1&hostname=gpu-node-01"
multipass launch 24.04 --name gpu-node-01 --cloud-init user-data
```

## Projektstruktur

```
src/data/catalog.ts        Hardware-Stammdaten (GPUs, Server-Plattformen)
src/lib/configurator.ts    Regeln: Slots, Kühlung, Netzteil, Kosten, Angebot
src/lib/setup-script.ts    Installationsschritte + Bash-Generator (mit Eingabevalidierung)
src/lib/cloud-init.ts      cloud-init user-data aus denselben Schritten
src/lib/rack.ts            Rack-Belegung, Strom-/Wärme-/Gewichtsbilanz
scripts/pixel-banner.mjs   Erzeugt das Pixel-Art-Banner (ohne Abhängigkeiten, eigener PNG-Encoder)
src/app/                   Seiten und API-Routen (Next.js App Router)
tests/                     Vitest-Tests
deploy/                    systemd- und nginx-Konfiguration
```

## Designentscheidungen

- **Geschäftslogik getrennt von der UI:** Regeln liegen in `src/lib` und werden in Client und API gleich genutzt und getestet.
- **Sicherheit im Skript-Generator:** Hostnamen werden per Regex validiert, damit keine Shell-Befehle eingeschleust werden können. Skripte nutzen `set -euo pipefail` und nur offizielle Paketquellen.
- **Eine Quelle für Bash und cloud-init:** Beide Generatoren nutzen dieselben Installationsschritte, Shell-Strings werden für YAML sicher gequotet. SSH-Keys und Benutzernamen werden validiert, damit keine YAML-Schlüssel eingeschleust werden.
- **Pixel-Art aus Code:** Das Banner wird per `npm run banner` reproduzierbar erzeugt, eigenes Motiv im Stil klassischer Point-and-Click-Adventures.
- **Realistische Betriebsannahmen:** Dauerlast max. 80 % der Netzteilleistung, LLM-Abschätzung mit FP16 (2 Byte/Parameter) plus 20 % Overhead.

## Hinweis

Technische Daten sind gerundete Herstellerangaben. Alle Preise sind Beispielwerte und kein verbindliches Angebot.
Es findet kein echter Verkauf und keine Zahlung statt.

## Roadmap

- PDF-Export des Angebots
- Benchmark-Daten (Tokens/s je Modell) aus eigenen Messungen
- Bestandsverwaltung und Lieferzeiten
- Mehrsprachigkeit (DE/EN)
