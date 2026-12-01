/** Original isometric drawings. Geometry is new; nothing is traced from the 2010 client. */

const OX = 500;
const OY = 78;
const SX = 46;
const SY = 23;

export function project(gx, gy) {
  return { x: OX + (gx - gy) * SX, y: OY + (gx + gy) * SY };
}

export function projectPct(gx, gy) {
  const p = project(gx, gy);
  return { left: (p.x / 1000) * 100, top: (p.y / 560) * 100 };
}

export const CITY_SLOT = {
  main: [5.1, 2.7],
  strategy: [3.3, 2.2],
  granary: [2.15, 3.15],
  account: [1.7, 2.15],
  vault: [7.7, 2.15],
  mint: [8.5, 2.55],
  house4: [6.2, 1.85],
  house7: [4.2, 1.7],
  house3: [7.15, 1.85],
  house9: [8.35, 1.7],
  drill: [3.15, 4.85],
  barracks: [2.2, 4.35],
  house5: [1.85, 4.7],
  house10: [2.55, 5.7],
  house1: [6.55, 3.15],
  house2: [7.45, 3.55],
  house8: [5.9, 3.35],
  shop: [7.9, 4.35],
  market: [6.7, 4.85],
  shangshu: [5.55, 5.15],
  bank: [8.55, 5.05],
  house6: [8.15, 5.7],
  post: [1.45, 5.55],
  textile: [4.35, 5.85],
  smith: [5.7, 6.05],
  drill2: [3.7, 6.05],
};

function tile(gx, gy) {
  const { x, y } = project(gx, gy);
  const alt = (gx + gy) % 2 === 0;
  const fill = alt ? "#ddd8c8" : "#cfc8b4";
  return `<polygon points="${x},${y - SY} ${x + SX},${y} ${x},${y + SY} ${x - SX},${y}" fill="${fill}" stroke="#b7b09c" stroke-width="0.6"/>`;
}

function prism(x, y, hw, hh, h, left, right, top) {
  const y0 = y - h;
  return `
    <polygon points="${x},${y0} ${x + hw},${y0 + hh} ${x + hw},${y + hh} ${x},${y} ${x - hw},${y + hh} ${x - hw},${y0 + hh}" fill="${left}"/>
    <polygon points="${x},${y0} ${x + hw},${y0 + hh} ${x + hw},${y + hh} ${x},${y}" fill="${right}"/>
    <polygon points="${x},${y0 - hh} ${x + hw},${y0} ${x},${y0 + hh} ${x - hw},${y0}" fill="${top}" stroke="#2a2824" stroke-width="0.6"/>`;
}

function brickRun() {
  const parts = [];
  const edge = (gx, gy, h) => {
    const { x, y } = project(gx, gy);
    parts.push(prism(x, y, 16, 8, h, "#7d7a72", "#6a6760", "#9a968c"));
  };
  for (let i = 0; i <= 10; i += 0.5) {
    edge(i, 0.15, i % 1 === 0 ? 16 : 11);
    edge(0.15, i * 0.72, i % 1 === 0 ? 16 : 11);
    edge(10.1, i * 0.68, i % 1 === 0 ? 16 : 11);
    edge(i, 7.15, i % 1 === 0 ? 14 : 10);
  }
  for (const [gx, gy] of [[0.15, 0.15], [10.1, 0.15], [0.15, 7.15], [10.1, 6.8]]) {
    const { x, y } = project(gx, gy);
    parts.push(prism(x, y, 22, 11, 34, "#6e6b64", "#5c5954", "#3e4650"));
    parts.push(`<polygon points="${x},${y - 52} ${x + 8},${y - 46} ${x},${y - 40} ${x - 8},${y - 46}" fill="#8a3030"/>`);
  }
  const gate = project(5.1, 7.05);
  parts.push(`<polygon points="${gate.x - 22},${gate.y + 6} ${gate.x - 22},${gate.y - 18} ${gate.x + 22},${gate.y - 18} ${gate.x + 22},${gate.y + 6}" fill="#4a4038"/>`);
  parts.push(`<polygon points="${gate.x - 26},${gate.y - 18} ${gate.x},${gate.y - 34} ${gate.x + 26},${gate.y - 18}" fill="#3a3834"/>`);
  return parts.join("");
}

function roof(x, y, hw, rise, color) {
  return `<polygon points="${x},${y - rise} ${x + hw + 8},${y + 4} ${x},${y + 14} ${x - hw - 8},${y + 4}" fill="${color}" stroke="#1c1814" stroke-width="0.8"/>
    <polygon points="${x - 5},${y - rise - 8} ${x + 5},${y - rise - 8} ${x},${y - rise + 2}" fill="#8a3030"/>`;
}

export function plotSvg(gx, gy, kind) {
  const { x, y } = project(gx, gy);
  if (kind === "hall") {
    return `
      <polygon points="${x},${y - 8} ${x + 48},${y + 16} ${x},${y + 40} ${x - 48},${y + 16}" fill="#b7b2a4" stroke="#8a8478"/>
      <polygon points="${x},${y + 6} ${x + 34},${y + 22} ${x},${y + 36} ${x - 34},${y + 22}" fill="#cfc8b6"/>
      ${prism(x, y - 6, 30, 14, 36, "#6e5344", "#5a4034", "#4a342c")}
      ${roof(x, y - 42, 34, 22, "#2c3a44")}
      <rect x="${x - 5}" y="${y - 2}" width="10" height="16" fill="#3a2218"/>`;
  }
  if (kind === "yard") {
    let men = "";
    for (let i = 0; i < 8; i += 1) {
      const px = x - 26 + (i % 4) * 14;
      const py = y + 2 + Math.floor(i / 4) * 10;
      men += `<rect x="${px}" y="${py}" width="3" height="8" fill="#d9d0bc"/><rect x="${px + 1}" y="${py - 6}" width="1" height="6" fill="#6a4030"/>`;
    }
    return `<polygon points="${x},${y - 16} ${x + 40},${y + 4} ${x},${y + 24} ${x - 40},${y + 4}" fill="none" stroke="#6a5840" stroke-width="1.4"/>
      <rect x="${x - 2}" y="${y - 28}" width="2" height="16" fill="#3a2a18"/>
      <rect x="${x}" y="${y - 28}" width="12" height="8" fill="#8a3030"/>${men}`;
  }
  if (kind === "store") {
    return `${prism(x, y, 24, 12, 22, "#7a624e", "#5e4638", "#4a342c")}
      ${roof(x, y - 22, 26, 14, "#3a3028")}
      <rect x="${x - 4}" y="${y - 2}" width="8" height="12" fill="#2a1810"/>`;
  }
  return `${prism(x, y, 16, 8, 16, "#6e5344", "#564032", "#3e342c")}
    ${roof(x, y - 16, 18, 12, "#3a2c28")}`;
}

export function kindOf(id) {
  if (id === "main") return "hall";
  if (id === "drill" || id === "drill2" || id === "barracks") return "yard";
  if (id === "granary" || id === "vault" || id === "shop" || id === "market" || id === "shangshu") return "store";
  return "house";
}

export function citySvg() {
  let tiles = "";
  for (let gx = 1; gx <= 9; gx += 1) {
    for (let gy = 1; gy <= 6; gy += 1) tiles += tile(gx, gy);
  }
  return `<svg class="iso" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="1000" height="560" fill="#e6d7bc"/>
    <ellipse cx="500" cy="300" rx="470" ry="230" fill="#d9c7a4"/>
    <ellipse cx="500" cy="250" rx="250" ry="40" fill="#c4b48a" opacity="0.35"/>
    ${tiles}
    ${brickRun()}
    <g id="slots"></g>
  </svg>`;
}

export function campaignSvg() {
  return `<svg class="iso" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="1000" height="560" fill="#e7d8be"/>
    <ellipse cx="220" cy="120" rx="180" ry="70" fill="#c9d2c2"/>
    <ellipse cx="780" cy="150" rx="200" ry="80" fill="#d5c4a4"/>
    <ellipse cx="500" cy="430" rx="280" ry="90" fill="#efe4cc"/>
    <path d="M40 400 C 200 340, 360 460, 560 380 S 860 300, 980 390" fill="none" stroke="#8a7a62" stroke-width="16"/>
    <path d="M40 400 C 200 340, 360 460, 560 380 S 860 300, 980 390" fill="none" stroke="#c4b48a" stroke-width="4"/>
    <path d="M60 160 C 220 210, 400 140, 620 190 S 860 230, 960 170" fill="none" stroke="#7f9488" stroke-width="10"/>
    <rect x="70" y="250" width="90" height="46" fill="none" stroke="#6a5038" stroke-width="3"/>
    ${trees()}
  </svg>`;
}

function trees() {
  const spots = [[80, 90], [150, 70], [210, 110], [860, 80], [930, 130], [70, 470], [150, 500], [880, 460], [940, 420], [400, 80], [620, 70]];
  return spots.map(([x, y], i) => {
    const leaf = i % 3 === 0 ? "#c46a32" : i % 3 === 1 ? "#3e5a34" : "#a89040";
    return `<rect x="${x - 2}" y="${y}" width="4" height="14" fill="#5a4030"/><circle cx="${x}" cy="${y - 2}" r="16" fill="${leaf}"/>`;
  }).join("");
}

export function tent(x, y, done) {
  const c = done ? "#d7d0c0" : "#6a3828";
  return `<g transform="translate(${x} ${y})">
    <polygon points="0,20 -22,8 0,-10 22,8" fill="${c}" stroke="#2a1810"/>
    <polygon points="-18,22 -4,12 0,24" fill="${c}" stroke="#2a1810"/>
    <polygon points="4,12 18,22 0,24" fill="#5a3024" stroke="#2a1810"/>
    <rect x="-1" y="-22" width="2" height="16" fill="#3a2a18"/>
    <polygon points="1,-22 14,-18 1,-14" fill="#8a3030"/>
  </g>`;
}

export function worldSvg() {
  const pins = [
    [390, 168, "代县"], [470, 150, "北平"], [560, 168, "南皮"], [500, 214, "平原"],
    [430, 230, "长安"], [520, 248, "洛阳"], [610, 236, "许昌"], [680, 270, "寿春"],
    [760, 300, "建业"], [360, 310, "成都"], [440, 330, "江州"], [300, 280, "天水"],
    [640, 210, "北海"], [720, 240, "下邳"],
  ];
  return `<svg class="iso" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="1000" height="560" fill="#e6d5b8"/>
    <path d="M200 90 C 300 40, 460 55, 560 48 C 700 36, 840 90, 880 170 C 930 270, 900 390, 760 450 C 600 510, 400 480, 300 500 C 180 470, 70 360, 90 240 C 100 150, 130 120, 200 90 Z" fill="#efe6d2" stroke="#3a342c"/>
    <path d="M280 140 C 420 200, 540 170, 700 230 C 760 300, 640 360, 500 340 C 340 320, 250 250, 280 140" fill="none" stroke="#8aa0a0" stroke-width="7"/>
    <path d="M340 300 C 420 340, 520 360, 640 340" fill="none" stroke="#8aa0a0" stroke-width="4"/>
    ${flag(455, 188, "魏", "#2a3a78")}
    ${flag(560, 268, "蜀", "#1e5a32")}
    ${flag(730, 300, "吴", "#7a2828")}
    ${pins.map(([x, y, name]) => cityPin(x, y, name)).join("")}
  </svg>`;
}

function flag(x, y, ch, color) {
  return `<g transform="translate(${x} ${y})"><rect x="0" y="-22" width="2" height="28" fill="#c8b898"/><polygon points="2,-22 22,-16 2,-10" fill="${color}" stroke="#111"/><text x="12" y="-14" text-anchor="middle" font-size="8" fill="#f4efe2">${ch}</text></g>`;
}

function cityPin(x, y, name) {
  return `<g transform="translate(${x} ${y})"><polygon points="0,-8 7,0 0,6 -7,0" fill="#f4efe4" stroke="#1c140e"/><text x="0" y="18" text-anchor="middle" font-size="11" fill="#1c140e">${name}</text></g>`;
}

export function districtSvg() {
  return `<svg class="iso" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect width="1000" height="560" fill="#e7d8be"/>
    <ellipse cx="500" cy="300" rx="420" ry="200" fill="#d5e0d2"/>
    <path d="M80 420 C 300 360, 620 460, 920 380" fill="none" stroke="#7f9488" stroke-width="14"/>
  </svg>`;
}

export function keep(x, y) {
  return `<g transform="translate(${x} ${y})">${prism(0, 0, 14, 7, 16, "#6e5344", "#564032", "#3a4650")}</g>`;
}

export function farmSvg() {
  let plots = "";
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const x = 340 + (i - j) * 54;
      const y = 150 + (i + j) * 28;
      const fill = (i + j) % 2 ? "#d7c08a" : "#b7c4a4";
      plots += `<polygon points="${x},${y - 20} ${x + 46},${y} ${x},${y + 20} ${x - 46},${y}" fill="${fill}" stroke="#3a3428"/>`;
      plots += `<polygon points="${x},${y - 10} ${x + 10},${y - 4} ${x},${y + 2} ${x - 10},${y - 4}" fill="#6a4030"/>`;
    }
  }
  return `<svg class="iso" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <rect width="1000" height="560" fill="#e6d7bc"/>
    <ellipse cx="160" cy="120" rx="120" ry="50" fill="#c5d0c0"/>
    <ellipse cx="840" cy="140" rx="130" ry="56" fill="#c5d0c0"/>
    ${plots}
  </svg>`;
}

export function stackSvg(klass, side) {
  const robe = side === "foe" ? "#8a3030" : "#24386a";
  const trim = side === "foe" ? "#e8c8a0" : "#d8e4f4";
  const skin = "#e4c4a0";
  let men = "";
  const cav = klass === "cavalry";
  const n = cav ? 3 : klass === "mechanic" ? 2 : 6;
  for (let i = 0; i < n; i += 1) {
    const x = (i % 3) * 16 + (Math.floor(i / 3) % 2) * 6;
    const y = Math.floor(i / 3) * 12;
    if (cav) {
      men += `<g transform="translate(${x} ${y})"><ellipse cx="10" cy="14" rx="9" ry="4" fill="${robe}"/><circle cx="18" cy="8" r="3" fill="${skin}"/><path d="M4 14 L2 20 M14 14 L16 20" stroke="${robe}" stroke-width="1.4"/></g>`;
    } else if (klass === "mechanic") {
      men += `<g transform="translate(${x} ${y})"><rect x="0" y="8" width="22" height="10" fill="#4a4a46" stroke="#111"/><rect x="16" y="4" width="8" height="6" fill="#6a3030"/></g>`;
    } else {
      men += `<g transform="translate(${x} ${y})"><circle cx="5" cy="3" r="2.2" fill="${skin}"/><path d="M5 1 V-3" stroke="${trim}" stroke-width="1"/><rect x="3" y="5" width="4.5" height="7" fill="${robe}"/><path d="M5 5 L${klass === "archer" ? 12 : 5} ${klass === "archer" ? 2 : -1}" stroke="${trim}" stroke-width="1"/></g>`;
    }
  }
  return `<svg class="stack" viewBox="0 0 64 36" aria-hidden="true">${men}</svg>`;
}

export function gearMark(slot) {
  const marks = {
    weapon: `<path d="M16 4 L19 28 H13 Z" fill="none" stroke="#1c140e"/><path d="M13 28 H19 V32 H13 Z" fill="#a6844a" stroke="#1c140e"/>`,
    armor: `<path d="M16 6 L26 12 V22 C26 28 16 32 16 32 C16 32 6 28 6 22 V12 Z" fill="#e6d8c2" stroke="#1c140e"/>`,
    horse: `<ellipse cx="16" cy="20" rx="10" ry="5" fill="none" stroke="#1c140e"/><circle cx="24" cy="14" r="3.5" fill="none" stroke="#1c140e"/>`,
    cloak: `<path d="M10 8 H22 L26 30 H6 Z" fill="#e6d8c2" stroke="#1c140e"/>`,
    book: `<path d="M8 8 H24 V28 H8 Z" fill="#f3ead8" stroke="#1c140e"/><path d="M16 8 V28" stroke="#1c140e"/>`,
    seal: `<circle cx="16" cy="16" r="8" fill="none" stroke="#9c2a22"/>`,
  };
  return `<svg class="gearart" viewBox="0 0 32 36" aria-hidden="true">${marks[slot] || marks.weapon}</svg>`;
}
