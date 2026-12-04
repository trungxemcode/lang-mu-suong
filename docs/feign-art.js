const INK = "#26201c";

const roleArt = {
  doctor: `
    <rect x="7" y="14" width="34" height="24" rx="5" fill="#f8fafc" stroke="${INK}" stroke-width="2.6"/>
    <path d="M18 14V10a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M24 19v14M17 26h14" stroke="#ef4444" stroke-width="5" stroke-linecap="round"/>
  `,
  mad: `
    <ellipse cx="24" cy="25" rx="16" ry="15" fill="#fef3c7" stroke="${INK}" stroke-width="2.6"/>
    <circle cx="17" cy="21" r="5.5" fill="#fff" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="31" cy="20" r="6.2" fill="#fff" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="15.5" cy="22.5" r="2.2" fill="${INK}"/>
    <circle cx="33" cy="18.5" r="2.5" fill="${INK}"/>
    <path d="M16 32c3 3.5 13 3.5 16 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M22 33.5c0 4 5 4 5 0" fill="#fb7185" stroke="${INK}" stroke-width="1.8"/>
  `,
  police: `
    <path d="M24 6l14 6v12c0 10-6.5 15.5-14 18-7.5-2.5-14-8-14-18V12Z" fill="#3b82f6" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M24 11l9.5 4v8.5c0 6.8-4.2 10.7-9.5 12.7-5.3-2-9.5-5.9-9.5-12.7V15Z" fill="#93c5fd" stroke="${INK}" stroke-width="1.8"/>
    <polygon points="24,15 26.2,19.8 31.4,20.3 27.4,23.8 28.6,28.8 24,26.1 19.4,28.8 20.6,23.8 16.6,20.3 21.8,19.8" fill="#fde047" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
  `,
  lookout: `
    <path d="M5 24c5.5-9.5 12-13.5 19-13.5S37.5 14.5 43 24c-5.5 9.5-12 13.5-19 13.5S10.5 33.5 5 24Z" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="24" cy="24" r="8.2" fill="#06b6d4" stroke="${INK}" stroke-width="2.2"/>
    <circle cx="24" cy="24" r="3.8" fill="${INK}"/>
    <circle cx="27" cy="21" r="2.1" fill="#fff"/>
  `,
  investigator: `
    <rect x="6" y="14" width="36" height="25" rx="6" fill="#475569" stroke="${INK}" stroke-width="2.6"/>
    <path d="M16 14l2.8-5h10.4l2.8 5" fill="#64748b" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="24" cy="26.5" r="8.5" fill="#bae6fd" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="24" cy="26.5" r="4.2" fill="#0284c7" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="35.5" cy="19.5" r="2.2" fill="#fde047"/>
  `,
  tracker: `
    <g transform="rotate(-14 16 26)">
      <ellipse cx="15" cy="24" rx="5.2" ry="7.8" fill="#14b8a6" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="16" cy="36" rx="4" ry="4.2" fill="#14b8a6" stroke="${INK}" stroke-width="2.4"/>
    </g>
    <g transform="rotate(12 32 22)">
      <ellipse cx="32" cy="16" rx="5.2" ry="7.8" fill="#2dd4bf" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="31" cy="28" rx="4" ry="4.2" fill="#2dd4bf" stroke="${INK}" stroke-width="2.4"/>
    </g>
  `,
  trapper: `
    <ellipse cx="24" cy="30" rx="16.5" ry="9" fill="#94a3b8" stroke="${INK}" stroke-width="2.6"/>
    <path d="M10 28l4.5-9 4.5 7 5-8 5 8 4.5-7L38 28" fill="#e2e8f0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <circle cx="24" cy="30" r="4.5" fill="#f97316" stroke="${INK}" stroke-width="2.2"/>
  `,
  snitch: `
    <path d="M10 26c0-4 3-7 7-7h12l7-5v24l-7-5H17c-4 0-7-3-7-7Z" fill="#fde047" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="19" cy="26" r="3" fill="#fff" stroke="${INK}" stroke-width="1.8"/>
    <path d="M39 18l4-3M40 26h5M39 34l4 3" stroke="#f97316" stroke-width="2.6" stroke-linecap="round"/>
  `,
  provoker: `
    <path d="M8 21h9l15-9v24l-15-9H8z" fill="#fb923c" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M12 27l2.5 10h4.5l-2-10" fill="#fed7aa" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M36 18c3.5 3.2 3.5 8.8 0 12M40 14c5 5 5 15 0 20" fill="none" stroke="#ef4444" stroke-width="2.6" stroke-linecap="round"/>
  `,
  cleaner: `
    <path d="M34 8L20 26" stroke="#b45309" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M15 24l10 8-8 10c-4-1.5-8-5-10-9z" fill="#fde047" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M13 31l3 5M17 34l2.5 4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M35 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" fill="#e2e8f0" stroke="${INK}" stroke-width="1.6"/>
  `,
  blamer: `
    <path d="M10 17c4-4 24-4 28 0v8c0 9-6 15-14 17-8-2-14-8-14-17Z" fill="#f43f5e" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M15 21l5 2M33 21l-5 2" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M15 29c2.5-2.5 6-2 9 0 3-2 6.5-2.5 9 0-2 5-5.5 8-9 8s-7-3-9-8Z" fill="#1e1b18" stroke="${INK}" stroke-width="1.8"/>
  `,
  survivor: `
    <path d="M24 7l15 6.5v12c0 9.5-6.2 15.2-15 17.5-8.8-2.3-15-8-15-17.5v-12Z" fill="#0ea5e9" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M24 7v36M9 21h30" stroke="#bae6fd" stroke-width="2.6"/>
    <path d="M24 7l15 6.5v12c0 9.5-6.2 15.2-15 17.5-8.8-2.3-15-8-15-17.5v-12Z" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  `,
  serial: `
    <path d="M37 9c-3 10-9 17-16 21l-5-5c4-7 11-13 21-16Z" fill="#e2e8f0" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M14 23l11 11M11 37l6-6" stroke="#b45309" stroke-width="4" stroke-linecap="round"/>
    <circle cx="35" cy="27" r="3" fill="#ef4444"/>
    <path d="M35 23c2 2.5 3 4 0 6.5-3-2.5-2-4 0-6.5Z" fill="#ef4444"/>
  `,
  thief: `
    <circle cx="16" cy="24" r="8" fill="none" stroke="#eab308" stroke-width="3.6"/>
    <circle cx="16" cy="24" r="8" fill="none" stroke="${INK}" stroke-width="1.5"/>
    <path d="M23 24h18v6M34 24v5" fill="none" stroke="#eab308" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24 24h17" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
  `,
  sorcerer: `
    <rect x="9" y="10" width="26" height="30" rx="4" fill="#6366f1" stroke="${INK}" stroke-width="2.6"/>
    <path d="M14 10v30" stroke="#a5b4fc" stroke-width="2.5"/>
    <polygon points="27,13 19,26 25,26 22,37 33,22 26,22" fill="#fde047" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  haunter: `
    <rect x="17" y="21" width="14" height="20" rx="3" fill="#f3e8ff" stroke="${INK}" stroke-width="2.5"/>
    <path d="M24 7c4.5 5 5 9 0 12.5-5-3.5-4.5-7.5 0-12.5Z" fill="#c084fc" stroke="${INK}" stroke-width="2"/>
    <circle cx="24" cy="14" r="2" fill="#fde047"/>
    <path d="M17 28c3 2 5-1 7 1s4-1 7 0" fill="none" stroke="#c084fc" stroke-width="2"/>
  `,
  cleaned: `
    <circle cx="24" cy="24" r="16" fill="#fef08a" stroke="${INK}" stroke-width="2.6"/>
    <path d="M19 18.5c0-3 2.3-5 5.2-5 3 0 5.3 1.8 5.3 4.5 0 2.7-2.2 3.8-4.5 5-1 .6-1.2 1.2-1.2 2.5" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="23.8" cy="32.5" r="2.2" fill="${INK}"/>
  `,
  strike: `
    <circle cx="24" cy="20" r="11" fill="#f8fafc" stroke="${INK}" stroke-width="2.5"/>
    <rect x="18" y="27" width="12" height="7" rx="2" fill="#f8fafc" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="19.5" cy="20" r="2.6" fill="${INK}"/>
    <circle cx="28.5" cy="20" r="2.6" fill="${INK}"/>
    <path d="M10 38l28-10M10 28l28 10" stroke="#ef4444" stroke-width="3.4" stroke-linecap="round"/>
  `,
  heal: `
    <circle cx="24" cy="24" r="16" fill="#dcfce7" stroke="${INK}" stroke-width="2.6"/>
    <path d="M24 14v20M14 24h20" stroke="#16a34a" stroke-width="5.5" stroke-linecap="round"/>
  `,
  blocked: `
    <path d="M16 21v-5a8 8 0 0 1 16 0v5" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
    <rect x="11" y="21" width="26" height="19" rx="5" fill="#60a5fa" stroke="${INK}" stroke-width="2.6"/>
    <circle cx="24" cy="30" r="3" fill="${INK}"/>
  `,
  caught: `
    <ellipse cx="24" cy="28" rx="15" ry="9" fill="#fb923c" stroke="${INK}" stroke-width="2.6"/>
    <path d="M11 26l4-8 4 6 5-7 5 7 4-6 4 8" fill="#fed7aa" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
  `,
  visitor: `
    <path d="M16 14h16l3 18H13Z" fill="#fde047" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M20 14v-4h8v4" fill="none" stroke="${INK}" stroke-width="2.5"/>
  `,
  transfer: `
    <path d="M12 18h20l-5-5M36 30H16l5 5" fill="none" stroke="#a855f7" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  village: `
    <path d="M10 23l14-12 14 12v15H10Z" fill="#fde68a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <rect x="20" y="27" width="8" height="11" rx="2" fill="#92400e" stroke="${INK}" stroke-width="2"/>
  `
};
roleArt.keeper = roleArt.doctor;
roleArt.courier = roleArt.snitch;
roleArt.shade = roleArt.strike;
roleArt.serial = roleArt.serial;
roleArt["night-death"] = roleArt.strike;
roleArt["vote-exile"] = roleArt.strike;

export function roleIconSvg(roleKey, className = "role-svg") {
  const body = roleArt[roleKey] ?? roleArt.cleaned;
  return `<svg class="${className}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
}

const hudArt = {
  sun: `
    <circle cx="16" cy="16" r="6.5" fill="#fde047" stroke="${INK}" stroke-width="2.2"/>
    <path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M25.2 6.8l-2.8 2.8M9.6 22.4l-2.8 2.8" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>
  `,
  moon: `
    <path d="M21 6.5a10.5 10.5 0 1 0 5.5 18.6A9 9 0 0 1 21 6.5Z" fill="#fef08a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="24" cy="9" r="1.5" fill="#fff"/>
  `,
  hourglass: `
    <path d="M9 5h14M9 27h14M11 5c0 6.5 5 8.5 5 11s-5 4.5-5 11M21 5c0 6.5-5 8.5-5 11s5 4.5 5 11" fill="#fde68a" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  podium: `
    <path d="M8 14h16l-2 13H10Z" fill="#fb923c" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M6 14h20M14 9v5M18 9v5" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  `,
  skull: `
    <circle cx="16" cy="14" r="8.5" fill="#f8fafc" stroke="${INK}" stroke-width="2.2"/>
    <rect x="11.5" y="19.5" width="9" height="5.5" rx="2" fill="#f8fafc" stroke="${INK}" stroke-width="2"/>
    <circle cx="13" cy="14" r="2" fill="${INK}"/>
    <circle cx="19" cy="14" r="2" fill="${INK}"/>
  `,
  crown: `
    <path d="M5 23l3-12 8 6 8-6 3 12Z" fill="#fde047" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
  `,
  check: `
    <circle cx="16" cy="16" r="12" fill="#22c55e" stroke="${INK}" stroke-width="2.2"/>
    <path d="M10.5 16.5l3.8 3.8 7.4-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  cross: `
    <circle cx="16" cy="16" r="12" fill="#ef4444" stroke="${INK}" stroke-width="2.2"/>
    <path d="M11.5 11.5l9 9M20.5 11.5l-9 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  `,
  question: `
    <circle cx="16" cy="16" r="12" fill="#facc15" stroke="${INK}" stroke-width="2.2"/>
    <path d="M13.2 12.6c0-1.8 1.4-3 3-3 1.7 0 3 1 3 2.6 0 1.6-1.4 2.2-2.7 3-.6.4-.8.8-.8 1.6" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="15.7" cy="21" r="1.5" fill="${INK}"/>
  `,
  arrow: `
    <path d="M5 16h18M17 10l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  "sound-on": `
    <path d="M5 12h5l7-6v20l-7-6H5Z" fill="#26201c" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M21 11c2.4 2.8 2.4 7.2 0 10M24.5 7.5c4.2 4.8 4.2 12.2 0 17" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
  `,
  "sound-off": `
    <path d="M5 12h5l7-6v20l-7-6H5Z" fill="#64748b" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M21 12l7 8M28 12l-7 8" fill="none" stroke="#ef4444" stroke-width="2.6" stroke-linecap="round"/>
  `,
  chat: `
    <path d="M5 7h22a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H14l-6 4v-4H5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z" fill="#fff" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
    <circle cx="11" cy="16" r="1.8" fill="${INK}"/><circle cx="16" cy="16" r="1.8" fill="${INK}"/><circle cx="21" cy="16" r="1.8" fill="${INK}"/>
  `,
  step: `
    <polygon points="5,7 16,16 5,25" fill="#26201c" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="16,7 27,16 16,25" fill="#26201c" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  `,
  leave: `
    <path d="M14 5H7a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h7" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M12 16h14M21 10l6 6-6 6" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  `,
  "card-back": `
    <rect x="3" y="3" width="26" height="26" rx="6" fill="#283655" stroke="${INK}" stroke-width="2.2"/>
    <rect x="6.5" y="6.5" width="19" height="19" rx="3.5" fill="none" stroke="#ffce6d" stroke-width="1.8" stroke-dasharray="3 2"/>
    <path d="M13 13.2c0-1.9 1.4-3.1 3.1-3.1 1.7 0 3 1.1 3 2.7 0 1.6-1.4 2.3-2.6 3-.6.4-.8.8-.8 1.6" fill="none" stroke="#ffce6d" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="15.8" cy="21.4" r="1.5" fill="#ffce6d"/>
  `
};

export function hudIconSvg(kind, className = "hud-svg") {
  const body = hudArt[kind] ?? hudArt.sun;
  return `<svg class="${className}" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
}

const accessories = [
  "",
  `<path d="M14 14c2-4 14-5 19-1 2 2 1 5-2 5H15c-2 0-2-2-1-4Z" fill="#1e293b" stroke="${INK}" stroke-width="2"/>`,
  `<path d="M16 14l4 3 4-3-1 5h-6Z" fill="#f472b6" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
  `<rect x="13" y="21" width="7" height="5" rx="2" fill="none" stroke="${INK}" stroke-width="1.8"/><rect x="22" y="21" width="7" height="5" rx="2" fill="none" stroke="${INK}" stroke-width="1.8"/><path d="M20 23h2" stroke="${INK}" stroke-width="1.8"/>`,
  `<path d="M22 13V7M22 9c3-3 6-2 6 1-2 1-4 1-6-1Z" fill="#4ade80" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>`,
  `<path d="M12 18c4-3 16-3 20 0v3H12Z" fill="#ef4444" stroke="${INK}" stroke-width="1.8"/>`,
  `<path d="M13 15c2-6 14-6 16 0Z" fill="#fbbf24" stroke="${INK}" stroke-width="2"/>`,
  `<path d="M15 15l7-8 7 8Z" fill="#8b5cf6" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
];

export function beanSpriteSvg(color = "#ef4444", { dead = false, seatIndex = 0, className = "bean-svg" } = {}) {
  const hat = dead ? "" : accessories[seatIndex % accessories.length];
  if (dead) {
    return `<svg class="${className} is-dead" viewBox="0 0 56 40" aria-hidden="true">
      <ellipse cx="28" cy="33" rx="20" ry="4.5" fill="#0f172a44"/>
      <g transform="rotate(-84 27 22)">
        <rect x="15" y="7" width="22" height="32" rx="11" fill="${color}" stroke="${INK}" stroke-width="2.8"/>
        <path d="M22 14l5 5M27 14l-5 5M22 23l5 5M27 23l-5 5" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      </g>
    </svg>`;
  }
  return `<svg class="${className}" viewBox="0 0 44 54" aria-hidden="true">
    <ellipse cx="22" cy="49" rx="12" ry="3.6" fill="#0f172a40"/>
    <ellipse class="bean-foot bean-foot-l" cx="16" cy="44.5" rx="4.2" ry="3.2" fill="${color}" stroke="${INK}" stroke-width="2.3"/>
    <ellipse class="bean-foot bean-foot-r" cx="28" cy="44.5" rx="4.2" ry="3.2" fill="${color}" stroke="${INK}" stroke-width="2.3"/>
    <rect x="10" y="13" width="24" height="32" rx="12" fill="${color}" stroke="${INK}" stroke-width="2.8"/>
    <path d="M15 19c1.5-2.5 4-3.5 6.5-3.5" fill="none" stroke="#ffffff66" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="18.5" cy="23.5" r="2.2" fill="${INK}"/>
    <circle cx="27" cy="23.5" r="2.2" fill="${INK}"/>
    <circle cx="19.1" cy="22.8" r=".7" fill="#fff"/>
    <circle cx="27.6" cy="22.8" r=".7" fill="#fff"/>
    ${hat}
  </svg>`;
}

export function houseSvg() {
  return `<svg class="house-svg" viewBox="0 0 120 96" aria-hidden="true">
    <ellipse class="house-shadow" cx="60" cy="88" rx="48" ry="7" fill="#0f172a42"/>
    <rect class="house-wall" x="18" y="40" width="84" height="46" rx="5" fill="#f3dcb8" stroke="${INK}" stroke-width="3.2"/>
    <rect class="house-trim" x="18" y="79" width="84" height="7" rx="2" fill="#d8b989" stroke="${INK}" stroke-width="2.4"/>
    <polygon class="house-roof" points="60,8 8,44 112,44" fill="#9a5c3a" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
    <polygon points="60,13 17,41 103,41" fill="#b46e48"/>
    <rect class="house-window" x="28" y="51" width="21" height="17" rx="3" fill="#bae6fd" stroke="${INK}" stroke-width="2.5"/>
    <path d="M38.5 51v17M28 59.5h21" stroke="${INK}" stroke-width="1.8"/>
    <path class="house-door-void" d="M64 86V56a12 12 0 0 1 24 0v30Z" fill="#1e1916" stroke="${INK}" stroke-width="2.6"/>
    <path class="house-door-leaf house-door" d="M64 86V56a12 12 0 0 1 24 0v30Z" fill="#7c4728" stroke="${INK}" stroke-width="2.6"/>
    <circle class="house-knob" cx="82" cy="72" r="2.1" fill="#fde047"/>
  </svg>`;
}

export function villageScenerySvg() {
  return `<svg class="scenery-svg" viewBox="0 0 1200 760" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="plaza-dirt" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="#e9cf96"/>
        <stop offset="78%" stop-color="#dec082"/>
        <stop offset="100%" stop-color="#c9a867"/>
      </radialGradient>
      <linearGradient id="waterfall-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#7dd3fc"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <rect class="meadow-base" width="1200" height="760" fill="#7cc54b"/>
    <ellipse cx="220" cy="180" rx="280" ry="180" fill="#86cf54"/>
    <ellipse cx="990" cy="610" rx="310" ry="190" fill="#86cf54"/>
    <ellipse cx="600" cy="390" rx="285" ry="205" fill="#6ab23e" opacity=".45"/>
    <ellipse cx="600" cy="390" rx="248" ry="178" fill="url(#plaza-dirt)" stroke="#a3864d" stroke-width="4" stroke-dasharray="18 10"/>
    <!-- Left waterfall, stream & wooden bridge -->
    <g class="scenery-water">
      <path d="M-20 265 C55 265, 80 330, 62 415 C45 500, 12 610, -25 740 L-60 740 L-60 265 Z" fill="#38bdf8" stroke="#1e6f9f" stroke-width="4"/>
      <rect x="-10" y="210" width="96" height="92" rx="18" fill="#64748b" stroke="${INK}" stroke-width="4"/>
      <rect x="8" y="232" width="58" height="76" rx="10" fill="url(#waterfall-grad)"/>
      <path d="M24 242v54M42 238v60M54 246v48" stroke="#e0f2fe" stroke-width="3" stroke-linecap="round"/>
      <rect x="14" y="422" width="66" height="26" rx="5" fill="#92542b" stroke="${INK}" stroke-width="3.2"/>
      <path d="M27 422v26M42 422v26M57 422v26" stroke="${INK}" stroke-width="2"/>
    </g>
    <!-- Trees & bushes around corners -->
    <g class="scenery-flora" stroke="${INK}" stroke-width="3.5">
      <g transform="translate(88,108)"><rect x="-8" y="18" width="16" height="28" rx="4" fill="#8b5a2b"/><circle cx="0" cy="0" r="32" fill="#4aa438"/><circle cx="-18" cy="10" r="20" fill="#59b942"/><circle cx="18" cy="12" r="20" fill="#3e8f2f"/></g>
      <g transform="translate(1110,122)"><rect x="-8" y="18" width="16" height="28" rx="4" fill="#8b5a2b"/><circle cx="0" cy="0" r="34" fill="#4aa438"/><circle cx="-18" cy="12" r="21" fill="#59b942"/></g>
      <g transform="translate(1095,648)"><rect x="-8" y="18" width="16" height="28" rx="4" fill="#8b5a2b"/><circle cx="0" cy="0" r="32" fill="#4aa438"/><circle cx="16" cy="10" r="20" fill="#59b942"/></g>
      <g transform="translate(105,650)"><rect x="-7" y="16" width="14" height="24" rx="4" fill="#8b5a2b"/><circle cx="0" cy="0" r="28" fill="#4aa438"/></g>
      <ellipse cx="215" cy="92" rx="22" ry="14" fill="#54b440"/><ellipse cx="985" cy="96" rx="24" ry="15" fill="#54b440"/>
      <ellipse cx="975" cy="680" rx="26" ry="14" fill="#54b440"/><ellipse cx="220" cy="680" rx="22" ry="13" fill="#54b440"/>
    </g>
    <!-- Nocturnal stars & fireflies -->
    <g class="scenery-night-layer">
      <rect width="1200" height="760" fill="#0b1736" opacity=".54"/>
      <circle cx="140" cy="68" r="2.2" fill="#fef08a"/><circle cx="310" cy="48" r="1.8" fill="#fff"/>
      <circle cx="885" cy="54" r="2.4" fill="#fef08a"/><circle cx="1040" cy="78" r="1.8" fill="#fff"/>
      <circle cx="165" cy="560" r="3" fill="#fde047" opacity=".75"/><circle cx="1030" cy="520" r="3" fill="#fde047" opacity=".75"/>
      <circle cx="370" cy="685" r="2.6" fill="#7dd3fc" opacity=".8"/><circle cx="840" cy="690" r="2.6" fill="#fde047" opacity=".75"/>
    </g>
  </svg>`;
}
