// 1-to-1 Feign Cartoon 2.5D Vector Art & HUD Icons ("Làng Mù Sương")

function escapeAttr(value) {
  return String(value ?? "").replaceAll('"', "&quot;");
}

function shadeHex(hex, amount) {
  const clean = String(hex || "#8ec07c").replace("#", "");
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 255) + amount);
  const g = clamp(((num >> 8) & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// Crisp black-ink Feign role icons on light badges / dark silhouettes on pastel rows
export function roleIconSvg(roleKey, options = {}) {
  const stroke = options.stroke || "#181d26";
  const accent = options.accent || "#ffffff";
  const key = String(roleKey || "unknown");
  const sw = options.strokeWidth || "3";

  const wrap = (inner) =>
    `<svg viewBox="0 0 64 64" class="role-icon-svg" aria-hidden="true">${inner}</svg>`;

  switch (key) {
    case "doctor":
      return wrap(`
        <rect x="24" y="10" width="16" height="44" rx="5" fill="${accent}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="10" y="24" width="44" height="16" rx="5" fill="${accent}" stroke="${stroke}" stroke-width="${sw}"/>
        <rect x="26" y="12" width="12" height="40" rx="3" fill="${stroke}" opacity="0.1"/>
      `);
    case "police":
      return wrap(`
        <path d="M12 28c6-12 34-12 40 0l-4 10H16z" fill="${stroke}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M10 38c14 6 30 6 44 0l-5 8c-12 4-22 4-34 0z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="32" cy="27" r="4.5" fill="#f7c948" stroke="${stroke}" stroke-width="2"/>
      `);
    case "lookout":
      return wrap(`
        <path d="M12 24h14l6 6h20v16H36l-4-6h-6l-4 6H12z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="20" cy="34" r="6" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
        <circle cx="44" cy="34" r="6" fill="none" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M26 30h12" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round"/>
      `);
    case "investigator":
      return wrap(`
        <circle cx="27" cy="27" r="14" fill="${accent}" stroke="${stroke}" stroke-width="4"/>
        <circle cx="27" cy="27" r="8" fill="#dbeafe" stroke="${stroke}" stroke-width="2"/>
        <path d="M37 37l15 15" stroke="${stroke}" stroke-width="6.5" stroke-linecap="round"/>
      `);
    case "tracker":
      return wrap(`
        <ellipse cx="26" cy="40" rx="9" ry="12" transform="rotate(-14 26 40)" fill="${stroke}"/>
        <ellipse cx="42" cy="24" rx="8" ry="10" transform="rotate(14 42 24)" fill="${stroke}"/>
        <circle cx="18" cy="26" r="4" fill="${stroke}"/>
        <circle cx="35" cy="14" r="3.5" fill="${stroke}"/>
        <circle cx="51" cy="34" r="3.5" fill="${stroke}"/>
      `);
    case "trapper":
      return wrap(`
        <path d="M10 40c4-14 40-14 44 0" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/>
        <path d="M14 40l4-10 6 10 8-12 8 12 6-10 4 10" fill="${accent}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
        <rect x="12" y="40" width="40" height="8" rx="4" fill="${stroke}"/>
      `);
    case "provoker":
      return wrap(`
        <path d="M16 44c0-10 6-18 16-26l4 10 10-6c4 10 2 22-8 28-8 5-22 4-22-6z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M28 44c0-6 4-10 8-13 3 4 4 9 0 14-3 3-8 2-8-1z" fill="${stroke}"/>
      `);
    case "snitch":
      return wrap(`
        <path d="M8 32c8-12 40-12 48 0-8 12-40 12-48 0z" fill="${accent}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="32" cy="32" r="8" fill="${stroke}"/>
        <circle cx="34.5" cy="29.5" r="2.5" fill="${accent}"/>
      `);
    case "mad":
      return wrap(`
        <circle cx="21" cy="34" r="11" fill="#ffffff" stroke="${stroke}" stroke-width="3.2"/>
        <circle cx="43" cy="29" r="12" fill="#ffffff" stroke="${stroke}" stroke-width="3.2"/>
        <circle cx="24" cy="31" r="4.5" fill="${stroke}"/>
        <circle cx="39" cy="34" r="5" fill="${stroke}"/>
      `);
    case "cleaner":
      return wrap(`
        <path d="M40 10L24 38" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M16 34l16 8-6 14-18-6z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M14 48l6-7M20 51l5-8" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>
      `);
    case "blamer":
      return wrap(`
        <path d="M14 34h20l8-10 4 4-8 10 8 8-6 4-10-8H14z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <circle cx="48" cy="18" r="5" fill="#e13b3b" stroke="${stroke}" stroke-width="2"/>
      `);
    case "thief":
      return wrap(`
        <path d="M10 26c10-6 34-6 44 0l-3 14c-8 4-14 0-19-5-5 5-11 9-19 5z" fill="${stroke}"/>
        <ellipse cx="22" cy="32" rx="5" ry="3.2" fill="${accent}"/>
        <ellipse cx="42" cy="32" rx="5" ry="3.2" fill="${accent}"/>
      `);
    case "survivor":
      return wrap(`
        <path d="M32 10l20 8v14c0 12-9 19-20 23-11-4-20-11-20-23V18z" fill="${accent}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M23 32l6 6 12-13" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      `);
    case "serial":
      return wrap(`
        <path d="M46 12L22 36l6 6 24-24z" fill="${accent}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>
        <path d="M22 36l-9 9 5 5 9-9" fill="${stroke}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M16 50c3-2 6 1 5 4" fill="#e13b3b"/>
      `);
    case "sorcerer":
      return wrap(`
        <path d="M32 8l9 24H23z" fill="${stroke}"/>
        <ellipse cx="32" cy="34" rx="22" ry="6" fill="${stroke}"/>
        <path d="M32 16l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#f7c948"/>
        <circle cx="24" cy="48" r="3" fill="${stroke}"/>
        <circle cx="40" cy="46" r="2.5" fill="${stroke}"/>
      `);
    case "haunter":
      return wrap(`
        <path d="M18 50V28a14 14 0 0 1 28 0v22l-7-5-7 5-7-5z" fill="${accent}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <circle cx="26" cy="28" r="3.2" fill="${stroke}"/>
        <circle cx="38" cy="28" r="3.2" fill="${stroke}"/>
        <ellipse cx="32" cy="37" rx="3" ry="4" fill="${stroke}"/>
      `);
    case "catapult":
      return wrap(`
        <rect x="14" y="46" width="36" height="6" rx="3" fill="${stroke}"/>
        <path d="M20 46c14-4 10-10 24-12-14-3-10-9-24-11 14-3 10-8 24-9" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M14 14h36" stroke="${stroke}" stroke-width="4.5" stroke-linecap="round"/>
      `);
    default:
      return wrap(`
        <circle cx="32" cy="32" r="20" fill="${accent}" stroke="${stroke}" stroke-width="${sw}"/>
        <path d="M24 25c0-5 4-8 8-8 5 0 8 3 8 7 0 4-4 5-6 8-1 1-1 3-1 4" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="33" cy="45" r="2.8" fill="${stroke}"/>
      `);
  }
}

export function hudIconSvg(name) {
  switch (name) {
    case "moon":
      return `<svg viewBox="0 0 44 44" aria-hidden="true">
        <path d="M25 8a13 13 0 1 0 11 20 11 11 0 0 1-11-20z" fill="#ffffff" stroke="#182230" stroke-width="2" stroke-linejoin="round"/>
        <path d="M31 11l1.4 3.4 3.6.3-2.8 2.3.9 3.5-3.1-1.9-3.1 1.9.9-3.5-2.8-2.3 3.6-.3z" fill="#ffffff"/>
        <circle cx="37" cy="22" r="1.6" fill="#ffffff"/>
      </svg>`;
    case "sun":
      return `<svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="8.5" fill="#ffe156" stroke="#c88a12" stroke-width="2"/>
        <g stroke="#ffe156" stroke-width="3" stroke-linecap="round">
          <path d="M22 5v4M22 35v4M5 22h4M35 22h4M10 10l3 3M31 31l3 3M34 10l-3 3M13 31l-3 3"/>
        </g>
      </svg>`;
    case "podium":
      return `<svg viewBox="0 0 44 44" aria-hidden="true">
        <rect x="8" y="13" width="28" height="4.5" rx="2" fill="#ffffff"/>
        <path d="M13 17.5h18l-2.5 16h-13z" fill="#ffffff"/>
        <rect x="10" y="33.5" width="24" height="4.5" rx="2" fill="#ffffff"/>
      </svg>`;
    case "hourglass":
      return `<svg viewBox="0 0 44 44" aria-hidden="true">
        <path d="M13 8h18M13 36h18" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M16 10h12l-6 11-6-11zM16 34h12l-6-11-6 11z" fill="#ffffff" stroke="#1d2b38" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>`;
    case "gear":
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 10.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zm10.6 3.5l-2.2-.5a8.6 8.6 0 0 0-.9-2.2l1.2-1.9-2.3-2.3-1.9 1.2a8.6 8.6 0 0 0-2.2-.9L17.8 5h-3.6l-.5 2.4a8.6 8.6 0 0 0-2.2.9L9.6 7.1 7.3 9.4l1.2 1.9a8.6 8.6 0 0 0-.9 2.2l-2.2.5v3.6l2.2.5a8.6 8.6 0 0 0 .9 2.2l-1.2 1.9 2.3 2.3 1.9-1.2a8.6 8.6 0 0 0 2.2.9l.5 2.2h3.6l.5-2.2a8.6 8.6 0 0 0 2.2-.9l1.9 1.2 2.3-2.3-1.2-1.9a8.6 8.6 0 0 0 .9-2.2l2.2-.5v-3.6z" fill="currentColor"/>
      </svg>`;
    case "sound-on":
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M6 12h6l7-5v18l-7-5H6z" fill="currentColor"/>
        <path d="M22.5 11.5a6.5 6.5 0 0 1 0 9M25.5 8.5a10.5 10.5 0 0 1 0 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`;
    case "sound-off":
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M6 12h6l7-5v18l-7-5H6z" fill="currentColor"/>
        <path d="M22 12l6 8M28 12l-6 8" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
    case "alert":
      return `<svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="14" y="6" width="4" height="13" rx="2" fill="currentColor"/>
        <circle cx="16" cy="24" r="2.4" fill="currentColor"/>
      </svg>`;
    case "star":
      return `<svg viewBox="0 0 24 24" class="inline-star" aria-hidden="true">
        <path d="M12 2.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.1l-5.9 3.1 1.2-6.5L2.5 9.1l6.6-.9z" fill="#f7c948" stroke="#9e6d06" stroke-width="1.3" stroke-linejoin="round"/>
      </svg>`;
    case "skull":
      return `<svg viewBox="0 0 24 24" class="inline-skull" aria-hidden="true">
        <path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.4 5.1 3.5 6.4V20h9v-2.6A7.9 7.9 0 0 0 20 11a8 8 0 0 0-8-8z" fill="#f5f7fa" stroke="#18202c" stroke-width="1.8"/>
        <circle cx="9.2" cy="11.2" r="1.7" fill="#18202c"/>
        <circle cx="14.8" cy="11.2" r="1.7" fill="#18202c"/>
        <path d="M10 17.5v2M14 17.5v2" stroke="#18202c" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;
    case "check":
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.5 12.5l5 5 10-11" fill="none" stroke="#31b237" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case "cross":
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#e13b3b" stroke-width="3.6" stroke-linecap="round"/>
      </svg>`;
    case "question":
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8.5 8.5a3.7 3.7 0 0 1 7.2 1c0 2.1-2.7 2.8-3.3 4.2" fill="none" stroke="#45505e" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="12.2" cy="18.2" r="1.7" fill="#45505e"/>
      </svg>`;
    case "self-person":
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="7.5" r="3.6" fill="#2c3542"/>
        <path d="M6 20c0-3.8 2.7-6.2 6-6.2s6 2.4 6 6.2z" fill="#2c3542"/>
      </svg>`;
    case "chevron-down":
      return `<svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case "dual":
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <path d="M4 17V9a4 4 0 0 1 8 0v8" fill="#51c33d" stroke="#18202c" stroke-width="1.8"/>
        <path d="M14 17V9a4 4 0 0 1 8 0v8" fill="#e14646" stroke="#18202c" stroke-width="1.8"/>
        <path d="M24 17V9a4 4 0 0 1 8 0v8" fill="#5189e8" stroke="#18202c" stroke-width="1.8"/>
      </svg>`;
    default:
      return "";
  }
}

// Chubby 1-to-1 Feign bean mascot with oval eyes, dark shoes, dead face-down slump, and tilted Winner Crown
export function beanSpriteSvg(color, options = {}) {
  const fill = color || "#4fb849";
  const shade = shadeHex(fill, -28);
  const rim = shadeHex(fill, 26);
  const dead = Boolean(options.dead);
  const crown = Boolean(options.winnerCrown);
  const hatIndex = Number.isInteger(options.hatIndex) ? options.hatIndex : 0;
  const cls = options.className ? ` ${escapeAttr(options.className)}` : "";
  const facing = options.facing === "left" ? "scale(-1,1) translate(-64,0)" : "";

  if (dead) {
    // Slumped face-down bean corpse matching Feign morning reveal
    return `<svg viewBox="0 0 76 52" class="bean-svg bean-dead${cls}" aria-hidden="true">
      <ellipse cx="38" cy="42" rx="28" ry="6" fill="rgba(16,24,18,0.24)"/>
      <path d="M14 33c0-10 11-16 25-16 13 0 23 6 23 15 0 7-7 10-23 10s-25-2-25-9z" fill="${fill}" stroke="#181e28" stroke-width="2.8"/>
      <path d="M18 33c4-7 14-10 21-10" fill="none" stroke="${rim}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>
      <ellipse cx="22" cy="40" rx="5.5" ry="3.2" fill="#232833"/>
      <ellipse cx="34" cy="42" rx="5.5" ry="3.2" fill="#232833"/>
      <path d="M46 27l5 5M51 27l-5 5" stroke="#181e28" stroke-width="2.4" stroke-linecap="round"/>
    </svg>`;
  }

  let accessory = "";
  if (crown) {
    // Tilted golden crown on top-left ear matching Feign End-Game winners
    accessory = `
      <g transform="translate(8,2) rotate(-18 16 14)">
        <path d="M4 20L2 7l9 6 5-9 5 9 9-6-2 13z" fill="#f7c948" stroke="#6c4505" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="16" cy="14" r="2.2" fill="#e13b3b"/>
      </g>`;
  } else if (hatIndex % 6 === 1) {
    accessory = `<path d="M22 14c4-5 16-5 20 0v3H22z" fill="#29313d" stroke="#151920" stroke-width="2"/>`;
  } else if (hatIndex % 6 === 2) {
    accessory = `<ellipse cx="32" cy="13" rx="14" ry="4" fill="#d97724" stroke="#5b2c06" stroke-width="2"/>`;
  }

  return `<svg viewBox="0 0 64 76" class="bean-svg${cls}" aria-hidden="true">
    <ellipse cx="32" cy="68" rx="17" ry="4.8" fill="rgba(16,24,18,0.22)"/>
    <g transform="${facing}" class="bean-body-group">
      <ellipse class="bean-foot-l" cx="24" cy="63" rx="6.2" ry="4" fill="#232832"/>
      <ellipse class="bean-foot-r" cx="40" cy="63" rx="6.2" ry="4" fill="#232832"/>
      <path d="M16 33c0-13 7-20 16-20s16 7 16 20v16c0 9-6 13-16 13s-16-4-16-13z" fill="${fill}" stroke="#181e28" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M40 20c4 3 5 9 5 16v14c0 5-3 9-10 10 8-2 11-6 11-12V33c0-6-2-10-6-13z" fill="${shade}" opacity="0.55"/>
      <path d="M21 25c2-6 5-9 9-10" fill="none" stroke="${rim}" stroke-width="2.6" stroke-linecap="round" opacity="0.6"/>
      <g class="bean-eyes">
        <ellipse cx="27.5" cy="30" rx="2.7" ry="3.8" fill="#171d27"/>
        <ellipse cx="38.5" cy="30" rx="2.7" ry="3.8" fill="#171d27"/>
        <circle cx="28.3" cy="28.6" r="1" fill="#ffffff"/>
        <circle cx="39.3" cy="28.6" r="1" fill="#ffffff"/>
      </g>
      ${accessory}
    </g>
  </svg>`;
}

// Compact inline bean for olive logs, lobby rows, and summary cards
export function miniBeanSvg(color, options = {}) {
  const fill = color || "#4fb849";
  const crown = Boolean(options.winnerCrown);
  const dead = Boolean(options.dead);
  return `<svg viewBox="0 0 40 44" class="mini-bean-svg" aria-hidden="true">
    ${crown ? `<path d="M6 12L4 3l6 4 4-6 4 6 6-4-2 9z" transform="rotate(-16 14 8)" fill="#f7c948" stroke="#6c4505" stroke-width="1.8" stroke-linejoin="round"/>` : ""}
    ${
      dead
        ? `<ellipse cx="20" cy="28" rx="13" ry="7" fill="${fill}" stroke="#181e28" stroke-width="2.2"/>
           <path d="M24 24l4 4M28 24l-4 4" stroke="#181e28" stroke-width="2" stroke-linecap="round"/>`
        : `<ellipse cx="15" cy="38" rx="3.8" ry="2.4" fill="#232832"/>
           <ellipse cx="25" cy="38" rx="3.8" ry="2.4" fill="#232832"/>
           <path d="M9 20c0-8 4.8-12 11-12s11 4 11 12v10c0 5-4 8-11 8s-11-3-11-8z" fill="${fill}" stroke="#181e28" stroke-width="2.3"/>
           <ellipse cx="17" cy="18" rx="1.8" ry="2.6" fill="#171d27"/>
           <ellipse cx="24" cy="18" rx="1.8" ry="2.6" fill="#171d27"/>`
    }
  </svg>`;
}

// 1-to-1 Feign 3/4 isometric wooden & stone cottage (left front facade + wide window, right gable wall + arched swinging door)
export function houseSvg(index = 0, options = {}) {
  const roofPalettes = [
    ["#b37444", "#8b5329"],
    ["#a46b48", "#7a4728"],
    ["#be7a47", "#94572c"],
    ["#9f6d4c", "#744a2f"],
  ];
  const [roofTop, roofEdge] = roofPalettes[index % roofPalettes.length];
  const wallLight = options.night ? "#cfc7b0" : "#efe8d4";
  const wallGable = options.night ? "#b0a790" : "#d8cfb8";
  const uid = `h${index}`;

  return `<svg viewBox="0 0 180 156" class="cottage-svg" aria-hidden="true">
    <ellipse cx="90" cy="142" rx="70" ry="11" fill="rgba(18,28,16,0.28)"/>
    <!-- Chimney -->
    <path d="M44 26h15v26H44z" fill="#9a8b78" stroke="#1d2229" stroke-width="2.8" stroke-linejoin="round"/>
    <rect x="41" y="23" width="21" height="6" rx="2" fill="#827361" stroke="#1d2229" stroke-width="2.6"/>

    <!-- Left main wall (wide window side) -->
    <polygon points="24,66 106,76 106,136 24,124" fill="${wallLight}" stroke="#1d2229" stroke-width="2.8" stroke-linejoin="round"/>
    <!-- Vertical timber beams -->
    <path d="M36 68v58M94 74v60" stroke="#7d4f2d" stroke-width="4.5"/>

    <!-- Right gable wall (arched door side) -->
    <polygon points="106,76 156,64 156,120 106,136" fill="${wallGable}" stroke="#1d2229" stroke-width="2.8" stroke-linejoin="round"/>
    <!-- Gable triangle above -->
    <polygon points="106,76 131,32 156,64" fill="${wallGable}" stroke="#1d2229" stroke-width="2.8" stroke-linejoin="round"/>

    <!-- Wide window on left wall (switches between icy cyan daylight and warm amber nightlight via CSS) -->
    <g class="house-window">
      <polygon points="44,82 88,88 88,112 44,106" class="window-glass" stroke="#3c2614" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M66 85v24M44 94l44 6" stroke="#3c2614" stroke-width="2.6"/>
      <polygon points="41,106 91,113 91,119 41,112" fill="#7d4f2d" stroke="#1d2229" stroke-width="2.2" stroke-linejoin="round"/>
    </g>

    <!-- Door frame cavity (dark interior) + swinging wooden door leaf -->
    <g class="house-door-anchor">
      <path d="M119 131V96c0-10 19-14 19-4v33z" fill="#17191f" stroke="#2f1c0f" stroke-width="2.8"/>
      <g class="house-door-leaf">
        <path d="M119 131V96c0-10 19-14 19-4v33z" fill="#7c4b27" stroke="#1d2229" stroke-width="2.5"/>
        <path d="M128 92v36" stroke="#5c3518" stroke-width="1.8"/>
        <circle cx="133" cy="111" r="2.2" fill="#f0c75e"/>
      </g>
    </g>

    <!-- Main pitched roof slope facing left-front -->
    <polygon points="16,66 46,24 131,32 106,76" fill="${roofTop}" stroke="#1d2229" stroke-width="3" stroke-linejoin="round"/>
    <!-- Shingle texture lines -->
    <path d="M32 54l82 8M40 42l82 8M56 30l-14 40M84 32l-14 42M110 34l-14 40" stroke="${roofEdge}" stroke-width="2.2" opacity="0.65" stroke-linecap="round"/>
    <!-- Right roof eave trim -->
    <polygon points="131,32 162,65 155,68 130,38" fill="${roofEdge}" stroke="#1d2229" stroke-width="2.6" stroke-linejoin="round"/>
    <!-- Ridge beam -->
    <line x1="46" y1="24" x2="132" y2="32" stroke="#5d3619" stroke-width="4.5" stroke-linecap="round" id="${uid}-ridge"/>
  </svg>`;
}

// Coiled black spring catapult on circular white platform (matching Feign Exile animation)
export function springCatapultSvg() {
  return `<svg viewBox="0 0 120 128" class="catapult-svg" aria-hidden="true">
    <ellipse cx="60" cy="112" rx="46" ry="12" fill="rgba(16,24,18,0.26)"/>
    <ellipse class="catapult-base" cx="60" cy="108" rx="42" ry="10" fill="#ffffff" stroke="#18202c" stroke-width="3"/>
    <g class="catapult-dust">
      <circle cx="26" cy="96" r="7" fill="#ffffff" opacity="0.85"/>
      <circle cx="94" cy="96" r="7" fill="#ffffff" opacity="0.85"/>
      <circle cx="42" cy="106" r="6" fill="#f3ebd2" opacity="0.9"/>
      <circle cx="78" cy="106" r="6" fill="#f3ebd2" opacity="0.9"/>
    </g>
    <g class="catapult-coil">
      <rect x="26" y="96" width="68" height="10" rx="5" fill="#232832" stroke="#12161d" stroke-width="2.4"/>
      <path d="M36 96C88 89 32 82 84 75C32 68 88 61 36 54C88 47 32 40 84 34" fill="none" stroke="#1f242e" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36 96C88 89 32 82 84 75C32 68 88 61 36 54C88 47 32 40 84 34" fill="none" stroke="#424a59" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse class="catapult-pad" cx="60" cy="30" rx="34" ry="8" fill="#2b313d" stroke="#12161d" stroke-width="2.6"/>
    </g>
  </svg>`;
}

// Warm-tan dirt footpaths connecting the center plaza circle to each cottage's doorway
export function worldPathsSvg(houses = []) {
  const cx = 800;
  const cy = 465;
  const paths = houses.map(h => {
    const mx = (cx + h.doorX) / 2 + (h.doorY - cy) * 0.08;
    const my = (cy + h.doorY) / 2 - (h.doorX - cx) * 0.04;
    return `<path d="M${cx},${cy} Q${mx.toFixed(1)},${my.toFixed(1)} ${h.doorX.toFixed(1)},${h.doorY.toFixed(1)}" fill="none" stroke="#cdb978" stroke-width="22" stroke-linecap="round" opacity="0.58"/>
      <path d="M${cx},${cy} Q${mx.toFixed(1)},${my.toFixed(1)} ${h.doorX.toFixed(1)},${h.doorY.toFixed(1)}" fill="none" stroke="#e2d299" stroke-width="12" stroke-linecap="round" opacity="0.45"/>`;
  }).join("");
  return `<svg viewBox="0 0 1600 900" class="world-paths-svg" aria-hidden="true">${paths}</svg>`;
}

// Overscanned 16:9 Feign green meadow + trees + fences + stones + circular dirt plaza + left cliff bridge & waterfall
export function villageScenerySvg(uid = "stage") {
  const mId = `meadowGrad-${uid}`;
  const pId = `plazaGrad-${uid}`;
  const rId = `riverGrad-${uid}`;
  const tree = (x, y, s = 1, pine = false) => pine
    ? `<g transform="translate(${x},${y}) scale(${s})">
        <ellipse cx="0" cy="34" rx="22" ry="7" fill="rgba(16,30,12,0.22)"/>
        <rect x="-5" y="16" width="10" height="20" rx="3" fill="#7c4e28" stroke="#1f2818" stroke-width="2.2"/>
        <polygon points="0,-32 -28,12 28,12" fill="#3a8a32" stroke="#1f2818" stroke-width="2.4" stroke-linejoin="round"/>
        <polygon points="0,-46 -22,-8 22,-8" fill="#4aa13e" stroke="#1f2818" stroke-width="2.4" stroke-linejoin="round"/>
      </g>`
    : `<g transform="translate(${x},${y}) scale(${s})">
        <ellipse cx="0" cy="32" rx="24" ry="8" fill="rgba(16,30,12,0.22)"/>
        <rect x="-5" y="12" width="10" height="20" rx="3" fill="#7c4e28" stroke="#1f2818" stroke-width="2.2"/>
        <circle cx="-12" cy="-2" r="18" fill="#469636" stroke="#1f2818" stroke-width="2.4"/>
        <circle cx="13" cy="0" r="17" fill="#3d872f" stroke="#1f2818" stroke-width="2.4"/>
        <circle cx="0" cy="-14" r="21" fill="#54ab3f" stroke="#1f2818" stroke-width="2.4"/>
      </g>`;
  const fence = (x, y, rot = 0) => `
    <g transform="translate(${x},${y}) rotate(${rot})">
      <rect x="-36" y="-8" width="72" height="5" rx="2" fill="#a26c3b" stroke="#2c1c0f" stroke-width="2"/>
      <rect x="-36" y="4" width="72" height="5" rx="2" fill="#945f32" stroke="#2c1c0f" stroke-width="2"/>
      <rect x="-30" y="-14" width="8" height="30" rx="3" fill="#b47c48" stroke="#2c1c0f" stroke-width="2"/>
      <rect x="-4" y="-14" width="8" height="30" rx="3" fill="#b47c48" stroke="#2c1c0f" stroke-width="2"/>
      <rect x="22" y="-14" width="8" height="30" rx="3" fill="#b47c48" stroke="#2c1c0f" stroke-width="2"/>
    </g>`;
  const rock = (x, y, s = 1) => `
    <g transform="translate(${x},${y}) scale(${s})">
      <ellipse cx="0" cy="8" rx="18" ry="6" fill="rgba(16,28,14,0.2)"/>
      <path d="M-16 6c-2-10 6-18 17-18 12 0 18 8 15 18z" fill="#929d94" stroke="#28312a" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M-9 -6c3-3 8-4 12-2" fill="none" stroke="#b9c3bb" stroke-width="2.4" stroke-linecap="round"/>
    </g>`;

  return `<svg viewBox="-240 -180 2080 1260" preserveAspectRatio="xMidYMid slice" class="village-scenery-svg" aria-hidden="true">
    <defs>
      <radialGradient id="${mId}" cx="50%" cy="50%" r="68%">
        <stop offset="0%" stop-color="#8ec741"/>
        <stop offset="65%" stop-color="#7eb939"/>
        <stop offset="100%" stop-color="#69a22d"/>
      </radialGradient>
      <radialGradient id="${pId}" cx="50%" cy="48%" r="54%">
        <stop offset="0%" stop-color="#e3d598"/>
        <stop offset="76%" stop-color="#d4c481"/>
        <stop offset="100%" stop-color="#bfa864"/>
      </radialGradient>
      <linearGradient id="${rId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#64d2ef"/>
        <stop offset="55%" stop-color="#48b9de"/>
        <stop offset="100%" stop-color="#359ec4"/>
      </linearGradient>
    </defs>

    <!-- Overscanned sunlit grass meadow -->
    <rect x="-240" y="-180" width="2080" height="1260" fill="url(#${mId})"/>

    <!-- Subtle meadow contour patches -->
    <ellipse cx="380" cy="240" rx="220" ry="120" fill="#88c13d" opacity="0.5"/>
    <ellipse cx="1220" cy="680" rx="260" ry="150" fill="#70ac30" opacity="0.45"/>
    <ellipse cx="1180" cy="210" rx="210" ry="110" fill="#8bc340" opacity="0.45"/>

    <!-- Left rocky ravine, river and glowing waterfall (extended vertically for overscan) -->
    <path d="M-240 -180h495l-38 325-55 88-18 140-40 165-118 202-226 140z" fill="#5b6b5d" opacity="0.9"/>
    <path d="M-240 -180h430l-28 345-42 95-24 145-40 160-96 205-200 110z" fill="url(#${rId})"/>
    <path d="M84 360c24 12 44 26 42 54-22 10-44 6-66-6z" fill="#e6fbff" opacity="0.82"/>
    <path d="M62 390c20 8 38 16 40 36" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
    <g transform="translate(88,242) rotate(-14)">
      <rect x="0" y="0" width="96" height="44" rx="5" fill="#9a6437" stroke="#3b2310" stroke-width="3"/>
      <path d="M18 0v44M38 0v44M58 0v44M78 0v44" stroke="#6c421e" stroke-width="2.5"/>
    </g>

    <!-- Perimeter Feign cartoon trees, fences & boulders -->
    ${tree(260, 75, 0.95, true)}
    ${tree(1420, 88, 1.05, false)}
    ${tree(1525, 250, 0.9, true)}
    ${tree(1535, 620, 1.0, false)}
    ${tree(1390, 825, 1.05, true)}
    ${tree(255, 815, 0.95, false)}
    ${tree(175, 665, 0.9, true)}
    ${tree(795, -55, 1.05, true)}
    ${tree(1120, -45, 0.92, false)}
    ${tree(480, -50, 0.95, false)}
    ${tree(1690, 440, 1.1, true)}
    ${tree(800, 960, 1.0, false)}

    ${fence(360, 56, -8)}
    ${fence(1245, 62, 7)}
    ${fence(1475, 450, 86)}
    ${fence(1215, 855, -6)}
    ${fence(395, 855, 5)}

    ${rock(310, 185, 0.85)}
    ${rock(1340, 165, 0.95)}
    ${rock(1450, 710, 0.9)}
    ${rock(225, 540, 0.8)}
    ${rock(610, 845, 0.75)}

    <!-- Center circular dirt plaza (800, 465) -->
    <ellipse cx="800" cy="465" rx="196" ry="132" fill="url(#${pId})" stroke="#b39a58" stroke-width="6"/>
    <ellipse cx="800" cy="463" rx="170" ry="110" fill="none" stroke="#ebdfad" stroke-width="3" opacity="0.52"/>

    <!-- Decorative grass tufts & wildflower dots -->
    <g fill="#5b9122" opacity="0.65">
      <ellipse cx="520" cy="290" rx="18" ry="8"/>
      <ellipse cx="1090" cy="310" rx="22" ry="9"/>
      <ellipse cx="1110" cy="610" rx="20" ry="8"/>
      <ellipse cx="480" cy="610" rx="16" ry="7"/>
    </g>
    <g fill="#fff8d6" opacity="0.82">
      <circle cx="430" cy="180" r="4"/>
      <circle cx="445" cy="192" r="3"/>
      <circle cx="1290" cy="340" r="4"/>
      <circle cx="1310" cy="352" r="3"/>
      <circle cx="330" cy="720" r="4"/>
      <circle cx="1180" cy="760" r="4"/>
      <circle cx="965" cy="175" r="3.5"/>
      <circle cx="620" cy="740" r="3.5"/>
    </g>
  </svg>`;
}
