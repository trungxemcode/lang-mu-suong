const ASSET_VERSION = "liars-2";

export function characterPortraitHtml(charId, { dead = false, variant = "seat" } = {}) {
  const safeId = ["dog", "fox", "pig", "bull", "rabbit", "cat"].includes(charId) ? charId : "dog";
  return `
    <div class="char-portrait is-${variant}${dead ? " is-dead" : ""}">
      <img src="./assets/liars/char-${safeId}.jpg?v=${ASSET_VERSION}" alt="" loading="eager" draggable="false">
      <div class="char-portrait-vignette" aria-hidden="true"></div>
      ${dead ? '<div class="char-dead-tint" aria-hidden="true"></div>' : ""}
    </div>
  `;
}

// Keep backward-compatible alias for any callers
export function characterSvg(charId, { dead = false } = {}) {
  return characterPortraitHtml(charId, { dead, variant: "mini" });
}

const RANK_ART = {
  A: {
    code: "A",
    label: "ÁT",
    ink: "#1c1410",
    paper: "#f3e5c8",
    rim: "#8f6a34",
    emblem: `
      <path d="M45 36 C32 50 22 58 22 68 C22 76 29 81 36 81 C40 81 43 79 45 76 C47 79 50 81 54 81 C61 81 68 76 68 68 C68 58 58 50 45 36 Z" fill="#1c1410"/>
      <path d="M41 76 L37 88 L53 88 L49 76 Z" fill="#1c1410"/>
      <path d="M45 45 L49 57 L45 64 L41 57 Z" fill="#b48a4a" opacity="0.55"/>
    `
  },
  K: {
    code: "K",
    label: "GIÀ",
    ink: "#8f1d1d",
    paper: "#f3e5c8",
    rim: "#9a6b2f",
    emblem: `
      <path d="M23 76 L26 48 L36 60 L45 42 L54 60 L64 48 L67 76 Z" fill="#8f1d1d" stroke="#531010" stroke-width="2" stroke-linejoin="round"/>
      <rect x="23" y="79" width="44" height="7" rx="2" fill="#8f1d1d"/>
      <circle cx="26" cy="44" r="3.2" fill="#d97706"/>
      <circle cx="45" cy="38" r="3.8" fill="#d97706"/>
      <circle cx="64" cy="44" r="3.2" fill="#d97706"/>
    `
  },
  Q: {
    code: "Q",
    label: "ĐẦM",
    ink: "#7a2335",
    paper: "#f3e5c8",
    rim: "#9a6b2f",
    emblem: `
      <path d="M45 38 L64 62 L45 86 L26 62 Z" fill="#7a2335" stroke="#4c111e" stroke-width="2"/>
      <circle cx="45" cy="62" r="9" fill="#d4a054"/>
      <path d="M45 50 L49 62 L45 74 L41 62 Z" fill="#f3e5c8" opacity="0.65"/>
    `
  },
  JOKER: {
    code: "★",
    label: "JOKER",
    ink: "#4c1d95",
    paper: "#ebe0f7",
    rim: "#7c3aed",
    emblem: `
      <path d="M24 52 Q30 34 45 46 Q60 34 66 52 L60 76 Q45 86 30 76 Z" fill="#4c1d95" stroke="#2e1065" stroke-width="2"/>
      <circle cx="24" cy="50" r="3.5" fill="#eab308"/>
      <circle cx="45" cy="40" r="4" fill="#eab308"/>
      <circle cx="66" cy="50" r="3.5" fill="#eab308"/>
      <path d="M35 61 L41 64 L35 67 Z M55 61 L49 64 L55 67 Z" fill="#fde047"/>
      <path d="M36 73 Q45 79 54 73" fill="none" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>
    `
  },
  DEVIL: {
    code: "Ψ",
    label: "ÁC QUỶ",
    ink: "#fca5a5",
    paper: "#1b0608",
    rim: "#dc2626",
    emblem: `
      <path d="M25 40 Q20 56 32 62 Q30 50 36 46 Z" fill="#dc2626"/>
      <path d="M65 40 Q70 56 58 62 Q60 50 54 46 Z" fill="#dc2626"/>
      <circle cx="45" cy="64" r="16" fill="#450a0a" stroke="#ef4444" stroke-width="2"/>
      <path d="M36 60 L42 63 L36 65 Z M54 60 L48 63 L54 65 Z" fill="#fde047"/>
      <path d="M37 72 Q45 77 53 72" fill="none" stroke="#f87171" stroke-width="2.2" stroke-linecap="round"/>
    `
  }
};

export function cardSvg(rank, { faceDown = false, small = false } = {}) {
  const w = small ? 50 : 90;
  const h = small ? 72 : 128;
  if (faceDown) {
    return `<svg class="liar-card-svg is-back" width="${w}" height="${h}" viewBox="0 0 90 128" aria-hidden="true">
      <defs>
        <linearGradient id="cb-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#4d141b"/>
          <stop offset="100%" stop-color="#22070a"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="86" height="124" rx="9" fill="url(#cb-grad)" stroke="#b88a44" stroke-width="2.6"/>
      <rect x="8" y="8" width="74" height="112" rx="6" fill="none" stroke="#c59449" stroke-opacity="0.65" stroke-width="1.3" stroke-dasharray="3 2.5"/>
      <path d="M45 34 L63 64 L45 94 L27 64 Z" fill="#3b0c12" stroke="#c59449" stroke-width="1.8"/>
      <circle cx="45" cy="64" r="9" fill="none" stroke="#eab308" stroke-width="1.6"/>
      <circle cx="45" cy="64" r="3" fill="#eab308"/>
    </svg>`;
  }
  const st = RANK_ART[rank] ?? RANK_ART.A;
  const isDevil = rank === "DEVIL";
  return `<svg class="liar-card-svg${isDevil ? " is-devil" : ""}" width="${w}" height="${h}" viewBox="0 0 90 128" aria-hidden="true">
    <rect x="2" y="2" width="86" height="124" rx="9" fill="${st.paper}" stroke="${st.rim}" stroke-width="2.6"/>
    <rect x="7" y="7" width="76" height="114" rx="6" fill="none" stroke="${st.rim}" stroke-opacity="0.45" stroke-width="1.1"/>
    <text x="14" y="25" fill="${st.ink}" font-size="16" font-weight="800" font-family="'Noto Serif','Be Vietnam Pro',Georgia,serif">${st.code}</text>
    <text x="76" y="114" text-anchor="end" fill="${st.ink}" font-size="16" font-weight="800" font-family="'Noto Serif','Be Vietnam Pro',Georgia,serif">${st.code}</text>
    ${st.emblem}
    <text x="45" y="106" text-anchor="middle" fill="${st.ink}" font-size="10.5" font-weight="800" font-family="'Be Vietnam Pro',sans-serif" letter-spacing="0.8">${st.label}</text>
  </svg>`;
}

export function flippableCardHtml(rank, { index = 0 } = {}) {
  return `
    <div class="flip-card" style="--flip-delay:${index * 360}ms;">
      <div class="flip-card-inner">
        <div class="flip-card-face flip-card-back">${cardSvg("A", { faceDown: true })}</div>
        <div class="flip-card-face flip-card-front">${cardSvg(rank)}</div>
      </div>
    </div>
  `;
}

export function chamberPipsHtml(shotsFired = 0, total = 6) {
  const pips = Array.from({ length: total }, (_, i) =>
    `<span class="chamber-pip${i < shotsFired ? " is-spent" : ""}" title="${shotsFired}/${total}"></span>`
  ).join("");
  return `<span class="chamber-pips" aria-label="Ổ đạn ${shotsFired}/${total}">${pips}</span>`;
}

export function deathOddsText(shotsFired = 0) {
  const remaining = Math.max(1, 6 - Math.min(5, shotsFired));
  const pct = Math.round((1 / remaining) * 100);
  return remaining === 1 ? "100% ĐẠN THẬT" : `Tỉ lệ đạn thật: ${pct}% (1/${remaining})`;
}

export function revolverStageSvg(shotsFired = 0, { stage = "aim", result = null, suspense = false } = {}) {
  const cylRot = shotsFired * 60;
  const showResult = !suspense && result;
  const isBang = showResult && result.kind === "bang";
  const isBlank = showResult && result.kind === "blank";
  const hammerAngle = stage === "aim" || suspense ? -38 : 0;

  const holes = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
    const cx = 112 + Math.cos(a) * 14.5;
    const cy = 62 + Math.sin(a) * 14.5;
    const spent = i < shotsFired;
    const fill = isBang && i === shotsFired - 1 ? "#ef4444" : spent ? "#171412" : "#b48a44";
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.6" fill="${fill}" stroke="#0c0a09" stroke-width="1.3"/>`;
  }).join("");

  return `
    <svg class="revolver-stage-svg${isBang ? " is-bang" : ""}${isBlank ? " is-blank" : ""}${suspense ? " is-suspense" : ""}" viewBox="0 0 260 135" aria-hidden="true">
      <defs>
        <linearGradient id="steel-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#a8b1bd"/>
          <stop offset="45%" stop-color="#4b5563"/>
          <stop offset="100%" stop-color="#1a202c"/>
        </linearGradient>
        <linearGradient id="grip-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6b3419"/>
          <stop offset="100%" stop-color="#271208"/>
        </linearGradient>
      </defs>

      <!-- Mirror horizontally so barrel aims LEFT straight at the portrait -->
      <g transform="translate(260,0) scale(-1,1)">
        <!-- Hammer -->
        <path d="M84 44 L70 30 L78 26 L91 41 Z" fill="#9ca3af" stroke="#111827" stroke-width="1.8"
          style="transform-origin:86px 44px; transform:rotate(${hammerAngle}deg); transition:transform 0.14s ease-in;"/>

        <!-- Barrel -->
        <rect x="136" y="42" width="94" height="17" rx="3" fill="url(#steel-grad)" stroke="#111827" stroke-width="2"/>
        <rect x="142" y="59" width="68" height="7" rx="2" fill="#374151" stroke="#111827" stroke-width="1.5"/>
        <polygon points="222,42 228,35 230,42" fill="#cbd5e1" stroke="#111827" stroke-width="1.2"/>

        <!-- Frame & Trigger Guard -->
        <path d="M74 44 L140 44 L140 84 L82 84 L68 62 Z" fill="url(#steel-grad)" stroke="#111827" stroke-width="2"/>
        <path d="M88 84 Q88 106 106 106 Q120 106 122 84" fill="none" stroke="#4b5563" stroke-width="4"/>
        <path d="M104 84 Q102 97 109 101" fill="none" stroke="#d4af37" stroke-width="3" stroke-linecap="round"/>

        <!-- Wood Grip -->
        <path d="M76 74 L56 122 Q68 128 84 124 L94 84 Z" fill="url(#grip-grad)" stroke="#1a0c05" stroke-width="2.2"/>

        <!-- Rotating 6-Chamber Cylinder -->
        <g class="revolver-cyl${suspense ? " is-spinning" : ""}" style="transform-origin:112px 62px; transform:rotate(${cylRot}deg);">
          <circle cx="112" cy="62" r="22" fill="#292524" stroke="#b88a44" stroke-width="2.2"/>
          ${holes}
          <circle cx="112" cy="62" r="4.5" fill="#78716c" stroke="#0c0a09" stroke-width="1.4"/>
        </g>

        ${isBang ? `
          <g class="muzzle-flash-gfx">
            <polygon points="230,50 264,26 248,46 268,51 248,57 262,76 230,54" fill="#f97316" opacity="0.9"/>
            <polygon points="231,50 256,36 244,48 258,51 244,55 253,66 231,52" fill="#fde047"/>
            <circle cx="235" cy="51" r="10" fill="#ffffff" opacity="0.95"/>
          </g>
        ` : ""}
        ${isBlank ? `
          <g class="dry-spark-gfx">
            <circle cx="84" cy="43" r="6" fill="#bae6fd" opacity="0.75"/>
          </g>
        ` : ""}
      </g>

      ${isBlank ? `
        <text x="148" y="25" text-anchor="middle" fill="#86efac" font-size="14" font-weight="900" font-family="'Be Vietnam Pro',sans-serif" letter-spacing="1.2">TÁCH!</text>
      ` : ""}
    </svg>
  `;
}

export function diceCupSvg({ lifted = false, size = 54 } = {}) {
  return `<svg class="dice-cup-svg${lifted ? " is-lifted" : ""}" width="${size}" height="${size}" viewBox="0 0 80 80" aria-hidden="true">
    <defs>
      <linearGradient id="cup-leather" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#5c341d"/>
        <stop offset="100%" stop-color="#271309"/>
      </linearGradient>
    </defs>
    <path d="M22 16 L58 16 L66 64 Q40 72 14 64 Z" fill="url(#cup-leather)" stroke="#0f0704" stroke-width="2.5"/>
    <ellipse cx="40" cy="16" rx="18" ry="5.5" fill="#713f22" stroke="#1e0f07" stroke-width="2"/>
    <path d="M24 22 L17 61 M56 22 L63 61" stroke="#b88a44" stroke-width="1.1" stroke-dasharray="3 3" opacity="0.65"/>
  </svg>`;
}

const PIP_LAYOUTS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]]
};

export function dieSvg(face, { size = 40, match = false, wild = false } = {}) {
  const pips = (PIP_LAYOUTS[face] ?? PIP_LAYOUTS[1])
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.8" fill="${face === 1 ? "#b91c1c" : "#1c1410"}"/>`)
    .join("");
  const border = wild ? "#22c55e" : match ? "#eab308" : "#9c825a";
  const bg = wild ? "#dcfce7" : match ? "#fef08a" : "#efe3c9";
  return `<svg class="liar-die-svg${match ? " is-match" : ""}${wild ? " is-wild" : ""}" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <rect x="6" y="6" width="88" height="88" rx="19" fill="${bg}" stroke="${border}" stroke-width="${match || wild ? 7 : 5}"/>
    <rect x="13" y="13" width="74" height="74" rx="14" fill="none" stroke="rgba(0,0,0,0.08)" stroke-width="2"/>
    ${pips}
  </svg>`;
}

export function poisonVialSvg(drunk = false, size = 24) {
  return `<svg class="liar-poison-svg${drunk ? " is-drunk" : ""}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
    <rect x="24" y="7" width="16" height="8" rx="2" fill="#854d0e"/>
    <path d="M26 15 L38 15 L40 24 L51 39 Q53 56 32 56 Q11 56 13 39 L24 24 Z"
      fill="${drunk ? "rgba(51,65,85,0.35)" : "#052e16"}" stroke="${drunk ? "#64748b" : "#4ade80"}" stroke-width="2.6"/>
    ${drunk ? "" : `<path d="M18 41 Q32 37 46 41 Q48 52 32 52 Q16 52 18 41 Z" fill="#22c55e"/>
      <circle cx="28" cy="45" r="2.2" fill="#bbf7d0"/>
      <circle cx="37" cy="47" r="1.6" fill="#bbf7d0"/>`}
  </svg>`;
}

const HUD_ICONS = {
  cards: `<path d="M6 5h10v14H6zM10 3h10v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  dice: `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="9" r="1.5" fill="currentColor"/><circle cx="15" cy="15" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>`,
  revolver: `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="7.5" r="1.3" fill="currentColor"/><circle cx="16" cy="10" r="1.3" fill="currentColor"/><circle cx="16" cy="14.5" r="1.3" fill="currentColor"/><circle cx="12" cy="16.5" r="1.3" fill="currentColor"/><circle cx="8" cy="14.5" r="1.3" fill="currentColor"/><circle cx="8" cy="10" r="1.3" fill="currentColor"/>`,
  "sound-on": `<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  "sound-off": `<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  gear: `<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v2.4M12 18.6V21M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  help: `<path d="M9.5 9a2.5 2.5 0 015 0c0 1.8-2.5 2.2-2.5 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.5" r="1.2" fill="currentColor"/>`,
  chat: `<path d="M4 6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9l-5 3V6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  crown: `<path d="M4 17L6 7l6 5 6-5 2 10H4z" fill="currentColor"/>`,
  eye: `<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.7" fill="currentColor"/>`,
  "reset-view": `<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>`
};

export function hudIconSvg(name, size = 18) {
  const body = HUD_ICONS[name] ?? HUD_ICONS.help;
  return `<svg class="hud-vec-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}
