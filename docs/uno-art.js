let svgSeq = 0;

const CARD_PALETTE = {
  R: { top: "#fb7185", mid: "#e11d48", bot: "#9f1239", rim: "#881337", shadow: "#4c0519" },
  Y: { top: "#fde047", mid: "#eab308", bot: "#b45309", rim: "#854d0e", shadow: "#451a03" },
  G: { top: "#4ade80", mid: "#16a34a", bot: "#14532d", rim: "#14532d", shadow: "#052e16" },
  B: { top: "#60a5fa", mid: "#2563eb", bot: "#1e3a8a", rim: "#1e3a8a", shadow: "#0f172a" },
  W: { top: "#3f3f46", mid: "#18181b", bot: "#09090b", rim: "#09090b", shadow: "#000000" }
};

function cornerGlyph(value) {
  if (value === "draw2") return "+2";
  if (value === "wild4") return "+4";
  if (value === "wild") return "W";
  if (value === "skip") return "⊘";
  if (value === "reverse") return "⇄";
  return String(value ?? "");
}

function centerArt(card, pal, uid) {
  const v = card.value;
  if (v === "skip") {
    return `
      <g transform="translate(60 90)">
        <circle cx="2" cy="3" r="24" fill="none" stroke="${pal.shadow}" stroke-width="8" opacity="0.45"/>
        <line x1="-14" y1="19" x2="18" y2="-13" stroke="${pal.shadow}" stroke-width="8" stroke-linecap="round" opacity="0.45"/>
        <circle cx="0" cy="0" r="24" fill="none" stroke="#ffffff" stroke-width="7.5"/>
        <line x1="-16" y1="16" x2="16" y2="-16" stroke="#ffffff" stroke-width="7.5" stroke-linecap="round"/>
      </g>
    `;
  }
  if (v === "reverse") {
    return `
      <g transform="translate(60 90)">
        <g transform="translate(2 3)" fill="${pal.shadow}" opacity="0.45">
          <path d="M-19 -6 L9 -6 L9 -15 L24 -1 L9 13 L9 4 L-19 4 Z" transform="rotate(-24) translate(0 -7)"/>
          <path d="M19 6 L-9 6 L-9 15 L-24 1 L-9 -13 L-9 -4 L19 -4 Z" transform="rotate(-24) translate(0 7)"/>
        </g>
        <g fill="#ffffff">
          <path d="M-19 -6 L9 -6 L9 -15 L24 -1 L9 13 L9 4 L-19 4 Z" transform="rotate(-24) translate(0 -7)"/>
          <path d="M19 6 L-9 6 L-9 15 L-24 1 L-9 -13 L-9 -4 L19 -4 Z" transform="rotate(-24) translate(0 7)"/>
        </g>
      </g>
    `;
  }
  if (v === "draw2") {
    return `
      <g transform="translate(60 90)">
        <rect x="-20" y="-9" width="24" height="34" rx="4.5" fill="${pal.shadow}" opacity="0.45" transform="rotate(-8)"/>
        <rect x="0" y="-19" width="24" height="34" rx="4.5" fill="${pal.shadow}" opacity="0.45" transform="rotate(6)"/>
        <rect x="-22" y="-12" width="24" height="34" rx="4.5" fill="${pal.mid}" stroke="#ffffff" stroke-width="3.2" transform="rotate(-8)"/>
        <rect x="-2" y="-22" width="24" height="34" rx="4.5" fill="#ffffff" stroke="${pal.shadow}" stroke-width="1.6" transform="rotate(6)"/>
        <rect x="2" y="-18" width="16" height="26" rx="2.5" fill="${pal.mid}" transform="rotate(6)"/>
      </g>
    `;
  }
  if (v === "wild") {
    const clipId = `wo-${uid}`;
    return `
      <g transform="translate(60 90) rotate(-22)">
        <clipPath id="${clipId}"><ellipse cx="0" cy="0" rx="29" ry="44"/></clipPath>
        <g clip-path="url(#${clipId})">
          <rect x="-34" y="-48" width="34" height="48" fill="#ef4444"/>
          <rect x="0" y="-48" width="34" height="48" fill="#3b82f6"/>
          <rect x="-34" y="0" width="34" height="48" fill="#eab308"/>
          <rect x="0" y="0" width="34" height="48" fill="#22c55e"/>
        </g>
        <ellipse cx="0" cy="0" rx="29" ry="44" fill="none" stroke="#ffffff" stroke-width="3.5"/>
      </g>
    `;
  }
  if (v === "wild4") {
    return `
      <g transform="translate(60 90)">
        <rect x="-28" y="-22" width="20" height="30" rx="4" fill="#ef4444" stroke="#ffffff" stroke-width="2.5" transform="rotate(-14)"/>
        <rect x="-12" y="-28" width="20" height="30" rx="4" fill="#3b82f6" stroke="#ffffff" stroke-width="2.5" transform="rotate(-4)"/>
        <rect x="-4" y="-6" width="20" height="30" rx="4" fill="#eab308" stroke="#ffffff" stroke-width="2.5" transform="rotate(4)"/>
        <rect x="10" y="-12" width="20" height="30" rx="4" fill="#22c55e" stroke="#ffffff" stroke-width="2.5" transform="rotate(13)"/>
      </g>
    `;
  }
  const needsUnderline = v === "6" || v === "9";
  return `
    <g>
      <text x="62.5" y="113.5" text-anchor="middle" fill="${pal.shadow}" opacity="0.55" font-size="68" font-weight="900" font-family="Outfit,'Be Vietnam Pro',sans-serif">${v}</text>
      <text x="60" y="110" text-anchor="middle" fill="#ffffff" stroke="${pal.shadow}" stroke-opacity="0.28" stroke-width="1.4" font-size="68" font-weight="900" font-family="Outfit,'Be Vietnam Pro',sans-serif">${v}</text>
      ${needsUnderline ? `
        <rect x="45.5" y="117.5" width="32" height="5" rx="2.5" fill="${pal.shadow}" opacity="0.5"/>
        <rect x="44" y="116" width="32" height="5" rx="2.5" fill="#ffffff"/>
      ` : ""}
    </g>
  `;
}

function cornerIndex(x, y, value, pal, rotated = false) {
  const glyph = cornerGlyph(value);
  const needsUnderline = value === "6" || value === "9";
  const fontSize = glyph.length > 1 ? 17 : 21;
  const transform = rotated ? ` transform="rotate(180 60 90)"` : "";
  if (value === "skip") {
    return `
      <g${transform}>
        <circle cx="${x + 6}" cy="${y - 6}" r="7.5" fill="none" stroke="#ffffff" stroke-width="2.6"/>
        <line x1="${x + 1}" y1="${y - 1}" x2="${x + 11}" y2="${y - 11}" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
      </g>
    `;
  }
  if (value === "reverse") {
    return `
      <g${transform} fill="#ffffff">
        <path d="M${x} ${y - 9} L${x + 9} ${y - 9} L${x + 9} ${y - 13} L${x + 15} ${y - 7} L${x + 9} ${y - 1} L${x + 9} ${y - 5} L${x} ${y - 5} Z"/>
        <path d="M${x + 15} ${y - 1} L${x + 6} ${y - 1} L${x + 6} ${y + 3} L${x} ${y - 3} L${x + 6} ${y - 9} L${x + 6} ${y - 5} L${x + 15} ${y - 5} Z" transform="translate(0 6)"/>
      </g>
    `;
  }
  return `
    <g${transform}>
      <text x="${x + 1.2}" y="${y + 1.5}" fill="${pal.shadow}" opacity="0.6" font-size="${fontSize}" font-weight="900" font-family="Outfit,'Be Vietnam Pro',sans-serif">${glyph}</text>
      <text x="${x}" y="${y}" fill="#ffffff" font-size="${fontSize}" font-weight="900" font-family="Outfit,'Be Vietnam Pro',sans-serif">${glyph}</text>
      ${needsUnderline ? `<rect x="${x}" y="${y + 3}" width="11" height="2.2" rx="1" fill="#ffffff"/>` : ""}
    </g>
  `;
}

export function unoCardSvg(card, { className = "uno-card-svg" } = {}) {
  const uid = ++svgSeq;
  const pal = CARD_PALETTE[card?.color] ?? CARD_PALETTE.W;
  const isWild = card?.color === "W";
  const bgId = `ubg-${uid}`;
  const sheenId = `ush-${uid}`;

  return `<svg class="${className}" viewBox="0 0 120 180" aria-hidden="true">
    <defs>
      <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${pal.top}"/>
        <stop offset="48%" stop-color="${pal.mid}"/>
        <stop offset="100%" stop-color="${pal.bot}"/>
      </linearGradient>
      <linearGradient id="${sheenId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="116" height="176" rx="14" fill="#fafafa" stroke="#d4d4d8" stroke-width="1.8"/>
    <rect x="8" y="8" width="104" height="164" rx="10" fill="url(#${bgId})"/>
    <path d="M8 18 Q8 8 18 8 L102 8 Q112 8 112 18 L112 64 Q56 96 8 118 Z" fill="url(#${sheenId})"/>
    <rect x="8.5" y="8.5" width="103" height="163" rx="9.5" fill="none" stroke="${pal.rim}" stroke-opacity="0.45" stroke-width="1.2"/>
    ${isWild ? "" : `<ellipse cx="60" cy="90" rx="34" ry="54" fill="${pal.shadow}" fill-opacity="0.16" stroke="#ffffff" stroke-width="4.5" stroke-opacity="0.95" transform="rotate(-24 60 90)"/>`}
    ${cornerIndex(14, 30, card.value, pal, false)}
    ${cornerIndex(14, 30, card.value, pal, true)}
    ${centerArt(card, pal, uid)}
  </svg>`;
}

export function unoCardBackSvg({ className = "uno-card-svg is-back" } = {}) {
  const uid = ++svgSeq;
  const bgId = `ubb-${uid}`;
  const ovId = `ubo-${uid}`;
  return `<svg class="${className}" viewBox="0 0 120 180" aria-hidden="true">
    <defs>
      <linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#27272a"/>
        <stop offset="100%" stop-color="#09090b"/>
      </linearGradient>
      <linearGradient id="${ovId}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f43f5e"/>
        <stop offset="55%" stop-color="#dc2626"/>
        <stop offset="100%" stop-color="#991b1b"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="116" height="176" rx="14" fill="#fafafa" stroke="#d4d4d8" stroke-width="1.8"/>
    <rect x="8" y="8" width="104" height="164" rx="10" fill="url(#${bgId})"/>
    <ellipse cx="60" cy="90" rx="35" ry="56" fill="url(#${ovId})" transform="rotate(-24 60 90)"/>
    <ellipse cx="60" cy="90" rx="35" ry="56" fill="none" stroke="#fde047" stroke-width="2.6" stroke-opacity="0.82" transform="rotate(-24 60 90)"/>
    <text x="62.5" y="99.5" text-anchor="middle" fill="#450a0a" font-size="29" font-weight="900" letter-spacing="1" font-family="Outfit,sans-serif" transform="rotate(-18 60 90)">UNO</text>
    <text x="60" y="96" text-anchor="middle" fill="#fde047" font-size="29" font-weight="900" letter-spacing="1" font-family="Outfit,sans-serif" transform="rotate(-18 60 90)">UNO</text>
  </svg>`;
}

export function directionRingSvg(direction = 1) {
  const uid = ++svgSeq;
  const g1 = `drg1-${uid}`;
  const g2 = `drg2-${uid}`;
  const cw = direction !== -1;
  // Circular orbital arcs around radius 182 inside 440x440 felt circle
  return `<svg class="direction-orbit-svg ${cw ? "is-cw" : "is-ccw"}" viewBox="0 0 440 440" aria-hidden="true">
    <defs>
      <linearGradient id="${g1}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="currentColor" stop-opacity="0.08"/>
        <stop offset="60%" stop-color="currentColor" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="currentColor" stop-opacity="0.98"/>
      </linearGradient>
      <linearGradient id="${g2}" x1="100%" y1="0%" x2="0%" y2="0%">
        <stop offset="0%" stop-color="currentColor" stop-opacity="0.08"/>
        <stop offset="60%" stop-color="currentColor" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="currentColor" stop-opacity="0.98"/>
      </linearGradient>
    </defs>
    <path d="M 78 112 A 178 178 0 0 1 362 112" fill="none" stroke="url(#${cw ? g1 : g2})" stroke-width="4" stroke-linecap="round" stroke-dasharray="10 8"/>
    <path d="M 362 328 A 178 178 0 0 1 78 328" fill="none" stroke="url(#${cw ? g2 : g1})" stroke-width="4" stroke-linecap="round" stroke-dasharray="10 8"/>
    ${cw ? `
      <polygon points="368,120 350,104 367,100" fill="currentColor"/>
      <polygon points="72,320 90,336 73,340" fill="currentColor"/>
    ` : `
      <polygon points="72,120 90,104 73,100" fill="currentColor"/>
      <polygon points="368,320 350,336 367,340" fill="currentColor"/>
    `}
  </svg>`;
}

const AVATAR_STYLES = {
  "0": { bg: "#e11d48", glyph: `<path d="M10 26 L13 12 L18 17 L22 17 L27 12 L30 26 Q20 32 10 26 Z" fill="#fff"/><circle cx="16" cy="21" r="1.8" fill="#18181b"/><circle cx="24" cy="21" r="1.8" fill="#18181b"/>` },
  "1": { bg: "#ca8a04", glyph: `<path d="M11 26 L12 13 L18 18 L22 18 L28 13 L29 26 Q20 31 11 26 Z" fill="#fff"/><path d="M17 24 L20 26 L23 24" stroke="#18181b" stroke-width="1.8" fill="none" stroke-linecap="round"/>` },
  "2": { bg: "#16a34a", glyph: `<circle cx="20" cy="21" r="9.5" fill="#fff"/><circle cx="16.5" cy="19.5" r="2.6" fill="#14532d"/><circle cx="23.5" cy="19.5" r="2.6" fill="#14532d"/><path d="M18 24 L20 27 L22 24 Z" fill="#eab308"/>` },
  "3": { bg: "#2563eb", glyph: `<path d="M20 9 L30 27 L20 24 L10 27 Z" fill="#fff"/>` },
  "4": { bg: "#9333ea", glyph: `<path d="M11 14 L20 29 L29 14 L23 18 L17 18 Z" fill="#fff"/><circle cx="16.5" cy="20" r="1.5" fill="#3b0764"/><circle cx="23.5" cy="20" r="1.5" fill="#3b0764"/>` },
  "5": { bg: "#ea580c", glyph: `<circle cx="20" cy="21" r="9" fill="#fff"/><path d="M13 17 L17 19 M27 17 L23 19 M14 23 L17 23 M26 23 L23 23" stroke="#7c2d12" stroke-width="2" stroke-linecap="round"/>` },
  "6": { bg: "#0891b2", glyph: `<circle cx="13" cy="14" r="3.5" fill="#fff"/><circle cx="27" cy="14" r="3.5" fill="#fff"/><circle cx="20" cy="22" r="8.5" fill="#fff"/><circle cx="17" cy="21" r="1.6" fill="#083344"/><circle cx="23" cy="21" r="1.6" fill="#083344"/>` },
  "7": { bg: "#334155", glyph: `<path d="M12 25 Q14 13 22 13 L29 17 L23 20 Q23 26 16 28 Z" fill="#fff"/>` },
  "8": { bg: "#db2777", glyph: `<ellipse cx="16" cy="14" rx="2.6" ry="6" fill="#fff"/><ellipse cx="24" cy="14" rx="2.6" ry="6" fill="#fff"/><circle cx="20" cy="23" r="7.5" fill="#fff"/>` },
  "9": { bg: "#059669", glyph: `<path d="M12 13 L18 18 L20 11 L22 18 L28 13 L26 26 Q20 30 14 26 Z" fill="#fff"/>` }
};

export function avatarSvg(avatarId, size = 38) {
  const uid = ++svgSeq;
  const st = AVATAR_STYLES[String(avatarId)] ?? AVATAR_STYLES["0"];
  const rg = `avg-${uid}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true">
    <defs>
      <radialGradient id="${rg}" cx="32%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.34"/>
        <stop offset="45%" stop-color="${st.bg}" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.38"/>
      </radialGradient>
    </defs>
    <circle cx="20" cy="20" r="18.5" fill="${st.bg}"/>
    <circle cx="20" cy="20" r="18.5" fill="url(#${rg})" stroke="rgba(253,224,71,0.58)" stroke-width="1.8"/>
    ${st.glyph}
  </svg>`;
}

export function miniHandFanHtml(count = 0) {
  const n = Math.min(5, Math.max(0, Number(count) || 0));
  if (!n) return "";
  const cards = Array.from({ length: n }, (_, i) => {
    const mid = (n - 1) / 2;
    const rot = ((i - mid) * 10).toFixed(1);
    const y = (Math.abs(i - mid) * 1.4).toFixed(1);
    return `<span class="mini-fan-card" style="transform:translateY(${y}px) rotate(${rot}deg)"></span>`;
  }).join("");
  return `<div class="seat-mini-fan" aria-hidden="true">${cards}</div>`;
}

export function hudIconSvg(name, size = 18) {
  const icons = {
    help: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 .8c0 1.6-2.5 2-2.5 3.7M12 17h.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    "sound-on": `<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    "sound-off": `<path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M21 9l-6 6M15 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    gear: `<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
    chat: `<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
    cw: `<path d="M21 12a9 9 0 1 1-3-6.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M21 3v6h-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    ccw: `<path d="M3 12a9 9 0 1 0 3-6.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M3 3v6h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    crown: `<path d="M3 18h18l-2-10-5 4-2-6-2 6-5-4-2 10z" fill="currentColor"/>`,
    trophy: `<path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    skip: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><line x1="6" y1="18" x2="18" y2="6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
    bolt: `<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="currentColor"/>`,
    sparkles: `<path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.7L12 16l-1.8-4.8L5.5 9.5l4.7-1.7L12 3z" fill="currentColor"/>`,
    "rot-left": `<path d="M9 14L4 9l5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
    "rot-right": `<path d="M15 14l5-5-5-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
    "orbit-360": `<ellipse cx="12" cy="12" rx="9" ry="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 15.5l2.5 1-1 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2" fill="currentColor"/>`,
    "cam-reset": `<circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>`,
    "look-left": `<path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    "look-right": `<path d="M9 18l6-6-6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    "look-center": `<circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    eye: `<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${icons[name] ?? icons.help}</svg>`;
}

export function seatChairSvg() {
  const uid = ++svgSeq;
  const woodId = `ch-w-${uid}`;
  const leatherId = `ch-l-${uid}`;
  return `<svg viewBox="0 0 156 128" width="156" height="128" aria-hidden="true">
    <defs>
      <linearGradient id="${woodId}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6b3418"/>
        <stop offset="45%" stop-color="#3c1b0b"/>
        <stop offset="100%" stop-color="#190a04"/>
      </linearGradient>
      <radialGradient id="${leatherId}" cx="48%" cy="32%" r="70%">
        <stop offset="0%" stop-color="#6b241d"/>
        <stop offset="55%" stop-color="#3b110d"/>
        <stop offset="100%" stop-color="#1a0605"/>
      </radialGradient>
    </defs>
    <!-- Mahogany carved backrest crown & frame -->
    <path d="M18 32 Q78 -4 138 32 L144 122 L12 122 Z" fill="url(#${woodId})" stroke="rgba(251, 191, 36, 0.32)" stroke-width="1.5"/>
    <!-- Inner tufted burgundy-espresso leather cushion -->
    <path d="M27 38 Q78 10 129 38 L133 116 L23 116 Z" fill="url(#${leatherId})"/>
    <!-- Diamond tufting lines & brass studs -->
    <path d="M46 42 L78 68 L110 42 M46 86 L78 68 L110 86 M78 24 L78 108" stroke="rgba(0,0,0,0.42)" stroke-width="1.6" fill="none"/>
    <circle cx="52" cy="52" r="2.1" fill="#d97706"/>
    <circle cx="104" cy="52" r="2.1" fill="#d97706"/>
    <circle cx="78" cy="68" r="2.4" fill="#fbbf24"/>
    <circle cx="52" cy="84" r="2.1" fill="#d97706"/>
    <circle cx="104" cy="84" r="2.1" fill="#d97706"/>
    <!-- Top warm chandelier rim sheen -->
    <path d="M26 27 Q78 0 130 27" fill="none" stroke="rgba(254, 240, 180, 0.28)" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
