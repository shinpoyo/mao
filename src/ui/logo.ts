// タイトルロゴ「勇者に攻められる魔王城ですが、昼は普通に営業しています」
//
//   上段：王道RPG風（明朝・石と鉄の質感）。「魔」にツノ、「王」に王冠。
//   下段：お店の看板風（木の板＋赤白のテント屋根）。「昼」の後ろに太陽。
//         漢字は大きく、ひらがなは小さく、文字を少しずつガタガタさせてドタバタ感を出す。
//   副題：看板から鎖でぶら下がるプレート。

const HORNS =
  '<svg class="lg-horns" viewBox="0 0 100 40" aria-hidden="true">' +
  '<path d="M30 38 C14 30 8 16 14 2 C20 14 30 22 42 30 Z"/>' +
  '<path d="M70 38 C86 30 92 16 86 2 C80 14 70 22 58 30 Z"/>' +
  '</svg>';

const CROWN =
  '<svg class="lg-crown" viewBox="0 0 60 40" aria-hidden="true">' +
  '<path d="M6 36 L4 10 L18 22 L30 4 L42 22 L56 10 L54 36 Z"/>' +
  '<circle cx="30" cy="25" r="4.5" class="gem"/>' +
  '</svg>';

function rays(): string {
  let out = '';
  let fg = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x1 = (50 + Math.cos(a) * 37).toFixed(1);
    const y1 = (50 + Math.sin(a) * 37).toFixed(1);
    const x2 = (50 + Math.cos(a) * 49.5).toFixed(1);
    const y2 = (50 + Math.sin(a) * 49.5).toFixed(1);
    out += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    fg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }
  return `<g class="rays-ink">${out}</g><g class="rays">${fg}</g>`;
}
const CHAIN =
  '<svg class="chain" viewBox="0 0 12 40" aria-hidden="true"><rect x="2" y="1" width="8" height="13" rx="4"/><rect x="4.5" y="11" width="3" height="11" rx="1.5" class="side"/><rect x="2" y="19" width="8" height="13" rx="4"/><rect x="4.5" y="29" width="3" height="11" rx="1.5" class="side"/></svg>';

const SUN =
  `<svg class="lg-sun" viewBox="0 0 100 100" aria-hidden="true">${rays()}` +
  `<circle cx="50" cy="50" r="31"/>` +
  `<path class="shine" d="M32 39 A21 21 0 0 1 56 26" fill="none"/></svg>`;

function awning(): string {
  const n = 9;
  const w = 100 / n;
  let stripes = '';
  let scallops = '';
  for (let i = 0; i < n; i++) {
    const x = i * w;
    const col = i % 2 ? '#fff4e0' : '#df3c3e';
    const shade = i % 2 ? '#edd7b4' : '#b2222c';
    stripes += `<rect x="${x.toFixed(2)}" y="0" width="${(w + 0.25).toFixed(2)}" height="14" fill="${col}"/>`;
    scallops += `<path d="M${x.toFixed(2)} 14 a${(w / 2).toFixed(2)} 6 0 0 0 ${w.toFixed(2)} 0 Z" fill="${shade}"/>`;
  }
  return (
    '<svg class="lg-awning" viewBox="0 0 100 21" preserveAspectRatio="none" aria-hidden="true">' +
    '<defs><linearGradient id="lg-awn-v" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>' +
    '<stop offset="62%" stop-color="#ffffff" stop-opacity="0"/>' +
    '<stop offset="100%" stop-color="#2a1d2e" stop-opacity="0.22"/>' +
    '</linearGradient></defs>' +
    stripes +
    scallops +
    '<rect x="0" y="0" width="100" height="14" fill="url(#lg-awn-v)"/>' +
    '<line x1="0" y1="14" x2="100" y2="14" stroke="#2a1d2e" stroke-opacity="0.32" stroke-width="0.9" vector-effect="non-scaling-stroke"/>' +
    '<path d="M0 0 H100 V14 ' +
    Array.from({ length: n }, (_, i) => `a${(w / 2).toFixed(2)} 6 0 0 1 -${w.toFixed(2)} 0`).join(' ') +
    ' Z" fill="none" stroke="#2a1d2e" stroke-width="1.35" vector-effect="non-scaling-stroke"/>' +
    '</svg>'
  );
}

/** 1文字ずつ span で包み、少しずつ傾けてドタバタ感を出す */
function chars(text: string, cls: string, seed: number): string {
  return [...text]
    .map((c, i) => {
      const k = Math.sin((seed + i) * 12.9898) * 43758.5453;
      const r = k - Math.floor(k);
      const rot = ((r - 0.5) * 9).toFixed(1);
      const dy = ((((r * 7) % 1) - 0.5) * 0.09).toFixed(3);
      return `<span class="${cls}" style="--r:${rot}deg;--dy:${dy}em">${c}</span>`;
    })
    .join('');
}

export function titleLogoHTML(): string {
  return (
    '<h1 class="lg" aria-label="勇者に攻められる魔王城ですが、昼は普通に営業しています">' +
    '<div class="lg-rpg" aria-hidden="true">' +
    '勇者に攻められる' +
    `<span class="lg-ma">魔${HORNS}</span><span class="lg-ou">王${CROWN}</span>城ですが、` +
    '</div>' +
    '<div class="lg-shop" aria-hidden="true">' +
    awning() +
    '<div class="lg-board">' +
    '<div class="lg-line">' +
    `<span class="k lg-hiru" style="--r:-4deg;--dy:0em">${SUN}<b>昼</b></span>` +
    chars('は', 'h', 3) +
    chars('普通', 'k', 5) +
    chars('に', 'h', 9) +
    '</div>' +
    '<div class="lg-line">' +
    chars('営業', 'k gold', 11) +
    chars('しています', 'h', 17) +
    '</div>' +
    '<i class="nail n1"></i><i class="nail n2"></i><i class="nail n3"></i><i class="nail n4"></i>' +
    '</div>' +
    '<div class="lg-hang"><i class="eye e1"></i><i class="eye e2"></i>' + CHAIN + CHAIN + '<div class="lg-plate"><i class="rivet r1"></i>クセ者魔物とドタバタ経営記<i class="rivet r2"></i></div></div>' +
    '</div>' +
    '</h1>'
  );
}
