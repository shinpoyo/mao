import { it } from 'vitest';
declare const process: { env: Record<string, string | undefined> };
import { playGame } from './bot';
import type { Difficulty } from '../src/sim/types';

const DIFFS: Difficulty[] = (process.env.DIFFS?.split(',') as Difficulty[]) ?? ['normal'];
const RUNS = Number(process.env.RUNS ?? 12);
const SKILL = Number(process.env.SKILL ?? 0.6);

it('バランス確認（統計を出力）', () => {
  for (const diff of DIFFS) {
    const outcomes: Record<string, number> = {};
    const lastDays: number[] = [];
    const lines: string[] = [];
    for (let i = 0; i < RUNS; i++) {
      const res = playGame({ seed: 1000 + i, difficulty: diff, skill: SKILL, spellUse: true });
      outcomes[res.outcome] = (outcomes[res.outcome] ?? 0) + 1;
      lastDays.push(res.day);
      if (i < (Number(process.env.SHOW ?? 2))) {
        lines.push(`--- seed ${1000 + i} → ${res.outcome} @day${res.day} ending=${res.st.ending?.title ?? '-'} rank=${res.st.ending?.rank ?? '-'}`);
        for (const l of res.logs) {
          lines.push(
            `d${String(l.day).padStart(2)} G${String(l.gold).padStart(6)} 食${String(l.food).padStart(4)} 材${String(l.mat).padStart(4)} 評${String(l.rep).padStart(3)} 魔${String(l.monsters).padStart(3)} 満${String(l.avgSat).padStart(3)} ${l.raid ? `襲撃:${l.raid} 魔王HP${l.lordHp}` : ''}`,
          );
        }
        const st = res.st;
        lines.push(`  施設: ${st.rooms.filter((r) => r.kind === 'facility').map((r) => `${r.facility}${r.level}`).join(',')} 階:${st.floorsOpen} 研究:${st.researchDone.length} 罠技術:${Math.round(st.trapTech)}`);
        lines.push(`  魔物: ${Object.entries(st.monsters.reduce((a: Record<string, number>, m) => ((a[m.species] = (a[m.species] ?? 0) + 1), a), {})).map(([k, v]) => `${k}${v}`).join(' ')}`);
        lines.push(`  stats: ${JSON.stringify(st.stats)}`);
      }
    }
    console.log(`\n===== ${diff} (skill ${SKILL}) =====\n${lines.join('\n')}\n結果: ${JSON.stringify(outcomes)} 平均到達日: ${(lastDays.reduce((a, b) => a + b, 0) / lastDays.length).toFixed(1)}`);
  }
});
