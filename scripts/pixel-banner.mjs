#!/usr/bin/env node
// Erzeugt docs/gpuperf-banner.png: Pixel-Art-Szene im Stil der 80er-Point-and-Click-Adventures.
// Eigenes Motiv: Serverraum mit bestücktem Rack (vorne), verkabeltem Rack (hinten offen),
// aufgeschraubtem GPU-Server auf der Werkbank und Verb-/Inventarleiste.
// Keine Abhängigkeiten: eigener PNG-Encoder über node:zlib.
// Aufruf: node scripts/pixel-banner.mjs [scale]

import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 320, H = 160;
const SCALE = Number(process.argv[2] ?? 4);
const buf = new Uint8Array(W * H * 3);

// ---------- Palette ----------
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = Object.fromEntries(Object.entries({
  black: "#05060a", wallDark: "#141127", wall: "#1d1936", wallLite: "#272148", panel: "#2f2856",
  floor: "#2a3142", floorLite: "#39435a", floorLine: "#1a1f2b", cold: "#2c4a6e",
  rack: "#262a34", rackLite: "#3d4352", rackEdge: "#535a6c", slot: "#0d0f14",
  steel: "#7d8597", steelLite: "#aab2c3", steelDark: "#4d5363",
  green: "#76e36b", greenDark: "#2f6b33", greenGlow: "#1d3d22", blue: "#4cc2ff", blueDark: "#1f4a6e",
  amber: "#ffc857", red: "#ff5a5a", orange: "#ff8c3a", purple: "#a37cff", pink: "#ff7ac8", yellow: "#ffe45c",
  pcb: "#1f6b3a", gold: "#d9a640", shroud: "#22252d", fan: "#3a3f4b",
  wood: "#6b4a2b", woodLite: "#8a6239", woodDark: "#3e2a18",
  beige: "#b9ae94", beigeDark: "#7d745f", crt: "#0b1a10", crtText: "#7dff8a",
  cardboard: "#a77b46", cardboardDark: "#7a5730", tape: "#d9c48a",
  ui: "#0a0814", uiLine: "#3a2f66", verb: "#4cc2ff", verbHot: "#76e36b", status: "#e6e0ff", invBox: "#18132b",
  lamp: "#fff3c4", light: "#3a3360",
}).map(([k, v]) => [k, hex(v)]));

// ---------- Primitive ----------
function px(x, y, c) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); }
function dither(x, y, w, h, a, b) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, (x + i + y + j) % 2 ? a : b); }
function frame(x, y, w, h, c) { rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c); }
function line(x0, y0, x1, y1, c) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
  for (;;) { px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
// Hängendes Kabel als quadratische Bézierkurve
function cable(x0, y0, x1, y1, sag, c, thick = 1) {
  const cx = (x0 + x1) / 2, cy = Math.max(y0, y1) + sag;
  let px0 = x0, py0 = y0;
  for (let t = 0.04; t <= 1.0001; t += 0.04) {
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    line(Math.round(px0), Math.round(py0), Math.round(x), Math.round(y), c);
    if (thick > 1) line(Math.round(px0), Math.round(py0) + 1, Math.round(x), Math.round(y) + 1, c);
    px0 = x; py0 = y;
  }
}
function circle(cx, cy, r, c, fill = false) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y;
    if (fill ? d <= r * r + r : d <= r * r + r && d >= (r - 1) * (r - 1) + (r - 1)) px(cx + x, cy + y, c);
  }
}

// ---------- 5×7-Pixelfont ----------
const G = {
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"], B: ["#### ", "#   #", "#   #", "#### ", "#   #", "#   #", "#### "],
  C: [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "], D: ["#### ", "#   #", "#   #", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"], F: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#    "],
  G: [" ### ", "#   #", "#    ", "# ###", "#   #", "#   #", " ####"], H: ["#   #", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  I: [" ### ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "], K: ["#   #", "#  # ", "# #  ", "##   ", "# #  ", "#  # ", "#   #"],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"], M: ["#   #", "## ##", "# # #", "# # #", "#   #", "#   #", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #", "#   #", "#   #"], O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "], R: ["#### ", "#   #", "#   #", "#### ", "# #  ", "#  # ", "#   #"],
  S: [" ####", "#    ", "#    ", " ### ", "    #", "    #", "#### "], T: ["#####", "  #  ", "  #  ", "  #  ", "  #  ", "  #  ", "  #  "],
  U: ["#   #", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "], V: ["#   #", "#   #", "#   #", "#   #", "#   #", " # # ", "  #  "],
  W: ["#   #", "#   #", "#   #", "# # #", "# # #", "# # #", " # # "], X: ["#   #", "#   #", " # # ", "  #  ", " # # ", "#   #", "#   #"],
  Y: ["#   #", "#   #", " # # ", "  #  ", "  #  ", "  #  ", "  #  "], Z: ["#####", "    #", "   # ", "  #  ", " #   ", "#    ", "#####"],
  0: [" ### ", "#   #", "#  ##", "# # #", "##  #", "#   #", " ### "], 1: ["  #  ", " ##  ", "  #  ", "  #  ", "  #  ", "  #  ", " ### "],
  2: [" ### ", "#   #", "    #", "   # ", "  #  ", " #   ", "#####"], 4: ["   # ", "  ## ", " # # ", "#  # ", "#####", "   # ", "   # "],
  ".": ["     ", "     ", "     ", "     ", "     ", " ##  ", " ##  "], "-": ["     ", "     ", "     ", " ### ", "     ", "     ", "     "],
  ">": ["#    ", " #   ", "  #  ", "   # ", "  #  ", " #   ", "#    "], _: ["     ", "     ", "     ", "     ", "     ", "     ", "#####"],
  "+": ["     ", "  #  ", "  #  ", "#####", "  #  ", "  #  ", "     "], " ": ["     ", "     ", "     ", "     ", "     ", "     ", "     "],
};
function text(s, x, y, c, scale = 1, shadow) {
  for (const ch of s.toUpperCase()) {
    const g = G[ch] ?? G[" "];
    g.forEach((row, j) => [...row].forEach((p, i) => {
      if (p !== "#") return;
      if (shadow) rect(x + i * scale + scale, y + j * scale + scale, scale, scale, shadow);
      rect(x + i * scale, y + j * scale, scale, scale, c);
    }));
    x += 6 * scale;
  }
}
const textWidth = (s, scale = 1) => s.length * 6 * scale - scale;

// ---------- Szene ----------
const SCENE_H = 120;

// Wand mit Paneelen und Lichtverlauf
rect(0, 0, W, 86, C.wall);
dither(0, 0, W, 6, C.wallDark, C.wall);
for (let x = 0; x < W; x += 32) { rect(x, 14, 1, 72, C.wallDark); rect(x + 1, 14, 1, 72, C.wallLite); }
rect(0, 80, W, 6, C.panel); rect(0, 80, W, 1, C.wallLite);

// Lichtkegel der Deckenlampe (geditherter Kegel auf Wand und Boden)
for (let y = 8; y < 118; y++) {
  const half = 6 + (y - 8) * 0.55;
  for (let x = Math.round(160 - half); x <= 160 + half; x++) if ((x + y) % 3 === 0 && y < 86) px(x, y, C.light);
}

// Doppelboden mit Fliesen, perforierte Kaltgang-Fliesen vor den Racks
rect(0, 86, W, SCENE_H - 86, C.floor);
for (let y = 86; y < SCENE_H; y += 8) rect(0, y, W, 1, C.floorLine);
for (let y = 86, row = 0; y < SCENE_H; y += 8, row++) {
  const shift = row * 4;
  for (let x = -shift; x < W; x += 24) rect(x, y, 1, 8, C.floorLine);
}
for (const [x0, x1] of [[12, 86], [234, 308]]) for (let y = 102; y < 118; y += 2) for (let x = x0; x < x1; x += 3) px(x, y, C.cold);
dither(130, 92, 64, 26, C.floor, C.floorLite); // Lichtfleck

// Kabeltrasse unter der Decke
rect(0, 6, W, 2, C.steelDark); rect(0, 10, W, 1, C.steelDark);
for (let x = 2; x < W; x += 8) rect(x, 6, 1, 5, C.steelDark);
const trayCables = [C.blue, C.amber, C.purple, C.green, C.pink];
trayCables.forEach((c, i) => rect(0, 8 + (i % 2), W, 1, c));
rect(0, 7, W, 1, C.steel);

// Deckenlampe
rect(159, 0, 2, 12, C.steelDark); rect(152, 12, 16, 3, C.steel); rect(154, 15, 12, 1, C.lamp);

// ---------- Linkes Rack (Front, bestückt) ----------
const L = { x: 14, y: 14, w: 72, h: 88 };
rect(L.x, L.y, L.w, L.h, C.rack);
frame(L.x, L.y, L.w, L.h, C.rackEdge);
rect(L.x + 1, L.y + 1, L.w - 2, 1, C.rackLite);
rect(L.x + 3, L.y + 2, 2, L.h - 4, C.steelDark); rect(L.x + L.w - 5, L.y + 2, 2, L.h - 4, C.steelDark); // Montageschienen
for (let y = L.y + 3; y < L.y + L.h - 2; y += 2) { px(L.x + 4, y, C.slot); px(L.x + L.w - 4, y, C.slot); }
rect(L.x + 2, L.y + L.h, 4, 3, C.black); rect(L.x + L.w - 6, L.y + L.h, 4, 3, C.black); // Füße

const inX = L.x + 6, inW = L.w - 12;
let yCur = L.y + 3;
const unit = (hU, draw) => { draw(yCur, hU * 2); yCur += hU * 2; };
const ledRow = (x, y, n, colors) => { for (let i = 0; i < n; i++) px(x + i * 2, y, colors[i % colors.length]); };

// 2× 1U Switch mit Patchkabeln
for (let s = 0; s < 2; s++) unit(1, (y) => {
  rect(inX, y, inW, 2, C.blueDark); rect(inX, y, inW, 1, C.steelDark);
  for (let i = 0; i < 22; i++) px(inX + 6 + i * 2, y + 1, [C.slot, C.amber, C.slot, C.blue][i % 4]);
  px(inX + 2, y, C.green);
});
// Patchkabel-Bündel vom Switch zur Seite
[C.blue, C.amber, C.yellow, C.pink, C.blue, C.purple].forEach((c, i) => cable(inX + 8 + i * 6, L.y + 4 + (i % 2) * 2, inX + inW + 1, L.y + 10 + i, 3 + (i % 3), c));
// 1U Patchpanel
unit(1, (y) => { rect(inX, y, inW, 2, C.shroud); for (let i = 0; i < 24; i++) px(inX + 4 + i * 2, y + 1, i % 3 ? C.slot : C.blue); });
// Blindblende
unit(2, (y) => { rect(inX, y, inW, 4, C.rackLite); rect(inX, y + 3, inW, 1, C.rack); });
// 2U Inference-Nodes
for (let s = 0; s < 3; s++) unit(2, (y) => {
  rect(inX, y, inW, 4, C.steelDark); rect(inX, y, inW, 1, C.steel);
  dither(inX + 14, y + 1, inW - 22, 2, C.slot, C.steelDark);
  for (let d = 0; d < 4; d++) rect(inX + 2 + d * 3, y + 1, 2, 2, C.shroud);
  px(inX + inW - 4, y + 1, C.green); px(inX + inW - 2, y + 1, s === 1 ? C.amber : C.blue);
});
unit(1, (y) => rect(inX, y, inW, 2, C.rack)); // Luft
// 4U Training-Nodes mit großem Lüftergitter
for (let s = 0; s < 5; s++) unit(4, (y) => {
  rect(inX, y, inW, 8, C.steelDark); rect(inX, y, inW, 1, C.steelLite); rect(inX, y + 7, inW, 1, C.rack);
  for (let f = 0; f < 4; f++) { circle(inX + 8 + f * 11, y + 4, 3, C.slot, true); circle(inX + 8 + f * 11, y + 4, 3, C.fan); px(inX + 8 + f * 11, y + 4, C.steel); }
  ledRow(inX + inW - 6, y + 2, 3, [C.green, C.green, C.blue]);
  ledRow(inX + inW - 6, y + 5, 3, [C.green, s === 3 ? C.red : C.green, C.amber]);
});
// Rest: Blenden + USV unten
while (yCur < L.y + L.h - 10) unit(1, (y) => { rect(inX, y, inW, 2, C.rackLite); rect(inX, y + 1, inW, 1, C.rack); });
// USV mit Ladebalken
unit(4, (y) => { rect(inX, y, inW, 8, C.shroud); rect(inX, y, inW, 1, C.steelDark); rect(inX + 4, y + 2, 18, 4, C.crt); rect(inX + 5, y + 3, 12, 2, C.green); ledRow(inX + 30, y + 3, 6, [C.green]); });

// ---------- Rechtes Rack (Rückseite, offen, voll verkabelt) ----------
const R = { x: 234, y: 14, w: 72, h: 88 };
rect(R.x, R.y, R.w, R.h, C.rack);
frame(R.x, R.y, R.w, R.h, C.rackEdge);
rect(R.x + 2, R.y + R.h, 4, 3, C.black); rect(R.x + R.w - 6, R.y + R.h, 4, 3, C.black);
// geöffnete Tür (perspektivisch nach rechts)
for (let i = 0; i < 12; i++) rect(R.x + R.w + i, R.y + 2 + Math.floor(i / 2), 1, R.h - 4 - i, i % 4 === 0 ? C.rackEdge : C.rack);
for (let y = R.y + 8; y < R.y + R.h - 10; y += 3) for (let i = 2; i < 11; i += 3) px(R.x + R.w + i, y + Math.floor(i / 2), C.slot);
// Netzteile/Rückseiten der Server
const rx = R.x + 6, rw = R.w - 16;
const backs = [[2, C.blueDark], [2, C.blueDark], [4, C.steelDark], [4, C.steelDark], [4, C.steelDark], [8, C.steelDark], [8, C.steelDark], [8, C.steelDark], [8, C.steelDark], [8, C.steelDark], [8, C.shroud]];
let ry = R.y + 3;
const ports = [];
for (const [h, col] of backs) {
  rect(rx, ry, rw, h, col); rect(rx, ry, rw, 1, C.rackLite);
  if (h >= 4) {
    rect(rx + rw - 12, ry + 1, 5, h - 2, C.shroud); rect(rx + rw - 6, ry + 1, 5, h - 2, C.shroud); // 2 Netzteile
    px(rx + rw - 10, ry + 2, C.green); px(rx + rw - 4, ry + 2, C.green);
    for (let p = 0; p < 4; p++) { px(rx + 4 + p * 3, ry + 2, C.slot); ports.push([rx + 4 + p * 3, ry + 2]); }
  } else for (let p = 0; p < 16; p++) { px(rx + 2 + p * 3, ry + 1, C.slot); ports.push([rx + 2 + p * 3, ry + 1]); }
  ry += h + 1;
}
// Vertikale PDU rechts mit Steckern
rect(R.x + R.w - 9, R.y + 3, 4, R.h - 6, C.shroud);
for (let y = R.y + 6; y < R.y + R.h - 6; y += 4) px(R.x + R.w - 8, y, C.orange), px(R.x + R.w - 6, y, C.red);
// Kabelführung links
rect(R.x + 2, R.y + 3, 3, R.h - 6, C.slot);
// Datenkabel: von Ports in den linken Kabelkanal
const cableColors = [C.blue, C.amber, C.pink, C.yellow, C.purple, C.green, C.blue, C.orange];
ports.forEach(([x, y], i) => { if (i % 2 === 0) cable(x, y, R.x + 3, y + 6 + (i % 5), 2 + (i % 4), cableColors[i % cableColors.length]); });
// Stromkabel von Netzteilen zur PDU
ry = R.y + 3;
for (const [h] of backs) { if (h >= 4) { cable(rx + rw - 8, ry + h - 2, R.x + R.w - 8, ry + h + 2, 2, C.black); cable(rx + rw - 2, ry + h - 2, R.x + R.w - 6, ry + h + 4, 1, C.black); } ry += h + 1; }
// Kabelbündel nach oben zur Trasse
for (let i = 0; i < 4; i++) cable(R.x + 3 + (i % 2), R.y + 2, R.x + 3 + i * 3, 10, -2, cableColors[i]);
// Kabelbaum zwischen den Racks unter der Decke
cable(L.x + L.w - 8, L.y, R.x + 8, R.y, 8, C.blue, 2);
cable(L.x + L.w - 12, L.y, R.x + 12, R.y, 14, C.amber);
cable(L.x + 10, L.y, L.x + 20, 10, -3, C.purple);

// ---------- Neon-Schild ----------
const title = "GPUPERF.COM";
const tx = Math.round((W - textWidth(title, 2)) / 2);
rect(tx - 6, 20, textWidth(title, 2) + 12, 22, C.greenGlow);
frame(tx - 6, 20, textWidth(title, 2) + 12, 22, C.greenDark);
text(title, tx, 24, C.green, 2, C.greenDark);
const sub = "GPU + SERVER + LINUX";
text(sub, Math.round((W - textWidth(sub)) / 2), 46, C.steel);

// ---------- Werkbank mit aufgeschraubtem GPU-Server ----------
rect(100, 86, 126, 4, C.woodLite); rect(100, 89, 126, 2, C.wood); rect(100, 91, 126, 1, C.woodDark);
rect(104, 92, 3, 22, C.woodDark); rect(219, 92, 3, 22, C.woodDark); rect(104, 104, 118, 2, C.wood);

// Server-Chassis in Schrägansicht: Oberseite (offen) + Front
const sx = 108, sy = 60, sw = 78, sd = 18; // Breite, Tiefe der Oberseite
for (let j = 0; j < sd; j++) rect(sx + (sd - j) / 2, sy + j, sw, 1, C.slot); // offene Oberseite (Innenraum)
for (let j = 0; j < sd; j++) { px(sx + (sd - j) / 2, sy + j, C.steelLite); px(sx + (sd - j) / 2 + sw - 1, sy + j, C.steel); }
rect(sx + sd / 2, sy, sw, 1, C.steelLite);
rect(sx, sy + sd, sw, 8, C.steelDark); rect(sx, sy + sd, sw, 1, C.steelLite); // Front
dither(sx + 4, sy + sd + 2, 40, 4, C.slot, C.steelDark);
px(sx + sw - 6, sy + sd + 3, C.green); px(sx + sw - 4, sy + sd + 3, C.blue);
// Innenleben: Lüfterreihe hinten, CPU-Kühler, RAM, 4 GPUs
for (let f = 0; f < 6; f++) { circle(sx + 18 + f * 12, sy + 3, 2, C.fan, true); px(sx + 18 + f * 12, sy + 3, C.steel); }
rect(sx + 14, sy + 7, 10, 6, C.steel); for (let i = 0; i < 10; i += 2) rect(sx + 14 + i, sy + 7, 1, 6, C.steelLite); // CPU-Kühler
for (let r = 0; r < 4; r++) rect(sx + 26 + r * 2, sy + 7, 1, 7, r % 2 ? C.blue : C.purple); // RAM
for (let g = 0; g < 4; g++) {
  const gx = sx + 36 + g * 10, gy = sy + 6;
  rect(gx, gy, 8, 10, C.shroud); rect(gx, gy, 8, 1, C.steel);
  circle(gx + 4, gy + 5, 2, C.fan, true); px(gx + 4, gy + 5, C.green);
  rect(gx, gy + 10, 8, 1, C.gold); // Edge-Connector
}
// Lose GPU-Karte, an das Chassis gelehnt
rect(188, 72, 16, 13, C.pcb); rect(188, 72, 16, 3, C.shroud); rect(190, 84, 12, 1, C.gold);
circle(196, 79, 3, C.fan, true); circle(196, 79, 3, C.steelDark); px(196, 79, C.green);
rect(204, 72, 2, 13, C.steel); // Slotblech
// Schraubendreher und Kabelrolle auf dem Tisch
rect(112, 84, 10, 1, C.steelLite); rect(122, 83, 5, 3, C.red);
circle(214, 82, 3, C.blue); circle(214, 82, 1, C.blueDark);

// Röhrenmonitor mit Terminal
// (Monitor steht rechts am Ende der Werkbank)
rect(206, 62, 20, 17, C.beige); rect(206, 78, 20, 2, C.beigeDark); rect(212, 80, 8, 6, C.beigeDark);
rect(208, 64, 16, 12, C.crt);
for (let y = 65; y < 76; y += 2) rect(208, y, 16, 1, [8, 20, 12]);
text(">", 209, 66, C.crtText); rect(215, 72, 4, 1, C.crtText);

// Karton mit GPUs auf dem Boden
rect(118, 100, 26, 16, C.cardboard); rect(118, 100, 26, 2, C.cardboardDark); rect(129, 100, 4, 16, C.tape);
rect(121, 106, 6, 5, C.cardboardDark); rect(136, 106, 5, 5, C.cardboardDark);
// Kabelrolle auf dem Boden
circle(170, 110, 5, C.amber); circle(170, 110, 3, C.amber); circle(170, 110, 1, C.slot);
cable(175, 110, 198, 116, 1, C.amber);

// ---------- UI-Leiste (Statuszeile, Verben, Inventar) ----------
rect(0, SCENE_H, W, H - SCENE_H, C.ui);
rect(0, SCENE_H, W, 1, C.uiLine);
const status = "VERKABLE SWITCH MIT GPU-NODE";
text(status, Math.round((W - textWidth(status)) / 2), SCENE_H + 4, C.status);
const verbs = [["ANSCHAUEN", "EINBAUEN", "VERKABELN"], ["BOOTEN", "BENUTZE", "NIMM"]];
verbs.forEach((row, r) => row.forEach((v, c) => text(v, 6 + c * 60, SCENE_H + 17 + r * 11, v === "VERKABELN" ? C.verbHot : C.verb)));
// Inventar: 6 Kästchen mit Mini-Icons
const inv = [
  (x, y) => { rect(x + 3, y + 3, 18, 6, C.pcb); rect(x + 3, y + 3, 18, 2, C.shroud); circle(x + 12, y + 6, 2, C.fan, true); rect(x + 5, y + 9, 14, 1, C.gold); }, // GPU
  (x, y) => { circle(x + 12, y + 6, 4, C.blue); circle(x + 12, y + 6, 2, C.blue); line(x + 16, y + 6, x + 21, y + 10, C.blue); }, // Kabel
  (x, y) => { rect(x + 4, y + 6, 10, 1, C.steelLite); rect(x + 14, y + 5, 6, 3, C.red); }, // Schraubendreher
  (x, y) => { rect(x + 4, y + 4, 16, 4, C.pcb); for (let i = 0; i < 4; i++) rect(x + 5 + i * 4, y + 5, 2, 2, C.shroud); rect(x + 4, y + 8, 16, 1, C.gold); }, // RAM
  (x, y) => { rect(x + 8, y + 3, 8, 7, C.steelLite); rect(x + 16, y + 5, 2, 3, C.steelLite); rect(x + 9, y + 4, 6, 2, [120, 70, 40]); }, // Kaffeetasse
  (x, y) => { rect(x + 6, y + 3, 12, 7, C.steelDark); rect(x + 7, y + 4, 10, 3, C.crt); px(x + 8, y + 5, C.crtText); rect(x + 4, y + 10, 16, 1, C.steel); }, // Laptop
];
inv.forEach((draw, i) => {
  const x = 194 + (i % 3) * 42, y = SCENE_H + 14 + Math.floor(i / 3) * 13;
  rect(x, y, 38, 12, C.invBox); frame(x, y, 38, 12, C.uiLine);
  draw(x + 7, y);
});

// ---------- PNG schreiben ----------
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const OW = W * SCALE, OH = H * SCALE;
const raw = Buffer.alloc((OW * 3 + 1) * OH);
for (let y = 0; y < OH; y++) {
  const row = y * (OW * 3 + 1);
  raw[row] = 0;
  for (let x = 0; x < OW; x++) {
    const s = (Math.floor(y / SCALE) * W + Math.floor(x / SCALE)) * 3, d = row + 1 + x * 3;
    raw[d] = buf[s]; raw[d + 1] = buf[s + 1]; raw[d + 2] = buf[s + 2];
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OW, 0); ihdr.writeUInt32BE(OH, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "docs", "gpuperf-banner.png");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log(`geschrieben: ${out} (${OW}×${OH})`);
