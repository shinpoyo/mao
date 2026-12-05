// 頭上の感情アイコン（吹き出し）とトラブル用アイコン。
import { INK, circ, ell } from '../colors';

export function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.9, y - r * 1.25, x, y - r * 0.45);
  ctx.bezierCurveTo(x + r * 0.9, y - r * 1.25, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  ctx.closePath();
}

export function notePath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y + r * 0.55, r * 0.42, r * 0.32, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + r * 0.08, y + r * 0.5);
  ctx.lineTo(x + r * 0.08, y - r * 0.8);
  ctx.quadraticCurveTo(x + r * 0.6, y - r * 0.5, x + r * 0.7, y - r * 0.1);
  ctx.lineWidth = r * 0.18;
  ctx.stroke();
}

export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.62, Math.PI * 0.38 + Math.PI * 2);
  ctx.lineTo(x - r * 0.05, y + r * 1.35);
  ctx.closePath();
  ctx.fillStyle = '#fffdf6';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.14;
  ctx.stroke();
}

/** 感情アイコン。(x, y) は頭上の基準点（吹き出しの下端） */
export function drawEmote(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, s: number, t: number, age = 1): void {
  const pop = Math.min(1, age * 6);
  const sc = s * (pop < 1 ? 0.4 + pop * 0.75 : 1 + Math.sin(t * 4) * 0.03);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  const r = 8;
  const by = -r - 6;
  switch (kind) {
    case 'sweat': {
      ctx.translate(10, -8);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(5, 1, 0, 4);
      ctx.quadraticCurveTo(-5, 1, 0, -6);
      ctx.fillStyle = '#7ec8ff';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    case 'zzz': {
      ctx.fillStyle = '#e8ecff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.font = 'bold 10px "M PLUS Rounded 1c", sans-serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const ph = (t * 0.6 + i / 3) % 1;
        ctx.globalAlpha = Math.sin(ph * Math.PI);
        const fs = 7 + ph * 6;
        ctx.font = `bold ${fs}px "M PLUS Rounded 1c", sans-serif`;
        const zx = 4 + ph * 10;
        const zy = -6 - ph * 18;
        ctx.strokeText('Z', zx, zy);
        ctx.fillText('Z', zx, zy);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'ko': {
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 11;
        const sy = -4 + Math.sin(a) * 3.5;
        starPath(ctx, sx, sy, 3.6, t * 3);
        ctx.fillStyle = '#ffe066';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      break;
    }
    case 'stink': {
      ctx.strokeStyle = '#8cc060';
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const sx = -4 + i * 8;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.quadraticCurveTo(sx + 4, -4, sx, -8);
        ctx.quadraticCurveTo(sx - 4, -12, sx, -16);
        ctx.stroke();
      }
      break;
    }
    default: {
      bubble(ctx, 0, by, r);
      ctx.save();
      ctx.translate(0, by);
      icon(ctx, kind, r * 0.78, t);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 吹き出しの中身（中心0,0、半径 r 程度） */
export function icon(ctx: CanvasRenderingContext2D, kind: string, r: number, t: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'rock': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, r * 0.5);
      ctx.lineTo(-r * 0.55, -r * 0.3);
      ctx.lineTo(-r * 0.1, -r * 0.65);
      ctx.lineTo(r * 0.5, -r * 0.45);
      ctx.lineTo(r * 0.72, r * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#9a96a8';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.1;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.6);
      ctx.lineTo(r * 0.05, -r * 0.1);
      ctx.lineTo(-r * 0.15, r * 0.2);
      ctx.stroke();
      break;
    }
    case 'scream': {
      const k = 1 + Math.sin(t * 14) * 0.08;
      ell(ctx, 0, r * 0.1, r * 0.42 * k, r * 0.55 * k);
      ctx.fillStyle = '#5a2030';
      ctx.fill();
      ctx.strokeStyle = '#3f9a3a';
      ctx.lineWidth = r * 0.14;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.62, -r * 0.45);
        ctx.lineTo(s * r * 0.85, -r * 0.1);
        ctx.lineTo(s * r * 0.62, r * 0.2);
        ctx.lineTo(s * r * 0.85, r * 0.55);
        ctx.stroke();
      }
      break;
    }
    case 'boo': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.6);
      ctx.lineTo(-r * 0.55, -r * 0.1);
      ctx.arc(0, -r * 0.1, r * 0.55, Math.PI, 0);
      ctx.lineTo(r * 0.55, r * 0.6);
      ctx.lineTo(r * 0.28, r * 0.4);
      ctx.lineTo(0, r * 0.6);
      ctx.lineTo(-r * 0.28, r * 0.4);
      ctx.closePath();
      ctx.fillStyle = 'rgba(230,230,255,0.9)';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.1;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-r * 0.2, -r * 0.12, r * 0.09, 0, Math.PI * 2);
      ctx.arc(r * 0.2, -r * 0.12, r * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'fang': {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.09;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.6, -r * 0.45);
        ctx.lineTo(s * r * 0.1, -r * 0.45);
        ctx.lineTo(s * r * 0.33, r * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#d0203a';
      ctx.beginPath();
      ctx.arc(r * 0.33, r * 0.78, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'horns': {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.2, r * 0.3);
        ctx.quadraticCurveTo(s * r * 0.9, r * 0.3, s * r * 0.75, -r * 0.6);
        ctx.quadraticCurveTo(s * r * 0.55, -r * 0.1, s * r * 0.15, -r * 0.05);
        ctx.closePath();
        ctx.fillStyle = '#f2e6c8';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = r * 0.09;
        ctx.stroke();
      }
      ctx.fillStyle = '#e0303a';
      ctx.beginPath();
      ctx.arc(0, r * 0.45, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'heads': {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.5, (i === 0 ? -r * 0.25 : r * 0.1), r * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = '#5a4a5a';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = r * 0.08;
        ctx.stroke();
        ctx.fillStyle = '#ff4a3a';
        ctx.beginPath();
        ctx.arc(i * r * 0.5 + r * 0.1, (i === 0 ? -r * 0.3 : r * 0.05), r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'claw': {
      ctx.strokeStyle = '#c0405a';
      ctx.lineWidth = r * 0.16;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * r * 0.38 + r * 0.25, -r * 0.65);
        ctx.quadraticCurveTo(i * r * 0.38 + r * 0.05, 0, i * r * 0.38 - r * 0.25, r * 0.65);
        ctx.stroke();
      }
      break;
    }
    case 'heart':
      heartPath(ctx, 0, 0.5, r * 0.85);
      ctx.fillStyle = '#ff5a8a';
      ctx.fill();
      break;
    case 'note':
      ctx.fillStyle = '#6a5ad0';
      ctx.strokeStyle = '#6a5ad0';
      notePath(ctx, 0, 0, r);
      break;
    case 'eat': {
      ctx.save();
      ctx.rotate(-0.7);
      ell(ctx, 0, -r * 0.2, r * 0.55, r * 0.7);
      ctx.fillStyle = '#c0692e';
      ctx.fill();
      ctx.fillStyle = '#f4ecd8';
      ctx.fillRect(-r * 0.12, r * 0.4, r * 0.24, r * 0.5);
      circ(ctx, -r * 0.15, r * 0.95, r * 0.16);
      ctx.fill();
      circ(ctx, r * 0.15, r * 0.95, r * 0.16);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'hungry': {
      ctx.beginPath();
      ctx.arc(0, -r * 0.1, r * 0.75, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = '#d8c8b0';
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.12;
      ctx.stroke();
      ctx.strokeStyle = '#9a8a7a';
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 0.35);
      ctx.quadraticCurveTo(0, -r * 0.7, -r * 0.1, -r * 0.95);
      ctx.moveTo(r * 0.25, -r * 0.35);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.7, r * 0.35, -r * 0.95);
      ctx.stroke();
      break;
    }
    case 'angry': {
      ctx.strokeStyle = '#e0303a';
      ctx.lineWidth = r * 0.22;
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(r * 0.2, -r * 0.6);
        ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r * 0.6, -r * 0.2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'shock':
    case '!': {
      ctx.fillStyle = '#e0303a';
      ctx.beginPath();
      ctx.roundRect(-r * 0.17, -r * 0.8, r * 0.34, r * 1.05, r * 0.15);
      ctx.fill();
      circ(ctx, 0, r * 0.6, r * 0.2);
      ctx.fill();
      break;
    }
    case 'sad': {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.quadraticCurveTo(r * 0.65, r * 0.1, 0, r * 0.65);
      ctx.quadraticCurveTo(-r * 0.65, r * 0.1, 0, -r * 0.75);
      ctx.fillStyle = '#7ec8ff';
      ctx.fill();
      break;
    }
    case 'coin': {
      circ(ctx, 0, 0, r * 0.7);
      ctx.fillStyle = '#ffd447';
      ctx.fill();
      ctx.strokeStyle = '#b8862a';
      ctx.lineWidth = r * 0.15;
      ctx.stroke();
      ctx.fillStyle = '#b8862a';
      ctx.font = `bold ${r}px "M PLUS Rounded 1c", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G', 0, r * 0.05);
      break;
    }
    case 'fire': {
      const f = Math.sin(t * 20) * r * 0.06;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9 + f);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.1, r * 0.4, r * 0.65);
      ctx.quadraticCurveTo(0, r * 0.95, -r * 0.4, r * 0.65);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.1, 0, -r * 0.9 + f);
      ctx.fillStyle = '#ff7a2a';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.3);
      ctx.quadraticCurveTo(r * 0.35, r * 0.2, r * 0.2, r * 0.55);
      ctx.quadraticCurveTo(0, r * 0.7, -r * 0.2, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.35, r * 0.2, 0, -r * 0.3);
      ctx.fillStyle = '#ffe066';
      ctx.fill();
      break;
    }
    case 'bag': {
      ell(ctx, 0, r * 0.15, r * 0.7, r * 0.65);
      ctx.fillStyle = '#c09050';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.45);
      ctx.lineTo(r * 0.3, -r * 0.45);
      ctx.lineTo(r * 0.4, -r * 0.75);
      ctx.lineTo(-r * 0.4, -r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd447';
      circ(ctx, 0, r * 0.2, r * 0.28);
      ctx.fill();
      break;
    }
    case 'mouth': {
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, -r * 0.1);
      ctx.quadraticCurveTo(0, r * 0.9, r * 0.75, -r * 0.1);
      ctx.closePath();
      ctx.fillStyle = '#7a1a2a';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const x0 = -r * 0.6 + i * r * 0.32;
        ctx.moveTo(x0, -r * 0.08);
        ctx.lineTo(x0 + r * 0.16, r * 0.25);
        ctx.lineTo(x0 + r * 0.32, -r * 0.08);
      }
      ctx.fill();
      break;
    }
    case 'brush': {
      ctx.save();
      ctx.rotate(0.7);
      ctx.fillStyle = '#a9744a';
      ctx.fillRect(-r * 0.1, -r * 0.2, r * 0.2, r * 0.9);
      ctx.fillStyle = '#e05aa0';
      ctx.beginPath();
      ctx.roundRect(-r * 0.25, -r * 0.8, r * 0.5, r * 0.65, r * 0.15);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'cloud': {
      ctx.fillStyle = '#8a7aa0';
      circ(ctx, -r * 0.35, 0, r * 0.4);
      ctx.fill();
      circ(ctx, r * 0.15, -r * 0.2, r * 0.5);
      ctx.fill();
      circ(ctx, r * 0.45, r * 0.1, r * 0.35);
      ctx.fill();
      ctx.strokeStyle = '#7ec8ff';
      ctx.lineWidth = r * 0.12;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.5);
      ctx.lineTo(-r * 0.4, r * 0.8);
      ctx.moveTo(r * 0.2, r * 0.5);
      ctx.lineTo(r * 0.1, r * 0.8);
      ctx.stroke();
      break;
    }
    case 'bone': {
      ctx.save();
      ctx.rotate(-0.6);
      ctx.fillStyle = '#f4efe2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.roundRect(-r * 0.6, -r * 0.14, r * 1.2, r * 0.28, r * 0.1);
      ctx.fill();
      ctx.stroke();
      for (const sx of [-1, 1]) {
        circ(ctx, sx * r * 0.62, -r * 0.18, r * 0.2);
        ctx.fill();
        ctx.stroke();
        circ(ctx, sx * r * 0.62, r * 0.18, r * 0.2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'fist': {
      ctx.fillStyle = '#ffcf9a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.roundRect(-r * 0.55, -r * 0.45, r * 1.1, r * 0.9, r * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let i = 1; i < 4; i++) {
        ctx.moveTo(-r * 0.55 + (r * 1.1 * i) / 4, -r * 0.45);
        ctx.lineTo(-r * 0.55 + (r * 1.1 * i) / 4, -r * 0.1);
      }
      ctx.stroke();
      break;
    }
    case 'food': {
      circ(ctx, 0, r * 0.05, r * 0.62);
      ctx.fillStyle = '#9a5ad0';
      ctx.fill();
      ctx.fillStyle = '#6ac05a';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, -r * 0.65, r * 0.3, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.2, -r * 0.65, r * 0.3, r * 0.14, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      break;
  }
}
