// UI 用のインラインSVGアイコン。ゲーム内の絵柄に合わせて、太い墨色のふちどり＋ベタ塗り。
const K = '#2a1d2e';
const S = `stroke="${K}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (body: string) => `<svg viewBox="0 0 32 32" width="100%" height="100%">${body}</svg>`;

export const ICONS = {
  gold: svg(
    `<circle cx="16" cy="16.5" r="12" fill="#ffc93c" ${S}/><circle cx="16" cy="16.5" r="8" fill="none" stroke="#c98a12" stroke-width="2"/>` +
      `<path d="M12.5 19.5 L16 11.5 L19.5 19.5 Z" fill="#e0a21c"/><path d="M9 11 Q11 7.5 15 7" fill="none" stroke="#fff6c8" stroke-width="2" stroke-linecap="round"/>`,
  ),
  food: svg(
    `<path d="M20 6 C27 6 28 15 22 19 L14 25 C11 27 6 24 7.5 20 L12 11 C14 7 17 6 20 6 Z" fill="#d0683a" ${S}/>` +
      `<path d="M15 10 C17 8.5 20 8.5 22 9.5" fill="none" stroke="#f3a27a" stroke-width="2.2" stroke-linecap="round"/>` +
      `<path d="M9 23 L5 27" stroke="${K}" stroke-width="5.5" stroke-linecap="round"/><path d="M9 23 L5 27" stroke="#fff4e0" stroke-width="2.6" stroke-linecap="round"/>` +
      `<circle cx="4.5" cy="25" r="2.4" fill="#fff4e0" ${S}/><circle cx="7" cy="28.2" r="2.4" fill="#fff4e0" ${S}/>`,
  ),
  mat: svg(
    `<rect x="5" y="8" width="22" height="18" rx="2.5" fill="#c98a4a" ${S}/>` +
      `<path d="M5 14 H27 M5 20 H27" stroke="${K}" stroke-width="1.8"/><path d="M7 25 L25 9" stroke="#8a5428" stroke-width="2.6"/>` +
      `<path d="M8 11 H14" stroke="#f0c48a" stroke-width="2" stroke-linecap="round"/>`,
  ),
  rep: svg(`<path d="M16 3.5 L19.6 11.3 L28 12.2 L21.7 17.9 L23.5 26.3 L16 22 L8.5 26.3 L10.3 17.9 L4 12.2 L12.4 11.3 Z" fill="#ffd447" ${S}/><path d="M12 13 L14.5 12.6" stroke="#fff6c8" stroke-width="2" stroke-linecap="round"/>`),
  star: svg(`<path d="M16 3.5 L19.6 11.3 L28 12.2 L21.7 17.9 L23.5 26.3 L16 22 L8.5 26.3 L10.3 17.9 L4 12.2 L12.4 11.3 Z" fill="currentColor" ${S}/>`),
  mana: svg(
    `<path d="M16 3 L25 12 L16 29 L7 12 Z" fill="#8f6af0" ${S}/><path d="M7 12 H25 M16 3 L12 12 L16 29 L20 12 Z" fill="none" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M12 12 L16 3 L16 12 Z" fill="#c8b4ff"/>`,
  ),
  hp: svg(`<path d="M16 27 C6 20 3.5 14.5 5 10.5 C6.7 6 12.5 5.5 16 10 C19.5 5.5 25.3 6 27 10.5 C28.5 14.5 26 20 16 27 Z" fill="#ff4a5a" ${S}/><path d="M9 11 Q10 8.8 12.3 8.6" fill="none" stroke="#ffb8c0" stroke-width="2" stroke-linecap="round"/>`),
  heart: svg(`<path d="M16 27 C6 20 3.5 14.5 5 10.5 C6.7 6 12.5 5.5 16 10 C19.5 5.5 25.3 6 27 10.5 C28.5 14.5 26 20 16 27 Z" fill="#ff6a9a" ${S}/>`),
  clock: svg(`<circle cx="16" cy="16" r="12" fill="#fff6e0" ${S}/><path d="M16 9 V16 L21 19" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`),
  sun: svg(
    `<g stroke="${K}" stroke-width="2.4" stroke-linecap="round"><path d="M16 2.5V6.5M16 25.5V29.5M2.5 16H6.5M25.5 16H29.5M6.5 6.5L9.3 9.3M22.7 22.7L25.5 25.5M6.5 25.5L9.3 22.7M22.7 9.3L25.5 6.5"/></g>` +
      `<circle cx="16" cy="16" r="7.5" fill="#ffc93c" ${S}/>`,
  ),
  moon: svg(`<path d="M20 4 A12 12 0 1 0 28 22 A10 10 0 0 1 20 4 Z" fill="#ffe9a8" ${S}/>`),
  raid: svg(
    `<path d="M6 4 L22 20 L20 22 L4 6 Z" fill="#dfe6f0" ${S}/><path d="M26 4 L10 20 L12 22 L28 6 Z" fill="#dfe6f0" ${S}/>` +
      `<path d="M21 18 L25 22 M11 18 L7 22" stroke="#c9a03a" stroke-width="4" stroke-linecap="round"/><path d="M21 18 L25 22 M11 18 L7 22" stroke="${K}" stroke-width="1.2"/>` +
      `<circle cx="26.5" cy="26.5" r="2.6" fill="#c0303a" ${S}/><circle cx="5.5" cy="26.5" r="2.6" fill="#c0303a" ${S}/>`,
  ),
  pause: svg(`<rect x="8" y="6" width="6" height="20" rx="1.5" fill="#fff6e0" ${S}/><rect x="18" y="6" width="6" height="20" rx="1.5" fill="#fff6e0" ${S}/>`),
  play: svg(`<path d="M10 6 L25 16 L10 26 Z" fill="#fff6e0" ${S}/>`),
  ff: svg(`<path d="M4 7 L15 16 L4 25 Z" fill="#fff6e0" ${S}/><path d="M15 7 L26 16 L15 25 Z" fill="#fff6e0" ${S}/>`),
  fff: svg(`<path d="M2 8 L11 16 L2 24 Z" fill="#fff6e0" ${S}/><path d="M11 8 L20 16 L11 24 Z" fill="#fff6e0" ${S}/><path d="M20 8 L29 16 L20 24 Z" fill="#fff6e0" ${S}/>`),
  build: svg(
    `<path d="M17 13 L6 26" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M17 13 L6 26" stroke="#b77a45" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M12 9 L19 4 L28 13 L23 18 Z" fill="#9aa3b5" ${S}/><path d="M17 7 L25 15" stroke="#d7dde8" stroke-width="2" stroke-linecap="round"/>`,
  ),
  monster: svg(
    `<path d="M9 10 L6 3 L13 7.5 Z M23 10 L26 3 L19 7.5 Z" fill="#f1e6d0" ${S}/>` +
      `<path d="M4 22 C4 12 9 7 16 7 C23 7 28 12 28 22 C28 26 24 28 16 28 C8 28 4 26 4 22 Z" fill="#7cbd4a" ${S}/>` +
      `<circle cx="11.5" cy="17" r="2.4" fill="${K}"/><circle cx="20.5" cy="17" r="2.4" fill="${K}"/><path d="M12 22 Q16 25.5 20 22" fill="none" stroke="${K}" stroke-width="2" stroke-linecap="round"/>` +
      `<path d="M14 23 L15 25 L16 23" fill="#fff"/>`,
  ),
  hire: svg(
    `<rect x="6" y="4" width="20" height="25" rx="2" fill="#fff6e0" ${S}/><path d="M10 10 H22 M10 14.5 H22 M10 19 H17" stroke="${K}" stroke-width="2" stroke-linecap="round"/>` +
      `<circle cx="21.5" cy="23" r="4" fill="#e0413f" ${S}/><path d="M20 23 H23" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`,
  ),
  research: svg(
    `<path d="M12 4 H20 M13.5 4 V12 L6 25 C5 27 6.5 29 9 29 H23 C25.5 29 27 27 26 25 L18.5 12 V4" fill="#e8f4ff" ${S}/>` +
      `<path d="M9.5 20 H22.5 L25 25 C25.6 26.4 24.8 27.3 23 27.3 H9 C7.2 27.3 6.4 26.4 7 25 Z" fill="#7ae07a"/>` +
      `<circle cx="14" cy="23.5" r="1.6" fill="#e8ffe8"/><circle cx="19" cy="22" r="1.1" fill="#e8ffe8"/>`,
  ),
  trap: svg(
    `<rect x="3" y="21" width="26" height="6" rx="1.5" fill="#8a7a6a" ${S}/>` +
      `<path d="M5 21 L8 9 L11 21 M11 21 L14 6 L17 21 M17 21 L20 9 L23 21 M23 21 L26 12 L28.5 21" fill="#cfd6e2" ${S}/>`,
  ),
  log: svg(
    `<path d="M5 6 C9 4.5 13 4.5 16 7 C19 4.5 23 4.5 27 6 V26 C23 24.5 19 24.5 16 27 C13 24.5 9 24.5 5 26 Z" fill="#fff6e0" ${S}/>` +
      `<path d="M16 7 V27" stroke="${K}" stroke-width="2"/><path d="M8.5 11 H13 M8.5 15 H13 M19 11 H23.5 M19 15 H23.5" stroke="#b8a888" stroke-width="1.8" stroke-linecap="round"/>`,
  ),
  gear: svg(
    `<path d="M14 3 H18 L18.7 6.6 L21.6 7.8 L24.6 5.7 L27.3 8.4 L25.2 11.4 L26.4 14.3 L30 15 V19 L26.4 19.7 L25.2 22.6 L27.3 25.6 L24.6 28.3 L21.6 26.2 L18.7 27.4 L18 31 H14 L13.3 27.4 L10.4 26.2 L7.4 28.3 L4.7 25.6 L6.8 22.6 L5.6 19.7 L2 19 V15 L5.6 14.3 L6.8 11.4 L4.7 8.4 L7.4 5.7 L10.4 7.8 L13.3 6.6 Z" transform="translate(0,-1)" fill="#dfe3ea" ${S}/>` +
      `<circle cx="16" cy="16" r="4.5" fill="#6a6378" ${S}/>`,
  ),
  close: svg(`<path d="M8 8 L24 24 M24 8 L8 24" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`),
  fit: svg(`<path d="M5 12 V5 H12 M20 5 H27 V12 M27 20 V27 H20 M12 27 H5 V20" fill="none" stroke="#fff6e0" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  sword: svg(
    `<path d="M24.5 3.5 L28.5 3.5 L28.5 7.5 L14 22 L10 18 Z" fill="#e3e9f2" ${S}/><path d="M7 15 L17 25" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M7 15 L17 25" stroke="#c9a03a" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M10.5 21.5 L4 28" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M10.5 21.5 L4 28" stroke="#8a5a3a" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  shield: svg(`<path d="M16 3 L27 7 V15 C27 22 22 27 16 29.5 C10 27 5 22 5 15 V7 Z" fill="#4a8ad0" ${S}/><path d="M16 7 V26 M8.5 14 H23.5" stroke="#cfe2ff" stroke-width="2.4" stroke-linecap="round"/>`),
  skull: svg(
    `<path d="M5 15 C5 8 10 4 16 4 C22 4 27 8 27 15 C27 19 25 21 23 22 V27 H9 V22 C7 21 5 19 5 15 Z" fill="#f1e6d0" ${S}/>` +
      `<circle cx="11.5" cy="15" r="3.2" fill="${K}"/><circle cx="20.5" cy="15" r="3.2" fill="${K}"/><path d="M16 18.5 L14.5 21.5 H17.5 Z" fill="${K}"/><path d="M13 27 V24 M16 27 V24 M19 27 V24" stroke="${K}" stroke-width="1.6"/>`,
  ),
  check: svg(`<path d="M6 16.5 L13 23.5 L26 9" fill="none" stroke="${K}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 16.5 L13 23.5 L26 9" fill="none" stroke="#7ae07a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  lock: svg(`<path d="M10 14 V10 C10 6.5 12.5 4.5 16 4.5 C19.5 4.5 22 6.5 22 10 V14" fill="none" stroke="${K}" stroke-width="3"/><rect x="6" y="13.5" width="20" height="15" rx="3" fill="#ffc93c" ${S}/><circle cx="16" cy="20" r="2.2" fill="${K}"/><path d="M16 21 V24.5" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/>`),
  move: svg(`<path d="M4 16 H28 M16 4 V28" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/><path d="M16 2.5 L20.5 8 H11.5 Z M16 29.5 L11.5 24 H20.5 Z M2.5 16 L8 11.5 V20.5 Z M29.5 16 L24 20.5 V11.5 Z" fill="#ffc93c" ${S}/><rect x="12" y="12" width="8" height="8" rx="1.5" fill="#fff6e0" ${S}/>`),
  up: svg(`<path d="M16 4 L27 16 H20.5 V28 H11.5 V16 H5 Z" fill="#7ae07a" ${S}/>`),
  trash: svg(`<path d="M7 9 H25 L23 28 H9 Z" fill="#c8ccd6" ${S}/><path d="M5 8.5 H27 M12.5 8.5 V5 H19.5 V8.5" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 13 V24 M19 13 V24" stroke="${K}" stroke-width="1.8" stroke-linecap="round"/>`),
  users: svg(
    `<circle cx="11" cy="11" r="4.6" fill="#ffd8b0" ${S}/><path d="M3 26 C3 19.5 6.5 17 11 17 C15.5 17 19 19.5 19 26 Z" fill="#4aa8e8" ${S}/>` +
      `<circle cx="22" cy="12" r="4" fill="#ffd8b0" ${S}/><path d="M18.5 18 C19.5 17.4 20.7 17 22 17 C26 17 29 19.5 29 25 H20.5" fill="#f06a6a" ${S}/>`,
  ),
  bed: svg(`<rect x="3" y="16" width="26" height="7" rx="2" fill="#7a5cc0" ${S}/><rect x="5" y="11.5" width="8" height="5" rx="2" fill="#fff" ${S}/><path d="M4 23 V27 M28 23 V27" stroke="${K}" stroke-width="3" stroke-linecap="round"/><path d="M3 16 V8" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`),
  warn: svg(`<path d="M16 3.5 L29.5 27.5 H2.5 Z" fill="#ffc93c" ${S}/><path d="M16 11.5 V19" stroke="${K}" stroke-width="3.2" stroke-linecap="round"/><circle cx="16" cy="23.3" r="1.9" fill="${K}"/>`),
  thunder: svg(`<path d="M19 2.5 L7 18 H15 L12.5 29.5 L25.5 13 H17 Z" fill="#fff27a" ${S}/>`),
  roar: svg(
    `<path d="M6 12 H11 L18 6 V26 L11 20 H6 Z" fill="#ff8a5a" ${S}/>` +
      `<path d="M22 11 Q25 16 22 21 M25.5 8 Q30.5 16 25.5 24" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  summon: svg(`<ellipse cx="16" cy="22" rx="12" ry="5.5" fill="#c08aff" ${S}/><ellipse cx="16" cy="22" rx="7" ry="2.8" fill="#f0e0ff" stroke="${K}" stroke-width="1.4"/><path d="M11 18 V6 M16 17 V3 M21 18 V7" stroke="#c08aff" stroke-width="2.6" stroke-linecap="round"/><path d="M11 18 V6 M16 17 V3 M21 18 V7" stroke="${K}" stroke-width="0.9" stroke-linecap="round"/>`),
  sleep: svg(`<path d="M7 24 C3 24 2.5 18 6.5 17 C6.5 12 12.5 10 15 13.5 C17 9.5 24 10 24.5 15 C29 15 29.5 24 25 24 Z" fill="#dfe6ff" ${S}/><path d="M18 3.5 H24 L18 9.5 H24" fill="none" stroke="${K}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  inferno: svg(`<path d="M16 29 C8 29 5 23 7 17 C8.5 13 11 12 11 7 C14 9 15 11 15 14 C17 11 19 7 18 3 C23 7 27 13 26 20 C25.4 25 21.5 29 16 29 Z" fill="#ff7a2a" ${S}/><path d="M16 27 C12.5 27 11 24 12 21.5 C13 19.5 14.5 19.5 15 17 C17.5 19 20.5 21.5 20 24 C19.6 26 18 27 16 27 Z" fill="#ffe066"/>`),
  home: svg(`<path d="M4 15 L16 4.5 L28 15" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 13.5 V27 H25 V13.5 L16 6 Z" fill="#fff6e0" ${S}/><rect x="13" y="18" width="6" height="9" fill="#c98a4a" ${S}/>`),
  sound: svg(`<path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" fill="#fff6e0" ${S}/><path d="M21 11.5 Q24 16 21 20.5 M24.5 8 Q29.5 16 24.5 24" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`),
  mute: svg(`<path d="M5 12 H10 L17 6 V26 L10 20 H5 Z" fill="#fff6e0" ${S}/><path d="M21 12 L28 20 M28 12 L21 20" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>`),
  help: svg(`<circle cx="16" cy="16" r="12.5" fill="#4aa8e8" ${S}/><path d="M12 12.5 C12 9.5 14 8 16.3 8 C18.8 8 20.5 9.7 20.5 12 C20.5 15.5 16.3 15.5 16.3 19" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16.3" cy="23.5" r="2" fill="#fff"/>`),
  crown: svg(`<path d="M4 11 L10 17 L16 7 L22 17 L28 11 L26 25 H6 Z" fill="#ffc93c" ${S}/><circle cx="16" cy="19" r="2.4" fill="#e0413f" stroke="${K}" stroke-width="1.4"/><path d="M6 25 H26" stroke="${K}" stroke-width="2.4"/>`),
  door: svg(`<path d="M7 29 V6 C7 4.5 8 3.5 9.5 3.5 H22.5 C24 3.5 25 4.5 25 6 V29" fill="#b77a45" ${S}/><circle cx="20.5" cy="17" r="1.8" fill="#ffc93c" stroke="${K}" stroke-width="1.2"/><path d="M4 29 H28" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/>`),
  bolt: svg(`<path d="M19 2.5 L7 18 H15 L12.5 29.5 L25.5 13 H17 Z" fill="#ffc93c" ${S}/>`),
  food2: svg(`<path d="M4 15 H28 C28 22 23 27 16 27 C9 27 4 22 4 15 Z" fill="#fff6e0" ${S}/><path d="M9 14 C9 10 12 9 14 11 C15 7 20 7 21 11 C23 10 25 12 24 14" fill="#e86a3a" ${S}/>`),
  arrowR: svg(`<path d="M6 16 H24 M17 8.5 L25 16 L17 23.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`),
  cam: svg(`<circle cx="14" cy="14" r="8.5" fill="#e8f4ff" ${S}/><path d="M20.5 20.5 L27 27" stroke="${K}" stroke-width="4.2" stroke-linecap="round"/><path d="M10.5 11.5 Q12 9.5 14.5 9.3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`),
  bag: svg(`<path d="M8 13 C6 18 5 27 16 28 C27 27 26 18 24 13 Z" fill="#b8925a" ${S}/><path d="M11 13 L9 7 H23 L21 13" fill="#d8b27a" ${S}/><path d="M13 20 H19" stroke="${K}" stroke-width="2" stroke-linecap="round"/>`),
  slime: svg(`<path d="M4 24 C4 15 9 7 16 7 C23 7 28 15 28 24 C28 27 25 28 16 28 C7 28 4 27 4 24 Z" fill="#5fd0e8" ${S}/><circle cx="12" cy="18" r="2.2" fill="${K}"/><circle cx="20" cy="18" r="2.2" fill="${K}"/><path d="M9 12 Q10.5 9.5 13 9" fill="none" stroke="#e0fbff" stroke-width="2" stroke-linecap="round"/>`),
};

export type IconName = keyof typeof ICONS;
