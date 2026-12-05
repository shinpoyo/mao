// 選択肢つきのイベント（ドタバタ事件）。昼に抽選されるものと、朝礼のあとに起きるものがある。
import { FACILITIES } from './data/facilities';
import { SPECIES } from './data/species';
import { emit } from './fx';
import { createMonster } from './monsters';
import { chance, pick, rint, rnd, shuffle, weighted } from './rng';
import {
  addFood,
  addGold,
  addMat,
  addRep,
  bedsTotal,
  clamp,
  countSpecies,
  facilityRooms,
  hasFacility,
  hasResearch,
  logMsg,
  monsterById,
  nextRaid,
  roomById,
} from './state';
import type { GameState, Monster, PendingEvent, SpeciesKey } from './types';

export interface EffectLine {
  text: string;
  good: boolean;
}

export interface RollInfo {
  p: number;
  ok: boolean;
}

export class EvCtx {
  lines: EffectLine[] = [];
  roll: RollInfo | null = null;
  actor?: Monster;
  other?: Monster;
  constructor(
    public st: GameState,
    public ev: PendingEvent,
  ) {
    this.actor = ev.actor >= 0 ? monsterById(st, ev.actor) : undefined;
    this.other = ev.other >= 0 ? monsterById(st, ev.other) : undefined;
  }
  get name(): string {
    return this.actor?.name ?? '???';
  }
  get oname(): string {
    return this.other?.name ?? '???';
  }
  num(k: string): number {
    return Number(this.ev.data[k] ?? 0);
  }
  gold(n: number, label = 'イベント'): void {
    n = Math.round(n);
    if (n === 0) return;
    addGold(this.st, n, label);
    this.lines.push({ text: `ゴールド ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
    if (n > 0) emit({ k: 'sfx', name: 'coins' });
  }
  food(n: number): void {
    n = Math.round(n);
    if (n === 0) return;
    addFood(this.st, n, 'イベント');
    this.lines.push({ text: `食料 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  mat(n: number): void {
    n = Math.round(n);
    if (n === 0) return;
    addMat(this.st, n, 'イベント');
    this.lines.push({ text: `資材 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  rep(n: number): void {
    if (n === 0) return;
    addRep(this.st, n);
    this.lines.push({ text: `評判 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  sat(m: Monster | undefined, n: number): void {
    if (!m || n === 0) return;
    m.sat = clamp(m.sat + n, 0, 100);
    this.lines.push({ text: `${m.name}の満足度 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  loyal(m: Monster | undefined, n: number): void {
    if (!m || n === 0) return;
    m.loyal = clamp(m.loyal + n, 0, 100);
    this.lines.push({ text: `${m.name}の忠誠度 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  satAll(n: number, filter?: (m: Monster) => boolean, label = 'みんな'): void {
    let any = false;
    for (const m of this.st.monsters) {
      if (filter && !filter(m)) continue;
      m.sat = clamp(m.sat + n, 0, 100);
      any = true;
    }
    if (any) this.lines.push({ text: `${label}の満足度 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  loyalAll(n: number, filter?: (m: Monster) => boolean, label = 'みんな'): void {
    for (const m of this.st.monsters) if (!filter || filter(m)) m.loyal = clamp(m.loyal + n, 0, 100);
    this.lines.push({ text: `${label}の忠誠度 ${n > 0 ? '+' : ''}${n}`, good: n > 0 });
  }
  wage(m: Monster | undefined, mul: number): void {
    if (!m) return;
    const before = m.wage;
    m.wage = Math.max(1, Math.round(m.wage * mul));
    this.st.flags[`raise_${m.id}`] = this.st.day;
    this.lines.push({ text: `${m.name}の日給 ${before}G → ${m.wage}G`, good: m.wage <= before });
  }
  dice(p: number): boolean {
    p = clamp(p, 0.05, 0.95);
    const ok = rnd(this.st.rng) < p;
    this.roll = { p, ok };
    return ok;
  }
  note(text: string, good: boolean): void {
    this.lines.push({ text, good });
  }
  fire(m: Monster | undefined): void {
    if (!m) return;
    removeMonster(this.st, m, true);
    this.lines.push({ text: `${m.name}が旅館を去った`, good: false });
  }
  hire(sp: SpeciesKey, opts: Parameters<typeof createMonster>[2] = {}): Monster {
    const m = createMonster(this.st, sp, { floor: 0, x: 40, ...opts });
    this.st.monsters.push(m);
    this.st.stats.monstersHired++;
    this.lines.push({ text: `${SPECIES[sp].name}の${m.name}が仲間になった！`, good: true });
    emit({ k: 'sfx', name: 'hire' });
    return m;
  }
}

export function removeMonster(st: GameState, m: Monster, walkOut: boolean): void {
  st.troubles = st.troubles.filter((t) => t.monster !== m.id && t.target !== m.id);
  if (walkOut) {
    m.quitting = true;
    m.job = { kind: 'none' };
    m.act = 'leave';
    m.tFloor = 0;
    m.tx = -380;
    m.emote = 'sad';
    m.emoteT = 99;
  } else {
    const i = st.monsters.indexOf(m);
    if (i >= 0) st.monsters.splice(i, 1);
  }
}

export interface Choice {
  label: string;
  hint?: (c: EvCtx) => string;
  enabled?: (c: EvCtx) => boolean;
  run: (c: EvCtx) => string;
}

export type Speaker = 'actor' | 'honegawa' | 'merchant' | 'previous' | 'guest' | 'hero' | 'banker' | 'other';

export interface EventDef {
  id: string;
  title: string;
  when: 'day' | 'morning';
  speaker: Speaker;
  weight: (st: GameState) => number;
  actor?: (st: GameState) => Monster | undefined;
  other?: (st: GameState, actor: Monster | undefined) => Monster | undefined;
  data?: (st: GameState) => Record<string, number | string>;
  text: (c: EvCtx) => string;
  choices: (c: EvCtx) => Choice[];
  cooldown?: number; // 同じイベントが再発するまでの日数
  once?: boolean;
}

const sp = (st: GameState, k: SpeciesKey) => st.monsters.filter((m) => m.species === k && !m.quitting);
const anyOf = (st: GameState, k: SpeciesKey) => {
  const a = sp(st, k);
  return a.length ? pick(st.rng, a) : undefined;
};
const avgSat = (st: GameState) => (st.monsters.length ? st.monsters.reduce((a, m) => a + m.sat, 0) / st.monsters.length : 50);
const pct = (p: number) => `${Math.round(clamp(p, 0.05, 0.95) * 100)}%`;
const hasImp = (st: GameState) => sp(st, 'imp').length > 0;

// ---------------------------------------------------------------- 行商人の品ぞろえ
interface Offer {
  key: string;
  label: string;
  price: number;
  run: (c: EvCtx) => string;
}

const OFFERS: Offer[] = [
  { key: 'food', label: '魔界野菜セット（食料+35）', price: 50, run: (c) => (c.food(35), '新鮮な魔界野菜だ。ちょっと動いている。') },
  { key: 'mat', label: '訳あり資材（資材+30）', price: 70, run: (c) => (c.mat(30), '出どころは聞かないことにした。') },
  {
    key: 'egg',
    label: '謎の卵（2日後に孵化）',
    price: 140,
    run: (c) => {
      c.st.flags.eggDay = c.st.day + 2;
      c.note('謎の卵を手に入れた（2日後に孵化）', true);
      return '卵はほんのり温かい。中で何かが動いた気がする…';
    },
  },
  {
    key: 'blueprint',
    label: '罠の設計図（罠の威力アップ）',
    price: 90,
    run: (c) => {
      c.st.trapTech += 40;
      c.note('罠の技術 +40', true);
      return '「よい子は真似しないでね」と書いてある。';
    },
  },
  {
    key: 'crystal',
    label: '魔力の結晶（魔力の最大値+15）',
    price: 130,
    run: (c) => {
      c.st.manaMax += 15;
      c.st.mana = c.st.manaMax;
      c.note('魔力の最大値 +15', true);
      return '握ると力がみなぎる。たぶん。';
    },
  },
  {
    key: 'protein',
    label: '支配人のプロテイン（支配人の体力+100）',
    price: 110,
    run: (c) => {
      c.st.lordHpMax += 100;
      c.st.lordHp = c.st.lordHpMax;
      c.note('支配人の最大体力 +100', true);
      return 'ストロベリー味だった。支配人の二の腕が少したくましくなった。';
    },
  },
  {
    key: 'perfume',
    label: '魔界の香水（ゾンビの臭いを消す）',
    price: 45,
    run: (c) => {
      for (const m of c.st.monsters) if (m.species === 'zombie') m.smell = 0;
      c.note('ゾンビの臭いが消えた', true);
      return 'ゾンビたちがフローラルな香りに包まれた。逆に怖い。';
    },
  },
];

// ---------------------------------------------------------------- イベント定義

export const EVENTS: EventDef[] = [
  {
    id: 'slime_flood',
    title: 'スライム大量発生',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 4,
    weight: (st) => {
      const n = sp(st, 'slime').length;
      return n >= 6 || (n >= 4 && n > bedsTotal(st) - st.monsters.length + n) ? 4 + n * 0.3 : 0;
    },
    text: (c) => `支配人！ スライムが増えすぎています！ 廊下がぷるぷるで歩けません！（現在 ${sp(c.st, 'slime').length} 匹）`,
    choices: (c) => [
      {
        label: '全員働かせる',
        hint: () => '手の空いたスライムを施設に配置',
        run: (c) => {
          let n = 0;
          for (const m of sp(c.st, 'slime')) {
            if (m.job.kind !== 'none') continue;
            const room = facilityRooms(c.st).find(
              (r) => FACILITIES[r.facility!].slots[r.level - 1] > c.st.monsters.filter((x) => x.job.kind === 'work' && x.job.room === r.id).length,
            );
            if (!room) break;
            m.job = { kind: 'work', room: room.id };
            n++;
          }
          c.satAll(-2, (m) => m.species === 'slime', 'スライムたち');
          c.note(`${n}匹を配置した`, n > 0);
          return n > 0 ? 'スライムたちが一斉に働き始めた。旅館がちょっと湿っぽい。' : '…空いている持ち場がなかった。スライムたちは廊下でぷるぷるしている。';
        },
      },
      {
        label: '一部を売却する',
        hint: () => `半分をペットショップへ（1匹25G）`,
        run: (c) => {
          const list = sp(c.st, 'slime').sort((a, b) => a.level - b.level || a.loyal - b.loyal);
          const n = Math.max(1, Math.floor(list.length / 2));
          for (const m of list.slice(0, n)) removeMonster(c.st, m, true);
          c.gold(n * 25, 'スライムの売却');
          c.satAll(-3, (m) => m.species === 'slime', '残ったスライムたち');
          return `${n}匹が魔界ペットショップに引き取られていった。元気でね。`;
        },
      },
      {
        label: '研究室に送る',
        hint: () => '3分の1を研究素材に（研究+15/匹）',
        enabled: (c) => hasFacility(c.st, 'lab'),
        run: (c) => {
          const list = sp(c.st, 'slime').sort((a, b) => a.level - b.level);
          const n = Math.max(1, Math.floor(list.length / 3));
          for (const m of list.slice(0, n)) removeMonster(c.st, m, false);
          c.st.rp += n * 15;
          c.note(`研究ポイント +${n * 15}`, true);
          return `${n}匹が研究素材として大活躍。本人たちはなぜか楽しそうだ。`;
        },
      },
      {
        label: '放置する',
        hint: () => 'ぷるぷるしておく',
        run: (c) => {
          c.satAll(2, (m) => m.species === 'slime', 'スライムたち');
          if (c.dice(0.45)) {
            const base = pick(c.st.rng, sp(c.st, 'slime'));
            for (let i = 0; i < 2; i++) c.hire('slime', { floor: base?.floor ?? 0, x: base?.x ?? 60 });
            c.st.stats.slimesBorn += 2;
            return '…ぷるん。ぷるるん。また増えた。';
          }
          return 'スライムたちは満足そうにぷるぷるしている。とりあえず平和だ。';
        },
      },
    ],
  },
  {
    id: 'dragon_salary',
    title: 'ドラゴンの給料交渉',
    when: 'day',
    speaker: 'actor',
    cooldown: 5,
    actor: (st) => sp(st, 'dragon').sort((a, b) => a.sat - b.sat)[0],
    weight: (st) => {
      const d = sp(st, 'dragon');
      if (d.length === 0) return 0;
      return d.some((m) => m.sat < 60 || m.days >= 4) ? 6 : 1;
    },
    text: (c) => `${c.name}「給料を3倍にしてくれなければ働かん！ 我の炎は安くないのだ！」`,
    choices: (c) => [
      {
        label: '給料を上げる（1.5倍）',
        hint: (c) => `日給 ${c.actor?.wage}G → ${Math.round((c.actor?.wage ?? 0) * 1.5)}G`,
        run: (c) => {
          c.wage(c.actor, 1.5);
          c.sat(c.actor, 25);
          c.loyal(c.actor, 12);
          return `${c.name}「フン、話のわかる支配人ではないか」 満足げに鼻から煙を出している。`;
        },
      },
      {
        label: '交渉する',
        hint: (c) => `成功率 ${pct(0.42 + (hasImp(c.st) ? 0.2 : 0) + c.st.reputation / 250)}${hasImp(c.st) ? '（インプが援護）' : ''}`,
        run: (c) => {
          if (c.dice(0.42 + (hasImp(c.st) ? 0.2 : 0) + c.st.reputation / 250)) {
            c.wage(c.actor, 1.15);
            c.sat(c.actor, 12);
            c.loyal(c.actor, 5);
            return hasImp(c.st) ? 'インプの巧みな話術で、ほんの少しの昇給で手を打たせた！' : '支配人の威厳で押し切った！ ほんの少しの昇給で手を打った。';
          }
          c.sat(c.actor, -15);
          if (c.actor) {
            c.actor.act = 'rest';
            c.actor.actT = 180;
          }
          return `${c.name}「話にならん！」 ふて寝してしまった…。`;
        },
      },
      {
        label: '解雇する',
        hint: () => '食費は浮くが戦力が…',
        run: (c) => {
          c.fire(c.actor);
          c.satAll(-3, undefined, '残った魔物');
          return `${c.name}「後悔するがいい！」 大きな翼で飛び去っていった。旅館の空気が少し軽くなった。食費も。`;
        },
      },
      {
        label: '餌で機嫌を取る',
        hint: () => '食料-20',
        enabled: (c) => c.st.food >= 20,
        run: (c) => {
          c.food(-20);
          c.sat(c.actor, 15);
          return `${c.name}「…ムシャムシャ。まあ、今日のところは許してやろう」 根本的な解決にはなっていない気がする。`;
        },
      },
    ],
  },
  {
    id: 'goblin_stash',
    title: 'ゴブリンの隠し財産',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 6,
    actor: (st) => anyOf(st, 'goblin'),
    weight: (st) => (sp(st, 'goblin').length > 0 && st.day >= 3 ? 3 : 0),
    data: (st) => ({ amount: rint(st.rng, 50, 130) }),
    text: (c) => `支配人… ゴブリンの${c.name}の寝床を掃除していたら、旅館の備品と金貨がザクザク出てきました。（${c.num('amount')}G 相当）`,
    choices: (c) => [
      {
        label: '全部没収する',
        run: (c) => {
          c.gold(c.num('amount'), '没収した隠し財産');
          c.sat(c.actor, -15);
          c.loyal(c.actor, -6);
          return `${c.name}「オレの老後の資金がぁ…」`;
        },
      },
      {
        label: '山分けにする',
        run: (c) => {
          c.gold(Math.round(c.num('amount') / 2), '山分けした隠し財産');
          c.sat(c.actor, 10);
          c.loyal(c.actor, 10);
          return `${c.name}「へへっ、話のわかる支配人でやんす！ 一生ついていきやす！」`;
        },
      },
      {
        label: '見なかったことにする',
        run: (c) => {
          c.sat(c.actor, 6);
          if (c.actor && !c.actor.traits.includes('sticky') && c.dice(0.4)) {
            c.actor.traits.push('sticky');
            c.note(`${c.name}が「手癖が悪い」になった`, false);
          }
          return 'ホネガワ「…支配人は甘いですね」 ため息がカラカラと響いた。';
        },
      },
    ],
  },
  {
    id: 'goblin_invention',
    title: 'ゴブリンの大発明',
    when: 'day',
    speaker: 'actor',
    cooldown: 5,
    actor: (st) => anyOf(st, 'goblin'),
    weight: (st) => (sp(st, 'goblin').length > 0 && hasFacility(st, 'trapshop') ? 2.5 : sp(st, 'goblin').length > 0 ? 0.8 : 0),
    text: (c) => `${c.name}「支配人！ すげえ罠を思いついたでやんす！ 資材を25だけ貸してくだせえ！」 目がギラギラしている。`,
    choices: (c) => [
      {
        label: '任せてみる',
        hint: (c) => `資材-25 / 成功率 ${pct(0.55 + (c.actor?.level ?? 1) * 0.04)}`,
        enabled: (c) => c.st.mat >= 25,
        run: (c) => {
          c.mat(-25);
          if (c.dice(0.55 + (c.actor?.level ?? 1) * 0.04)) {
            c.st.trapTech += 55;
            c.note('罠の技術 +55（罠の威力アップ）', true);
            c.sat(c.actor, 10);
            return '試作品が完成！ 罠の威力が大幅に上がった。…ゴブリン本人も一回かかった。';
          }
          if (c.actor) c.actor.injured = Math.max(c.actor.injured, 1);
          c.note(`${c.name}が負傷した`, false);
          return 'ドカーン！ 工房から黒い煙が上がった。発明は失敗、本人はアフロになった。';
        },
      },
      {
        label: '断る',
        run: (c) => {
          c.sat(c.actor, -6);
          return `${c.name}「ちぇっ…支配人にはロマンがわからないでやんす」`;
        },
      },
    ],
  },
  {
    id: 'zombie_smell',
    title: 'ゾンビの悪臭苦情',
    when: 'day',
    speaker: 'guest',
    cooldown: 3,
    actor: (st) => sp(st, 'zombie').sort((a, b) => b.smell - a.smell)[0],
    weight: (st) => (sp(st, 'zombie').some((m) => m.smell > 45) && (hasFacility(st, 'kitchen') || hasFacility(st, 'onsen')) ? 4 : 0),
    text: (c) => `お客様「ちょっと支配人さん！ この旅館、なんか…腐ったにおいがするんですけど！」 犯人は${c.name}で間違いなさそうだ。`,
    choices: (c) => [
      {
        label: '温泉に入れる',
        hint: () => 'ゾンビ全員の臭いをリセット',
        enabled: (c) => hasFacility(c.st, 'onsen'),
        run: (c) => {
          for (const m of sp(c.st, 'zombie')) {
            m.smell = 0;
            m.sat = clamp(m.sat + 5, 0, 100);
          }
          c.note('ゾンビの臭いが消えた', true);
          return 'ゾンビたちがいい湯だな…と言った気がする。お湯はちょっと濁った。';
        },
      },
      {
        label: '香水を買う',
        hint: () => '40G',
        enabled: (c) => c.st.gold >= 40,
        run: (c) => {
          c.gold(-40, '香水代');
          for (const m of sp(c.st, 'zombie')) m.smell = Math.max(0, m.smell - 70);
          c.note('ゾンビの臭いがかなり消えた', true);
          return '腐敗臭とローズの香りが混ざって、なんとも言えない匂いになった。';
        },
      },
      {
        label: '「これは魔界の伝統の香りです」',
        hint: (c) => `ごまかす / 成功率 ${pct(0.35 + (hasImp(c.st) ? 0.25 : 0))}`,
        run: (c) => {
          if (c.dice(0.35 + (hasImp(c.st) ? 0.25 : 0))) {
            c.rep(2);
            return 'お客様「へえ〜、本場の香りなのね！」 なぜか納得して帰っていった。';
          }
          c.rep(-4);
          return 'お客様「…二度と来ません」 評判が落ちた。';
        },
      },
    ],
  },
  {
    id: 'zombie_choir',
    title: 'ゾンビの大合唱',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 7,
    weight: (st) => (sp(st, 'zombie').length >= 2 ? 2 : 0),
    text: () => 'ゾンビたちが夜な夜な「あ゛〜〜〜」と合唱しています。周りの魔物が眠れないと苦情が…。しかし、ちょっとハモっています。',
    choices: () => [
      {
        label: '合唱団を結成させる',
        run: (c) => {
          c.satAll(10, (m) => m.species === 'zombie', 'ゾンビたち');
          c.satAll(-3, (m) => m.species !== 'zombie', '他の魔物');
          if (c.dice(0.6)) {
            c.rep(5);
            return '「湯けむり旅館ゾンビ合唱団」が魔界で話題に！ ファンクラブまでできた。';
          }
          c.rep(1);
          return '練習は続いている。上達はしていない。';
        },
      },
      {
        label: 'やめさせる',
        run: (c) => {
          c.satAll(-8, (m) => m.species === 'zombie', 'ゾンビたち');
          c.satAll(2, (m) => m.species !== 'zombie', '他の魔物');
          return 'ゾンビたちはしょんぼりしている。「あ゛……」';
        },
      },
    ],
  },
  {
    id: 'mimic_adventurer',
    title: '宝箱と間違えられた',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 5,
    actor: (st) => anyOf(st, 'mimic'),
    weight: (st) => (sp(st, 'mimic').length > 0 ? 2.5 : 0),
    text: (c) => `迷い込んだ冒険者が、${c.name}を宝箱だと思ってニヤニヤしながら近づいています…！`,
    choices: (c) => [
      {
        label: 'そのまま見守る',
        run: (c) => {
          const g = rint(c.st.rng, 40, 90);
          c.gold(g, '冒険者の落とし物');
          c.rep(2);
          c.sat(c.actor, 10);
          return 'パカッ……ガブッ！ 冒険者は財布を落として逃げていった。旅館の恐ろしさが広まった。';
        },
      },
      {
        label: '牢屋に捕まえる',
        enabled: (c) => hasFacility(c.st, 'prison'),
        run: (c) => {
          const r = facilityRooms(c.st, 'prison')[0];
          c.st.prisoners.push({ id: c.st.nextId++, cls: 'novice', name: '迷子の冒険者', level: 2, room: r.id, days: 0, x: 0.5 });
          c.note('捕虜が1人増えた', true);
          c.sat(c.actor, 6);
          return '宝箱のフタがパタンと閉じた。中から「出してー！」という声。牢屋へご案内。';
        },
      },
      {
        label: '親切に追い返す',
        run: (c) => {
          c.sat(c.actor, -5);
          c.rep(-1);
          return '冒険者「ここ、魔物の旅館だったんですか!?」 お土産のクッキーを渡して帰した。';
        },
      },
    ],
  },
  {
    id: 'imp_report',
    title: 'インプのお手柄報告',
    when: 'day',
    speaker: 'actor',
    cooldown: 5,
    actor: (st) => anyOf(st, 'imp'),
    weight: (st) => (sp(st, 'imp').length > 0 ? 3 : 0),
    text: (c) => `${c.name}「支配人〜！ 昨日のお客の売上、ほんとは2000Gだったよ！ ボクのおかげだからボーナスちょうだい♪」 しっぽがピコピコ揺れている。`,
    choices: (c) => [
      {
        label: 'ボーナスをあげる',
        hint: () => '40G',
        enabled: (c) => c.st.gold >= 40,
        run: (c) => {
          c.gold(-40, 'インプへのボーナス');
          c.sat(c.actor, 15);
          return 'あとで帳簿を確かめたら、まったくのデタラメだった。インプは上機嫌でスキップしている。';
        },
      },
      {
        label: '帳簿を確認する',
        hint: (c) => `見抜ける確率 ${pct(hasResearch(c.st, 'imp_detector') ? 0.95 : 0.65)}`,
        run: (c) => {
          if (c.dice(hasResearch(c.st, 'imp_detector') ? 0.95 : 0.65)) {
            c.loyal(c.actor, 6);
            c.sat(c.actor, -3);
            return `${c.name}「ちぇ〜、バレたか！ さすが支配人だね〜」 なぜか忠誠心が上がった。`;
          }
          c.gold(-25, 'インプの口車');
          return '帳簿の数字が巧妙に書き換えられていて見抜けなかった。なぜか25G払う流れになった。';
        },
      },
      {
        label: '叱る',
        run: (c) => {
          c.sat(c.actor, -8);
          c.loyal(c.actor, 3);
          return `${c.name}「はーい…」 反省しているフリをしている。`;
        },
      },
    ],
  },
  {
    id: 'imp_intel',
    title: 'インプの耳よりな情報',
    when: 'day',
    speaker: 'actor',
    cooldown: 4,
    actor: (st) => anyOf(st, 'imp'),
    weight: (st) => {
      const r = nextRaid(st);
      return sp(st, 'imp').length > 0 && r && r.day - st.day <= 2 && !st.flags.raidWeak ? 3.5 : 0;
    },
    text: (c) => `${c.name}「次に来る勇者たちの弱点、知ってるんだ〜。聞きたい？ 30Gでいいよ♪」`,
    choices: (c) => [
      {
        label: '30Gで買う',
        enabled: (c) => c.st.gold >= 30,
        run: (c) => {
          c.gold(-30, '情報料');
          c.st.flags.raidWeak = 1;
          c.note('次の襲撃の勇者が弱った状態で来る', true);
          return '「勇者たち、宿屋の名物料理でお腹を壊してるんだって〜」 本当かどうかはさておき、勇者の体力が減っているらしい。';
        },
      },
      {
        label: 'いらない',
        run: (c) => {
          c.sat(c.actor, -3);
          return `${c.name}「ふーん。後悔しても知らないよ〜？」`;
        },
      },
    ],
  },
  {
    id: 'union',
    title: '魔物労働組合、結成！',
    when: 'day',
    speaker: 'other',
    cooldown: 8,
    weight: (st) => (st.monsters.length >= 6 && avgSat(st) < 52 && st.day >= 4 ? 4 : 0),
    text: () => '魔物たちがハチマキを巻いてプラカードを掲げている。「待遇改善！」「残業反対！」「ごはん大盛り！」',
    choices: (c) => [
      {
        label: 'ボーナスを支給する',
        hint: (c) => `${c.st.monsters.length * 10}G`,
        enabled: (c) => c.st.gold >= c.st.monsters.length * 10,
        run: (c) => {
          c.gold(-c.st.monsters.length * 10, '臨時ボーナス');
          c.satAll(14);
          c.loyalAll(4);
          return 'ワーッと歓声が上がった。組合はその日のうちに解散した。';
        },
      },
      {
        label: '全員の給料を上げる（+15%）',
        run: (c) => {
          for (const m of c.st.monsters) m.wage = Math.max(1, Math.round(m.wage * 1.15));
          c.note('全員の日給 +15%', false);
          c.satAll(18);
          c.loyalAll(6);
          return '魔物たちが胴上げしてくれた。支配人、ちょっと高く上がりすぎです。';
        },
      },
      {
        label: '突っぱねる',
        hint: (c) => `成功率 ${pct(avgSat(c.st) / 100 + 0.15)}`,
        run: (c) => {
          if (c.dice(avgSat(c.st) / 100 + 0.15)) {
            c.satAll(-4);
            return '支配人の威圧に組合はしぶしぶ解散した。…空気が重い。';
          }
          c.satAll(-10);
          for (const m of c.st.monsters) {
            if (m.act === 'work') {
              m.act = 'rest';
              m.actT = 150;
            }
          }
          return 'ストライキに突入！ 魔物たちが座り込みを始めた。しばらく仕事にならない…。';
        },
      },
    ],
  },
  {
    id: 'tax',
    title: '魔界税務署の査察',
    when: 'day',
    speaker: 'other',
    cooldown: 9,
    weight: (st) => (st.day >= 5 && st.gold >= 150 ? 2.5 : 0),
    data: (st) => ({ amount: Math.max(50, Math.round(st.gold * 0.12)) }),
    text: (c) => `税務官「魔界税務署です。帳簿を拝見します。…追徴課税 ${c.num('amount')}G ですね」 メガネがキラリと光った。`,
    choices: (c) => [
      {
        label: '素直に払う',
        run: (c) => {
          c.gold(-c.num('amount'), '税金');
          c.rep(2);
          return '税務官「ご協力ありがとうございました」 優良納税旅館として表彰された。';
        },
      },
      {
        label: 'インプにごまかさせる',
        hint: () => `成功率 ${pct(0.55)}`,
        enabled: (c) => hasImp(c.st),
        run: (c) => {
          if (c.dice(0.55)) {
            c.sat(anyOf(c.st, 'imp'), 6);
            return 'インプの巧みな話術で、税務官は首をかしげながら帰っていった。';
          }
          c.gold(-c.num('amount') * 2, '税金＋罰金');
          c.rep(-4);
          return '税務官「これは…二重帳簿ですね？」 罰金込みで倍額を取られた。';
        },
      },
      {
        label: 'ゴブリンに帳簿を隠させる',
        hint: () => `成功率 ${pct(0.45)}`,
        enabled: (c) => sp(c.st, 'goblin').length > 0,
        run: (c) => {
          if (c.dice(0.45)) return 'ゴブリンが帳簿を隠し通した。…ところで帳簿はどこに隠したのだろう。';
          c.gold(-Math.round(c.num('amount') * 1.6), '税金＋罰金');
          c.rep(-3);
          return 'ゴブリンの寝床から帳簿と一緒に旅館の備品が大量に見つかり、話がややこしくなった。';
        },
      },
    ],
  },
  {
    id: 'merchant',
    title: '怪しい行商人',
    when: 'day',
    speaker: 'merchant',
    cooldown: 3,
    weight: (st) => (st.day >= 2 ? 3 : 0),
    data: (st) => {
      const keys = shuffle(st.rng, OFFERS.map((o) => o.key)).slice(0, 3);
      return { a: keys[0], b: keys[1], c: keys[2] };
    },
    text: () => '行商人「ヒッヒッヒ… 魔界の珍品はいかがかね？ 今日だけの特別価格だよ」',
    choices: (c) => {
      const out: Choice[] = [];
      for (const k of ['a', 'b', 'c']) {
        const o = OFFERS.find((x) => x.key === c.ev.data[k]);
        if (!o) continue;
        out.push({
          label: o.label,
          hint: () => `${o.price}G`,
          enabled: (c) => c.st.gold >= o.price,
          run: (c) => {
            c.gold(-o.price, '行商人から購入');
            return o.run(c);
          },
        });
      }
      out.push({ label: '何も買わない', run: () => '行商人「またのお越しを… ヒッヒッ」 霧のように消えていった。' });
      return out;
    },
  },
  {
    id: 'love',
    title: '魔物の恋',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 8,
    actor: (st) => {
      const c = st.monsters.filter((m) => m.sat > 55 && !m.quitting);
      return c.length >= 2 ? pick(st.rng, c) : undefined;
    },
    other: (st, a) => {
      const c = st.monsters.filter((m) => m.sat > 50 && m !== a && !m.quitting);
      return c.length ? pick(st.rng, c) : undefined;
    },
    weight: (st) => (st.monsters.length >= 4 ? 1.8 : 0),
    text: (c) => `支配人、${c.name}（${c.actor ? SPECIES[c.actor.species].name : ''}）と${c.oname}（${c.other ? SPECIES[c.other.species].name : ''}）が、どうもいい感じのようです。種族の壁を越えて…。`,
    choices: () => [
      {
        label: '盛大に祝福する',
        hint: () => '30G',
        enabled: (c) => c.st.gold >= 30,
        run: (c) => {
          c.gold(-30, 'お祝い');
          c.sat(c.actor, 15);
          c.sat(c.other, 15);
          c.loyal(c.actor, 10);
          c.loyal(c.other, 10);
          c.satAll(2, (m) => m !== c.actor && m !== c.other, 'まわりの魔物');
          return '旅館中がお祝いムードに包まれた。ホネガワが泣いている（涙腺はない）。';
        },
      },
      {
        label: 'そっと見守る',
        run: (c) => {
          c.sat(c.actor, 6);
          c.sat(c.other, 6);
          return '二人は今日も仲良く働いている。いいことだ。';
        },
      },
      {
        label: '職場恋愛禁止！',
        run: (c) => {
          c.sat(c.actor, -12);
          c.sat(c.other, -12);
          return 'ブラック旅館の噂が少し広まった気がする。';
        },
      },
    ],
  },
  {
    id: 'banquet',
    title: '宴会の提案',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 6,
    weight: (st) => (st.monsters.length >= 4 && st.food >= 30 && avgSat(st) < 70 ? 2.2 : 0),
    text: () => '支配人、最近みな働きづめです。たまには宴会でもいかがでしょう。…私は飲んでも骨の間から漏れますが。',
    choices: () => [
      {
        label: '盛大にやる',
        hint: () => '食料-30・60G',
        enabled: (c) => c.st.food >= 30 && c.st.gold >= 60,
        run: (c) => {
          c.food(-30);
          c.gold(-60, '宴会費');
          c.satAll(12);
          c.loyalAll(3);
          return '旅館の大宴会！ ドラゴンが火を吹き、スライムが踊り、ゾンビが歌った。最高の夜だった。';
        },
      },
      {
        label: 'ささやかにやる',
        hint: () => '食料-12',
        enabled: (c) => c.st.food >= 12,
        run: (c) => {
          c.food(-12);
          c.satAll(5);
          return 'ささやかながら楽しいひとときだった。';
        },
      },
      {
        label: '今はやめておく',
        run: (c) => {
          c.satAll(-2);
          return 'ホネガワ「…承知しました」 カタカタと寂しそうに去っていった。';
        },
      },
    ],
  },
  {
    id: 'leak',
    title: '雨漏り',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 5,
    data: (st) => {
      const rooms = facilityRooms(st);
      return { room: rooms.length ? pick(st.rng, rooms).id : -1 };
    },
    weight: (st) => (facilityRooms(st).length >= 2 ? 1.8 : 0),
    text: (c) => {
      const r = roomById(c.st, c.num('room'));
      return `支配人、${r?.facility ? FACILITIES[r.facility].name : '部屋'}で雨漏りです！ ボロ旅館なので仕方ありませんが…。`;
    },
    choices: () => [
      {
        label: 'すぐ修理する',
        hint: () => '資材-10',
        enabled: (c) => c.st.mat >= 10,
        run: (c) => {
          c.mat(-10);
          return 'ゴブリンたちがあっという間に直してくれた。';
        },
      },
      {
        label: 'バケツを置いておく',
        run: (c) => {
          const r = roomById(c.st, c.num('room'));
          if (r) r.dirt = clamp(r.dirt + 50, 0, 100);
          c.note('部屋が汚れた', false);
          if (c.dice(0.5)) {
            c.satAll(-3, (m) => m.job.kind === 'work' && m.job.room === c.num('room'), 'そこで働く魔物');
            return 'ポタ…ポタ…。そこで働く魔物たちのテンションが下がっている。';
          }
          return 'スライムがバケツの水を飲み干した。結果オーライ。';
        },
      },
    ],
  },
  {
    id: 'gourmet',
    title: '魔界グルメ誌の取材',
    when: 'day',
    speaker: 'guest',
    cooldown: 8,
    weight: (st) => (hasFacility(st, 'kitchen') && st.day >= 3 ? 2 : 0),
    text: () => '記者「魔界グルメ誌です！ 噂の湯けむり旅館の食堂を取材させてください！」 星の数で評判が大きく変わりそうだ。',
    choices: (c) => {
      const k = facilityRooms(c.st, 'kitchen')[0];
      const cooks = k ? c.st.monsters.filter((m) => m.job.kind === 'work' && m.job.room === k.id).length : 0;
      const p = 0.35 + (k?.level ?? 1) * 0.1 + cooks * 0.08 + (hasResearch(c.st, 'gourmet') ? 0.2 : 0);
      const out: Choice[] = [
        {
          label: '最高の料理を出す',
          hint: () => `食料-20 / 成功率 ${pct(p)}`,
          enabled: (c) => c.st.food >= 20,
          run: (c) => {
            c.food(-20);
            if (c.dice(p)) {
              c.rep(8);
              return '記事「湯けむり旅館の食堂、三ツ星！ 魔物の真心がこもった味」 予約が殺到しそうだ！';
            }
            c.rep(-2);
            return '記事「味は普通。店員の目つきが怖い」 …まあ魔物の旅館なので。';
          },
        },
      ];
      if (sp(c.st, 'dragon').length > 0)
        out.push({
          label: 'ドラゴンのブレス焼きを出す',
          hint: () => `成功率 ${pct(0.65)}`,
          run: (c) => {
            if (c.dice(0.65)) {
              c.rep(12);
              return '記事「ドラゴンの炎で一瞬で焼き上げる絶品肉！ 魔界の新名物誕生！」 大評判だ！';
            }
            c.rep(-4);
            return '肉ごと記者のメガネが溶けた。記事は書かれなかった（書けなかった）。';
          },
        });
      out.push({ label: '取材を断る', run: () => '記者「残念です〜」 次の店へ去っていった。' });
      return out;
    },
  },
  {
    id: 'spy',
    title: '勇者のスパイ',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 6,
    weight: (st) => {
      const r = nextRaid(st);
      return r && r.day - st.day <= 1 && st.day >= 4 && (hasFacility(st, 'kitchen') || hasFacility(st, 'onsen')) ? 2.2 : 0;
    },
    text: () => '支配人、客の中に勇者のスパイが紛れ込んでいるようです。メモ帳に旅館の見取り図を描いています…！',
    choices: (c) => [
      {
        label: '捕まえる',
        hint: (c) => `成功率 ${pct(0.55 + (hasImp(c.st) ? 0.2 : 0))}`,
        run: (c) => {
          if (c.dice(0.55 + (hasImp(c.st) ? 0.2 : 0))) {
            c.st.flags.raidWeak = 1;
            c.rep(1);
            c.note('次の襲撃の勇者が弱った状態で来る', true);
            return 'スパイを捕まえ、勇者たちの作戦を聞き出した！ 次の襲撃は有利に戦えそうだ。';
          }
          c.rep(-3);
          return '捕まえたのはただの観光客だった。「訴えますよ！」 評判が下がった。';
        },
      },
      {
        label: '偽の見取り図をつかませる',
        hint: () => `インプが必要 / 成功率 ${pct(0.7)}`,
        enabled: (c) => hasImp(c.st),
        run: (c) => {
          if (c.dice(0.7)) {
            c.st.flags.raidSlow = 1;
            c.note('次の襲撃の勇者が道に迷って遅くなる', true);
            return 'インプが描いた「迷宮の見取り図」をつかませた。勇者たちは迷うだろう。';
          }
          return 'スパイ「…この旅館、こんなに広くないですよね？」 見抜かれた。';
        },
      },
      {
        label: '放っておく',
        run: (c) => {
          c.st.flags.raidStrong = 1;
          c.note('次の襲撃の勇者の攻撃力が上がる', false);
          return 'スパイは見取り図を持ち帰った。勇者たちは旅館の構造を知って来るだろう…。';
        },
      },
    ],
  },
  {
    id: 'raise',
    title: '昇給の直談判',
    when: 'day',
    speaker: 'actor',
    cooldown: 4,
    actor: (st) => {
      const c = st.monsters.filter((m) => (m.traits.includes('ambitious') || m.traits.includes('greedy')) && m.days >= 3 && (st.flags[`raise_${m.id}`] ?? -99) < st.day - 5);
      return c.length ? pick(st.rng, c) : undefined;
    },
    weight: (st) => (st.monsters.some((m) => (m.traits.includes('ambitious') || m.traits.includes('greedy')) && m.days >= 3) ? 2.5 : 0),
    text: (c) => `${c.name}「支配人！ 自分、これだけ頑張ってるんすから、給料上げてほしいっす！」`,
    choices: (c) => [
      {
        label: '昇給する（+25%）',
        hint: (c) => `日給 ${c.actor?.wage}G → ${Math.round((c.actor?.wage ?? 0) * 1.25)}G`,
        run: (c) => {
          c.wage(c.actor, 1.25);
          c.sat(c.actor, 15);
          c.loyal(c.actor, 8);
          return `${c.name}「やったー！ 一生ついていきます！」`;
        },
      },
      {
        label: '「成果を出したらね」',
        run: (c) => {
          c.sat(c.actor, -6);
          if (c.actor) c.st.flags[`raise_${c.actor.id}`] = c.st.day;
          return `${c.name}「…はーい」 ちょっと不満そうだ。`;
        },
      },
      {
        label: '断る',
        run: (c) => {
          c.sat(c.actor, -12);
          c.loyal(c.actor, -6);
          return `${c.name}「ブラック旅館だ…」 小声でつぶやいた。`;
        },
      },
    ],
  },
  {
    id: 'rival',
    title: 'ライバル旅館の挑発',
    when: 'day',
    speaker: 'honegawa',
    cooldown: 9,
    weight: (st) => (st.day >= 6 ? 1.6 : 0),
    text: () => '隣の山の温泉宿が「新人支配人の宿はボロ屋敷」と魔界中に言いふらしているそうです。…許せませんね。',
    choices: () => [
      {
        label: '旅館を飾り立てて対抗する',
        hint: () => '100G',
        enabled: (c) => c.st.gold >= 100,
        run: (c) => {
          c.gold(-100, '旅館の装飾');
          c.rep(6);
          return '金ピカの看板とドクロの電飾を設置した。悪趣味だが、魔界ではウケた。';
        },
      },
      {
        label: 'インプに悪い噂を流させる',
        hint: () => `成功率 ${pct(0.6)}`,
        enabled: (c) => hasImp(c.st),
        run: (c) => {
          if (c.dice(0.6)) {
            c.rep(6);
            return '「隣の宿の主人、実はカツラ」という噂が大流行。こちらの評判は相対的に上がった。';
          }
          c.rep(-4);
          return '噂の出どころがバレた。こちらの評判が下がった。';
        },
      },
      {
        label: '無視する',
        run: (c) => {
          c.rep(-2);
          return '大人の対応…のつもりだったが、魔界では「言い返せない支配人」扱いされた。';
        },
      },
    ],
  },
  {
    id: 'loan',
    title: '魔界銀行のご提案',
    when: 'day',
    speaker: 'banker',
    cooldown: 6,
    weight: (st) => (st.gold < 120 && !st.flags.loanDue && st.day >= 2 ? 4 : 0),
    text: () => '銀行員「お困りのようですね… 魔界銀行が300Gご融資しましょう。返済は5日後に360G。ヒッヒッ」',
    choices: () => [
      {
        label: '借りる',
        run: (c) => {
          c.gold(300, '魔界銀行の融資');
          c.st.flags.loanDue = c.st.day + 5;
          c.note('5日後に360Gを自動返済', false);
          return '銀行員「ご利用ありがとうございます。返済が滞ったら… わかってますね？」';
        },
      },
      { label: '断る', run: () => '銀行員「またいつでも… ヒッヒッ」' },
    ],
  },
  {
    id: 'slime_king',
    title: 'スライム合体計画',
    when: 'day',
    speaker: 'actor',
    cooldown: 10,
    actor: (st) => anyOf(st, 'slime'),
    weight: (st) => (sp(st, 'slime').length >= 5 && !st.monsters.some((m) => m.name === 'キングスライム') ? 1.6 : 0),
    text: (c) => `${c.name}「ぷるる！ みんなで合体したら、もっと強くなれる気がするぷる！」 スライムたちが期待の目で見ている。`,
    choices: () => [
      {
        label: '5匹で合体させる',
        run: (c) => {
          const list = sp(c.st, 'slime').sort((a, b) => a.level - b.level).slice(0, 5);
          const lv = Math.max(...list.map((m) => m.level)) + 3;
          const base = list[0];
          for (const m of list) removeMonster(c.st, m, false);
          const k = c.hire('slime', { rare: true, level: lv, floor: base.floor, x: base.x });
          k.name = 'キングスライム';
          k.sat = 80;
          k.loyal = 80;
          emit({ k: 'shake', amp: 8 });
          return 'ぷるるるるるん！！ まばゆい光とともに、王冠をかぶった巨大スライムが誕生した！';
        },
      },
      {
        label: 'やめさせる',
        run: (c) => {
          c.satAll(-3, (m) => m.species === 'slime', 'スライムたち');
          return 'スライムたちはしょんぼりと元の形に戻った。';
        },
      },
    ],
  },
  {
    id: 'cursed_sword',
    title: 'しゃべる剣',
    when: 'day',
    speaker: 'honegawa',
    once: true,
    weight: (st) => (st.stats.heroesDefeated >= 4 ? 2.5 : 0),
    text: () => '勇者が落としていった剣が、夜な夜な「我を使え…」とささやくのです。正直、うるさいです。',
    choices: () => [
      {
        label: '支配人が装備する',
        hint: () => `成功率 ${pct(0.6)}`,
        run: (c) => {
          if (c.dice(0.6)) {
            c.st.lordHpMax += 180;
            c.st.lordHp = c.st.lordHpMax;
            c.note('支配人の最大体力 +180', true);
            return '剣「…ほう、なかなかの魔力だ。仕えてやろう」 支配人が一段とたくましくなった。';
          }
          c.st.lordHpMax = Math.max(200, c.st.lordHpMax - 60);
          c.st.lordHp = Math.min(c.st.lordHp, c.st.lordHpMax);
          c.note('支配人の最大体力 -60（呪い）', false);
          return '剣「肩こりの呪いをかけてやった」 支配人の肩がずっと重い。';
        },
      },
      {
        label: '研究室で解析する',
        enabled: (c) => hasFacility(c.st, 'lab'),
        run: (c) => {
          c.st.rp += 60;
          c.note('研究ポイント +60', true);
          return '剣「ちょ、分解しないで！」 貴重な研究データが手に入った。';
        },
      },
      {
        label: '売り払う',
        run: (c) => {
          c.gold(150, 'しゃべる剣の売却');
          return '骨董屋「しゃべる剣！ レアものですな！」 高く売れた。';
        },
      },
    ],
  },
  {
    id: 'onsen_source',
    title: '新しい源泉',
    when: 'day',
    speaker: 'actor',
    once: true,
    actor: (st) => st.monsters[0],
    weight: (st) => (hasFacility(st, 'onsen') && hasFacility(st, 'mine') ? 2 : 0),
    text: (c) => `${c.name}「支配人！ 鉱山を掘ってたら、なんかアツアツのお湯が湧いてきたっす！」`,
    choices: () => [
      {
        label: '温泉に引く',
        hint: () => `資材-15 / 成功率 ${pct(0.65)}`,
        enabled: (c) => c.st.mat >= 15,
        run: (c) => {
          c.mat(-15);
          if (c.dice(0.65)) {
            c.st.flags.onsenPlus = 1;
            c.rep(5);
            return '極上の源泉かけ流し！ 「湯けむりの湯」として魔界で評判になった。';
          }
          return '引いてみたら、ただのぬるま湯だった。スライムは喜んでいる。';
        },
      },
      { label: '危ないので埋める', run: () => 'もったいない気もするが、安全第一だ。' },
    ],
  },
  // ------------------------------------------------------------ 朝のイベント
  {
    id: 'resign',
    title: '退職届',
    when: 'morning',
    speaker: 'actor',
    weight: () => 0, // 精算で予約される
    text: (c) => `${c.name}「…支配人、お世話になりました。今日限りで辞めさせていただきます」 机に「退職届」と書かれた紙が置かれた。`,
    choices: (c) => [
      {
        label: '引き止める（慰労金）',
        hint: (c) => `${(c.actor?.wage ?? 5) * 5}G / 成功率 ${pct(0.55 + (c.actor?.loyal ?? 0) / 200)}`,
        enabled: (c) => c.st.gold >= (c.actor?.wage ?? 5) * 5,
        run: (c) => {
          c.gold(-(c.actor?.wage ?? 5) * 5, '慰労金');
          if (c.dice(0.55 + (c.actor?.loyal ?? 0) / 200)) {
            if (c.actor) c.actor.quitting = false;
            c.sat(c.actor, 25);
            c.loyal(c.actor, 15);
            return `${c.name}「…そこまで言うなら、もう少しだけ頑張ってみます」`;
          }
          c.fire(c.actor);
          return `${c.name}「お気持ちだけいただきます」 慰労金を握りしめて去っていった。`;
        },
      },
      {
        label: '昇給を約束する（+30%）',
        hint: () => `成功率 ${pct(0.85)}`,
        run: (c) => {
          if (c.dice(0.85)) {
            if (c.actor) c.actor.quitting = false;
            c.wage(c.actor, 1.3);
            c.sat(c.actor, 22);
            c.loyal(c.actor, 12);
            return `${c.name}「…本当ですね？ 約束ですよ」 退職届をビリビリに破いた。`;
          }
          c.fire(c.actor);
          return `${c.name}「お金の問題じゃないんです…」`;
        },
      },
      {
        label: '笑顔で送り出す',
        run: (c) => {
          c.fire(c.actor);
          c.satAll(-2, (m) => m !== c.actor, '残った魔物');
          return `${c.name}「今までありがとうございました」 寂しげに玄関を出ていった。`;
        },
      },
    ],
  },
  {
    id: 'egg_hatch',
    title: '卵が孵った！',
    when: 'morning',
    speaker: 'honegawa',
    weight: () => 0,
    data: (st) => ({ sp: weighted(st.rng, [['dragon', 3], ['mimic', 2], ['imp', 2], ['slime', 1], ['goblin', 1]] as const) }),
    text: () => 'ピキッ… パリーン！ 謎の卵から何かが生まれました！',
    choices: (c) => [
      {
        label: '名前をつけて迎え入れる',
        run: (c) => {
          const s = String(c.ev.data.sp) as SpeciesKey;
          const m = c.hire(s, { rare: chance(c.st.rng, 0.5), floor: 0, x: 60 });
          m.loyal = 90;
          m.sat = 85;
          m.wage = Math.max(1, Math.round(m.wage * 0.5));
          c.note('生まれたての赤ちゃんなので給料は半額', true);
          return `生まれたのは${SPECIES[s].name}の赤ちゃんだった！ 支配人を親だと思っているようだ。`;
        },
      },
    ],
  },
  {
    id: 'letter',
    title: '先代支配人からの手紙',
    when: 'morning',
    speaker: 'previous',
    weight: () => 0,
    data: (st) => ({ n: st.day }),
    text: (c) => {
      const n = c.num('n');
      if (n <= 5)
        return '「やあ新支配人くん！ 南の島は最高だぞ！ 旅館のことは任せた！ 魔物たちはクセが強いが、根はいいやつらだ。たぶん。 ―先代より　追伸：お小遣いを同封しておく」';
      if (n <= 15)
        return '「調子はどうかね？ こちらは毎日ビーチでトロピカルジュースだ。そういえば、勇者は温泉に弱いぞ。わしも昔よく足止めされたものだ。 ―先代より」';
      return '「いよいよ伝説の勇者が動き出したらしいな。ま、君なら大丈夫だろう！ わしはそのころ二度目のバカンスだ。健闘を祈る！ ―先代より　追伸：日焼けしすぎた」';
    },
    choices: (c) => [
      {
        label: 'ありがたく受け取る',
        run: (c) => {
          const n = c.num('n');
          c.gold(n <= 5 ? 150 : n <= 15 ? 200 : 300, '先代からの仕送り');
          return 'ホネガワ「先代様は相変わらずですな…」 手紙からは日焼け止めの匂いがした。';
        },
      },
    ],
  },
  {
    id: 'lost_child',
    title: '迷子の見習い勇者',
    when: 'morning',
    speaker: 'hero',
    cooldown: 10,
    weight: (st) => (st.day >= 3 ? 1 : 0),
    text: () => '玄関の前で、見習い勇者の子どもが泣いています。「うぇーん、勇者の試験に来たのに道に迷ったよぅ…」',
    choices: () => [
      {
        label: '家まで送り届ける',
        run: (c) => {
          c.gold(90, '王国からの謝礼');
          c.rep(-1);
          return '数日後、王国から丁寧なお礼状と謝礼が届いた。「魔界の旅館の支配人様へ　ありがとうございました」 …魔界での評判はちょっと下がった。';
        },
      },
      {
        label: '牢屋に入れる',
        enabled: (c) => hasFacility(c.st, 'prison'),
        run: (c) => {
          const r = facilityRooms(c.st, 'prison')[0];
          c.st.prisoners.push({ id: c.st.nextId++, cls: 'novice', name: '見習い勇者', level: 1, room: r.id, days: 0, x: 0.4 });
          c.rep(2);
          return '「こわくないもん…」 牢屋でおやつを出したら泣き止んだ。身代金が届くだろう。';
        },
      },
      {
        label: '旅館を見学させてあげる',
        run: (c) => {
          c.satAll(3);
          c.rep(1);
          return '魔物たちが張り切って案内した。「将来は魔界の旅館で働く！」と言って帰っていった。';
        },
      },
    ],
  },
  {
    id: 'loan_due',
    title: '魔界銀行の取り立て',
    when: 'morning',
    speaker: 'banker',
    weight: () => 0,
    text: () => '銀行員「お約束の日ですね。360G、きっちり返していただきますよ… ヒッヒッ」',
    choices: () => [
      {
        label: '返済する',
        run: (c) => {
          c.gold(-360, '融資の返済');
          delete c.st.flags.loanDue;
          return '銀行員「毎度ありがとうございます」 （借金状態になると3日で差し押さえなので注意）';
        },
      },
    ],
  },
];

export function eventDef(id: string): EventDef | undefined {
  return EVENTS.find((e) => e.id === id);
}

function onCooldown(st: GameState, e: EventDef): boolean {
  const last = st.flags[`ev_${e.id}`];
  if (e.once && last !== undefined) return true;
  if (last !== undefined && e.cooldown && st.day - last < e.cooldown) return true;
  return false;
}

export function makePending(st: GameState, e: EventDef, actor?: Monster, other?: Monster): PendingEvent {
  const a = actor ?? e.actor?.(st);
  const o = other ?? e.other?.(st, a);
  return { id: e.id, actor: a?.id ?? -1, other: o?.id ?? -1, data: e.data ? e.data(st) : {} };
}

/** 昼のイベント抽選 */
export function rollDayEvent(st: GameState): PendingEvent | null {
  const cands: [EventDef, number][] = [];
  for (const e of EVENTS) {
    if (e.when !== 'day' || onCooldown(st, e)) continue;
    const w = e.weight(st);
    if (w > 0) cands.push([e, w]);
  }
  if (cands.length === 0) return null;
  const e = weighted(st.rng, cands);
  const p = makePending(st, e);
  if ((e.actor && p.actor < 0) || (e.other && p.other < 0)) return null;
  return p;
}

/** 朝に起きるイベントを積む */
export function queueMorningEvents(st: GameState): void {
  const q: PendingEvent[] = [];
  if (st.day === 3 || st.day === 13 || st.day === 23) q.push(makePending(st, eventDef('letter')!));
  if (st.flags.loanDue && st.day >= st.flags.loanDue) q.push(makePending(st, eventDef('loan_due')!));
  if (st.flags.eggDay && st.day >= st.flags.eggDay) {
    delete st.flags.eggDay;
    q.push(makePending(st, eventDef('egg_hatch')!));
  }
  for (const m of st.monsters) if (m.quitting && m.act !== 'leave') q.push(makePending(st, eventDef('resign')!, m));
  const lost = eventDef('lost_child')!;
  if (!onCooldown(st, lost) && lost.weight(st) > 0 && chance(st.rng, 0.08)) q.push(makePending(st, lost));
  st.events.push(...q);
}

export interface EventView {
  def: EventDef;
  ctx: EvCtx;
  title: string;
  text: string;
  choices: { label: string; hint: string; enabled: boolean }[];
}

export function viewEvent(st: GameState, ev: PendingEvent): EventView | null {
  const def = eventDef(ev.id);
  if (!def) return null;
  const ctx = new EvCtx(st, ev);
  if (ev.actor >= 0 && !ctx.actor) return null; // 魔物がいなくなった
  const choices = def.choices(ctx).map((ch) => ({
    label: ch.label,
    hint: ch.hint ? ch.hint(ctx) : '',
    enabled: ch.enabled ? ch.enabled(ctx) : true,
  }));
  return { def, ctx, title: def.title, text: def.text(ctx), choices };
}

export interface EventResult {
  text: string;
  lines: EffectLine[];
  roll: RollInfo | null;
}

export function resolveEvent(st: GameState, ev: PendingEvent, idx: number): EventResult {
  const def = eventDef(ev.id)!;
  const ctx = new EvCtx(st, ev);
  const choices = def.choices(ctx);
  const ch = choices[idx] ?? choices[choices.length - 1];
  const text = ch.run(ctx);
  st.flags[`ev_${def.id}`] = st.day;
  st.stats.eventsSeen++;
  const i = st.events.indexOf(ev);
  if (i >= 0) st.events.splice(i, 1);
  logMsg(st, `「${def.title}」→ ${ch.label}`, 'info');
  return { text, lines: ctx.lines, roll: ctx.roll };
}

/** 選択できない／対象が消えたイベントを捨てる */
export function dropEvent(st: GameState, ev: PendingEvent): void {
  const i = st.events.indexOf(ev);
  if (i >= 0) st.events.splice(i, 1);
}

export { countSpecies };
