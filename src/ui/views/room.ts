// 部屋の詳細：建設・強化・働き手・警備・罠
import { B } from '../../sim/balance';
import {
  assignJob,
  buildCost,
  buildFacility,
  kitchenRequired,
  canPay,
  clearRubble,
  demolish,
  guardCount,
  installTrap,
  maxLevel,
  moveBlock,
  moveCost,
  moveFacility,
  moveSynergyPreview,
  rearmTrap,
  removeTrap,
  trapAvailable,
  upgradeFacility,
} from '../../sim/commands';
import { FACILITIES, FACILITY_ORDER, PRISON_CAP } from '../../sim/data/facilities';
import { RESEARCH, TRAPS, TRAP_ORDER } from '../../sim/data/research';
import { SPECIES } from '../../sim/data/species';
import { bedNeed } from '../../sim/monsters';
import { facilityRooms, previewSynergies, roomById, slotsOf, synergiesOf, workersOf } from '../../sim/state';
import type { FacilityKey, Monster, Room, TrapKey } from '../../sim/types';
import { btn, costTag, h, ic, meter, stars, View } from '../dom';
import { heroPortrait, monsterFace, roomThumb } from '../portraits';
import type { UI } from '../ui';
import { aptMark, jobLabel, monsterRow, portrait } from './common';

export class RoomView extends View {
  id: number;
  constructor(
    private ui: UI,
    id: number,
  ) {
    super('room-view');
    this.id = id;
  }

  private get r(): Room | undefined {
    return this.ui.st ? roomById(this.ui.st, this.id) : undefined;
  }

  override title(): string {
    const r = this.r;
    if (!r) return '';
    if (r.kind === 'facility' && r.facility) return FACILITIES[r.facility].name;
    return r.kind === 'rubble' ? '瓦礫の山' : '空き部屋';
  }

  subtitle(): string {
    const r = this.r;
    return r ? `${r.floor + 1}階・${r.col + 1}番目の部屋` : '';
  }

  signature(): string {
    const st = this.ui.st;
    const r = this.r;
    if (!st || !r) return 'none';
    const ws = st.monsters
      .filter((m) => m.job.kind !== 'none' && m.job.room === r.id)
      .map((m) => `${m.id}${m.job.kind[0]}`)
      .join(',');
    return [r.kind, r.facility, r.level, r.build > 0, r.buildKind, r.trap, r.trapArmed, ws, st.phase === 'raid', st.researchDone.length, st.prisoners.length, st.prisoners.reduce((a, p) => a + (p.unguarded ?? 0), 0), facilityRooms(st, 'trapshop').length].join('|');
  }

  build(): void {
    const st = this.ui.st;
    const r = this.r;
    if (!st || !r) return;
    const raid = st.phase === 'raid';
    if (r.kind === 'rubble') return this.buildRubble(r);
    if (r.kind === 'empty') {
      if (!raid) this.buildChoices(r);
      this.buildGuards(r);
      this.buildTrap(r);
      return;
    }
    this.buildFacility(r);
  }

  // ------------------------------------------------ 瓦礫
  private buildRubble(r: Room): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const card = h('div', { class: 'card row top' }, h('div', { class: 'thumb' }, h('img', { src: roomThumb('rubble'), alt: '' })), h('div', { class: 'grow desc', text: '天井が崩れて瓦礫で埋まっている。片付ければ空き部屋になり、施設を建てられる。資材も少し回収できる。' }));
    this.root.append(card);
    if (r.build > 0) {
      const m = meter('prog light');
      this.root.append(h('div', { class: 'card col' }, h('div', { class: 'h4', text: '撤去作業中…' }), m.el));
      this.bind(() => m.set(1 - r.build / Math.max(1, r.buildTotal), `残り ${Math.ceil(r.build)} 分`));
      return;
    }
    const b = btn([ic('build', 'sm'), '瓦礫を撤去する', costTag(B.CLEAR_COST)], () => g.cmd(clearRubble(st, r.id)), 'gold wide');
    this.bind(() => (b.disabled = st.gold < B.CLEAR_COST || st.phase === 'raid'));
    this.root.append(b, h('div', { class: 'small muted', text: '撤去は営業時間中（昼）に進みます。' }));
  }

  // ------------------------------------------------ 空き部屋：建てる施設を選ぶ
  private buildChoices(r: Room): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    this.root.append(h('div', { class: 'section-title' }, ic('build', 'sm'), 'この部屋に建てる'));
    const list = h('div', { class: 'list' });
    // 1日目は食堂が先（ほかは食堂のあと）
    const first = kitchenRequired(st);
    if (first) this.root.append(h('div', { class: 'card alert small', style: 'font-weight:800;margin-bottom:8px' }, ic('warn', 'sm'), ' 最初は「食堂」を建てましょう。お客さんに料理を出して稼ぐ、魔王城の稼ぎ頭です。ほかの施設は食堂のあとで建てられます。'));
    const order = first ? (['kitchen', ...FACILITY_ORDER.filter((k) => k !== 'kitchen')] as FacilityKey[]) : FACILITY_ORDER;
    for (const key of order) {
      const lockedFirst = first && key !== 'kitchen';
      const def = FACILITIES[key];
      const [gold, mat] = buildCost(key, 1);
      const syn = previewSynergies(st, r, key);
      const chips = h('div', { class: 'chips' });
      for (const s of syn) chips.append(h('span', { class: `chip ${s.bad ? 'bad' : 'good'}`, title: s.desc }, ic(s.bad ? 'warn' : 'heart'), s.name));
      const extra = this.facilityNote(key);
      const buildBtn = btn([ic('build', 'sm'), '建設'], () => {
        if (g.cmd(buildFacility(st, r.id, key))) {
          g.audio.sfx('click');
          this.ui.coach.onBuilt(key);
        }
      }, 'red small', { 'data-tut': `build-${key}` });
      this.bind(() => (buildBtn.disabled = !canPay(st, gold, mat) || (key !== 'kitchen' && kitchenRequired(st))));
      if (lockedFirst) buildBtn.replaceChildren('食堂のあと');
      const c = costTag(gold, mat);
      this.bind(() => c.classList.toggle('short', !canPay(st, gold, mat)));
      list.append(
        h(
          'div',
          { class: 'card col', style: `gap:8px${lockedFirst ? ';opacity:0.55' : ''}` },
          h(
            'div',
            { class: 'row top' },
            h('div', { class: 'thumb' }, h('img', { src: roomThumb(key, 1), alt: '' })),
            h('div', { class: 'grow col', style: 'gap:3px' }, h('div', { class: 'h3', text: def.name }), h('div', { class: 'desc small', text: def.desc }), extra ? h('div', { class: 'tiny muted', style: 'font-weight:800', text: extra }) : null),
          ),
          syn.length ? chips : null,
          h('div', { class: 'row between' }, c, buildBtn),
        ),
      );
    }
    this.root.append(list);
  }

  private facilityNote(key: FacilityKey): string {
    const d = FACILITIES[key];
    const parts: string[] = [];
    if (d.slots[0] > 0) parts.push(`働き手 ${d.slots[0]}人`);
    if (d.beds) parts.push(`ベッド ${d.beds[0]}台`);
    if (d.guestCap) parts.push(`客席 ${d.guestCap[0]}`);
    parts.push(`工事 ${Math.round(d.buildMin / 60) || 1}時間`);
    return parts.join('・');
  }

  // ------------------------------------------------ 施設
  private buildFacility(r: Room): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const def = FACILITIES[r.facility!];
    const raid = st.phase === 'raid';
    const head = h(
      'div',
      { class: 'card col', style: 'gap:8px' },
      h(
        'div',
        { class: 'row top' },
        h('div', { class: 'thumb' }, h('img', { src: roomThumb(r.facility!, r.level), alt: '' })),
        h('div', { class: 'grow col', style: 'gap:4px' }, h('div', { class: 'row', style: 'gap:6px' }, h('span', { class: 'h3', text: def.name }), stars(r.level)), h('div', { class: 'desc small', text: def.desc })),
      ),
    );
    const info = this.liveInfo(r);
    if (info) head.append(info);
    head.append(h('div', { class: 'row small', style: 'gap:6px;font-weight:700;color:#7a3a3a' }, ic('raid', 'sm'), h('span', { text: `勇者が来ると：${def.heroEffect}` })));
    this.root.append(head);

    if (r.build > 0) {
      const m = meter('prog light');
      this.root.append(h('div', { class: 'card col' }, h('div', { class: 'h4', text: r.buildKind === 'upgrade' ? `レベル${r.level + 1}に強化中…` : '建設中…' }), m.el, h('div', { class: 'tiny muted', text: '工事は営業時間中（昼）に進みます' })));
      this.bind(() => m.set(1 - r.build / Math.max(1, r.buildTotal), `完成まで ${Math.ceil(r.build)} 分`));
    }

    // 隣接ボーナス
    const syn = synergiesOf(st, r);
    if (syn.length) {
      const box = h('div', { class: 'card flat col', style: 'gap:4px' });
      for (const s of syn) box.append(h('div', { class: `syn ${s.bad ? 'bad' : 'good'}`, title: s.desc }, ic(s.bad ? 'warn' : 'heart', 'sm'), `${s.name}：${s.desc}`));
      this.root.append(box);
    }

    // 働き手
    const slots = slotsOf(r);
    if (slots > 0) {
      this.root.append(h('div', { class: 'section-title' }, ic('users', 'sm'), `働き手（${workersOf(st, r.id).length}/${slots}）`));
      const box = h('div', { class: 'slots' });
      const ws = workersOf(st, r.id);
      for (let i = 0; i < slots; i++) {
        const m = ws[i];
        if (m) {
          const ap = aptMark(m, r);
          box.append(
            h(
              'button',
              { class: 'slot filled', type: 'button', title: `${m.name}の詳細`, onclick: () => this.ui.openMonster(m.id, true) },
              portrait(monsterFace(m, 40), 'sm'),
              h('span', { class: 'col', style: 'gap:0' }, h('span', { text: m.name }), h('span', { class: `tiny ${ap.cls}`, text: `適性 ${ap.mark}` })),
            ),
          );
        } else {
          box.append(h('button', { class: 'slot', type: 'button', disabled: raid, onclick: () => this.ui.push(new PickerView(this.ui, r.id, 'work')) }, h('span', { class: 'h4', text: '＋' }), '配置する'));
        }
      }
      this.root.append(box);
    }

    // 牢屋の捕虜
    if (r.facility === 'prison') {
      const ps = st.prisoners.filter((p) => p.room === r.id);
      const cap = PRISON_CAP[r.level - 1];
      const box = h('div', { class: 'card flat col', style: 'gap:6px' }, h('div', { class: 'h4', text: `捕虜 ${ps.length}/${cap}` }));
      for (const p of ps) box.append(h('div', { class: 'row small' }, portrait(heroPortrait(p.cls, p.id * 7, false, 40, 'sad'), 'sm'), h('span', { class: 'grow', text: `${p.name}（Lv${p.level}）` }), h('span', { class: 'muted', text: `${p.days}日目` })));
      if (ps.length === 0) box.append(h('div', { class: 'small muted', text: '襲撃で倒れた勇者を捕まえると、毎晩身代金が届くことがあります。看守のいない夜が2晩続くと脱走されます。' }));
      else if (workersOf(st, r.id).length === 0) {
        const last = ps.some((p) => (p.unguarded ?? 0) >= B.PRISON_GRACE_NIGHTS);
        box.append(h('div', { class: 'card alert small', style: 'font-weight:800', text: last ? '看守がいません！ 今夜も看守がいないと、捕虜が脱走します' : '看守がいません。看守のいない夜が2晩続くと、捕虜が脱走します' }));
      }
      this.root.append(box);
    }

    this.buildGuards(r);
    this.buildTrap(r);

    // 強化・解体
    if (!raid && r.build <= 0) {
      const box = h('div', { class: 'col' });
      if (r.level < 3) {
        const [gold, mat] = buildCost(r.facility!, r.level + 1);
        const locked = r.level >= maxLevel(st);
        const up = btn([ic('up', 'sm'), `レベル${r.level + 1}に強化`, costTag(gold, mat)], () => g.cmd(upgradeFacility(st, r.id)), 'green wide');
        this.bind(() => (up.disabled = locked || !canPay(st, gold, mat)));
        box.append(up);
        if (locked) box.append(h('div', { class: 'small muted', text: `レベル3には研究「${RESEARCH.facility_lv3.name}」が必要です` }));
        else box.append(h('div', { class: 'small muted', text: this.upgradeNote(r) }));
      }
      if (r.dirt >= 60) box.append(h('div', { class: 'small bad-t', text: '汚れがひどく、効率が落ちています。インプのいたずらに注意。' }));
      const del = btn([ic('trash', 'sm'), '解体する'], () => {
        const [gold] = buildCost(r.facility!, 1);
        this.ui.dialogs.confirm({
          title: `${def.name}を解体しますか？`,
          text: `建設費の一部（${Math.round(gold * 0.3)}G と資材）が戻ります。働いていた魔物は仕事なしになります。`,
          ok: '解体する',
          danger: true,
          onOk: () => g.cmd(demolish(st, r.id)),
        });
      }, 'ghost small');
      const mv = btn([ic('move', 'sm'), '移動する'], () => this.ui.push(new MoveView(this.ui, r.id)), 'ghost small');
      this.bind(() => {
        const why = moveBlock(st, r.id);
        mv.disabled = !!why;
        mv.title = why ?? '別の部屋へ移す・入れ替える（お金と資材がかかります）';
      });
      box.append(h('div', { class: 'row', style: 'justify-content:flex-end;gap:8px' }, mv, del));
      if (st.phase !== 'morning') box.append(h('div', { class: 'tiny muted', style: 'text-align:right', text: '施設の移動は朝だけできます' }));
      this.root.append(box);
    }
  }

  private upgradeNote(r: Room): string {
    const d = FACILITIES[r.facility!];
    const n = r.level; // index of next level
    const parts: string[] = [];
    if (d.slots[n] > d.slots[n - 1]) parts.push(`働き手 ${d.slots[n - 1]}→${d.slots[n]}人`);
    if (d.beds) parts.push(`ベッド ${d.beds[n - 1]}→${d.beds[n]}台`);
    if (d.guestCap) parts.push(`客席 ${d.guestCap[n - 1]}→${d.guestCap[n]}`);
    parts.push(`効率 ×${B.LEVEL_MUL[n].toFixed(2)}`);
    return parts.join('・');
  }

  private liveInfo(r: Room): HTMLElement | null {
    const st = this.ui.st!;
    const el = h('div', { class: 'row wrap small', style: 'gap:6px;font-weight:800' });
    this.bind(() => {
      const parts: string[] = [];
      const d = FACILITIES[r.facility!];
      if (r.facility === 'bed') {
        const users = st.monsters.filter((m) => m.bed === r.id);
        parts.push(`ベッド ${d.beds![r.level - 1]}台・${users.length}体が使用中`);
        const need = bedNeed(st);
        const total = facilityRooms(st, 'bed').reduce((a, x) => a + (FACILITIES.bed.beds![x.level - 1] ?? 0), 0);
        parts.push(`城全体 ${need}/${total}`);
      }
      if (d.guestCap) {
        const guests = st.guests.filter((x) => x.target === r.id && (x.act === 'visit' || x.act === 'queue')).length;
        parts.push(`お客 ${guests}/${d.guestCap[r.level - 1]}`);
      }
      if (r.facility === 'lab') parts.push(st.researchCur ? `研究中：${RESEARCH[st.researchCur].name}` : '研究テーマ未設定');
      if (r.facility === 'trapshop') parts.push(`罠の技術 ${Math.floor(st.trapTech)}`);
      if (r.fire > 0) parts.push('火事！');
      const text = parts.join('　');
      if (el.textContent !== text) el.textContent = text;
    });
    return el;
  }

  // ------------------------------------------------ 警備
  private buildGuards(r: Room): void {
    const st = this.ui.st!;
    if (r.facility === 'bed' && r.kind === 'facility') return;
    const guards = st.monsters.filter((m) => m.job.kind === 'guard' && m.job.room === r.id);
    const cap = 4;
    const box = h('div', { class: 'card flat col', style: 'gap:8px' });
    box.append(h('div', { class: 'row between' }, h('div', { class: 'h4' }, ic('shield', 'sm'), ` 警備（${guards.length}/${cap}）`), h('span', { class: 'tiny muted', text: '襲撃のとき、ここで勇者を迎え撃つ' })));
    const slots = h('div', { class: 'slots' });
    for (const m of guards) {
      slots.append(h('button', { class: 'slot filled', type: 'button', onclick: () => this.ui.openMonster(m.id, true) }, portrait(monsterFace(m, 40), 'sm'), h('span', { text: `${m.name}（力${m.power.toFixed(1)}）` })));
    }
    if (guards.length < cap) slots.append(h('button', { class: 'slot', type: 'button', onclick: () => this.ui.push(new PickerView(this.ui, r.id, 'guard')) }, h('span', { class: 'h4', text: '＋' }), '警備を置く'));
    box.append(slots);
    this.root.append(box);
  }

  // ------------------------------------------------ 罠
  private buildTrap(r: Room): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const raid = st.phase === 'raid';
    const box = h('div', { class: 'card flat col', style: 'gap:8px' });
    box.append(h('div', { class: 'h4' }, ic('trap', 'sm'), ' 罠'));
    if (r.trap) {
      const def = TRAPS[r.trap];
      box.append(h('div', { class: 'row between' }, h('span', { class: 'small', style: 'font-weight:800' }, `${def.name}：${def.desc}`), h('span', { class: `chip ${r.trapArmed ? 'good' : 'bad'}`, text: r.trapArmed ? '装填済み' : '要再装填' })));
      const row = h('div', { class: 'row wrap' });
      if (!r.trapArmed) {
        const re = btn(['再装填', costTag(0, def.rearm)], () => g.cmd(rearmTrap(st, r.id)), 'gold small');
        this.bind(() => (re.disabled = st.mat < def.rearm || raid));
        row.append(re);
      }
      row.append(btn('撤去', () => g.cmd(removeTrap(st, r.id)), 'ghost small', { disabled: raid }));
      box.append(row);
    } else if (facilityRooms(st, 'trapshop').length === 0) {
      box.append(h('div', { class: 'small muted', text: '罠を仕掛けるには「罠工房」が必要です。' }));
    } else {
      const grid = h('div', { class: 'col', style: 'gap:6px' });
      for (const k of TRAP_ORDER) grid.append(this.trapRow(r, k));
      box.append(grid);
    }
    this.root.append(box);
  }

  private trapRow(r: Room, k: TrapKey): HTMLElement {
    const st = this.ui.st!;
    const g = this.ui.g;
    const def = TRAPS[k];
    const ok = trapAvailable(st, k);
    const b = btn('設置', () => g.cmd(installTrap(st, r.id, k)), 'small');
    this.bind(() => (b.disabled = !ok || !canPay(st, def.cost[0], def.cost[1]) || st.phase === 'raid'));
    return h(
      'div',
      { class: 'row' },
      h('div', { class: 'grow col', style: 'gap:0' }, h('span', { class: 'h4', text: def.name }), h('span', { class: 'tiny muted', style: 'font-weight:700', text: ok ? def.desc : `研究「${RESEARCH[def.research!].name}」が必要` })),
      costTag(def.cost[0], def.cost[1]),
      b,
    );
  }
}

/** 持ち場・警備に就ける魔物を選ぶ */
export class PickerView extends View {
  constructor(
    private ui: UI,
    private roomId: number,
    private mode: 'work' | 'guard',
  ) {
    super('picker');
  }

  override title(): string {
    return this.mode === 'work' ? '働き手を選ぶ' : '警備を選ぶ';
  }

  signature(): string {
    const st = this.ui.st;
    return st ? st.monsters.map((m) => `${m.id}:${m.job.kind}${m.job.kind !== 'none' ? m.job.room : ''}`).join(',') : '';
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const r = roomById(st, this.roomId);
    if (!r) return;
    const ms = st.monsters.filter((m) => !m.quitting);
    const score = (m: Monster) => (this.mode === 'work' ? aptMark(m, r).v : m.power / 10) + (m.job.kind === 'none' ? 10 : 0);
    ms.sort((a, b) => score(b) - score(a));
    if (this.mode === 'guard') this.root.append(h('div', { class: 'small muted', text: `ここに置いた魔物は、勇者が来ると戦います（最大4体・この部屋の警備 ${guardCount(st, r.id)}体）。戦闘力が高い魔物がおすすめ。` }));
    else this.root.append(h('div', { class: 'small muted', text: '◎○△× は施設との相性。仕事のない魔物が上に並びます。' }));
    const list = h('div', { class: 'list' });
    for (const m of ms) {
      const here = m.job.kind === this.mode && m.job.room === r.id;
      const right = this.mode === 'work' ? aptMark(m, r).mark : `力${m.power.toFixed(1)}`;
      list.append(
        monsterRow(st, m, {
          right,
          sel: here,
          sub: `${SPECIES[m.species].name}・${jobLabel(st, m)}`,
          onclick: () => {
            if (here) return this.ui.back();
            const job = this.mode === 'work' ? ({ kind: 'work', room: r.id } as const) : ({ kind: 'guard', room: r.id } as const);
            if (g.cmd(assignJob(st, m.id, job), false)) {
              g.ui.toast(`${m.name}を${this.mode === 'work' ? '配置' : '警備に'}した`, 'good');
              this.ui.back();
            }
          },
        }),
      );
    }
    if (ms.length === 0) list.append(h('div', { class: 'empty-note', text: '魔物がいません' }));
    this.root.append(list);
  }
}

/** 施設の移動先を選ぶ。移動先に施設があれば入れ替え */
export class MoveView extends View {
  constructor(
    private ui: UI,
    private fromId: number,
  ) {
    super('move-view');
  }

  override title(): string {
    const r = this.ui.st ? roomById(this.ui.st, this.fromId) : undefined;
    return r?.facility ? `${FACILITIES[r.facility].name}を移動` : '施設を移動';
  }

  signature(): string {
    const st = this.ui.st;
    return st ? `${st.phase}|${st.gold}|${st.mat}|` + st.rooms.map((r) => `${r.kind}${r.facility ?? ''}${r.level}${r.build > 0 ? 'b' : ''}`).join(',') : '';
  }

  build(): void {
    const st = this.ui.st!;
    const g = this.ui.g;
    const from = roomById(st, this.fromId);
    if (!from || from.kind !== 'facility' || !from.facility) return;
    const name = FACILITIES[from.facility].name;
    const why = moveBlock(st, from.id);
    this.root.append(
      h('div', { class: 'small muted', text: `${name}を別の部屋へ移します。施設のある部屋を選ぶと入れ替えます。レベル・働き手・罠はそのまま。費用は施設のレベルで変わり、入れ替えは両方ぶんかかります。` }),
    );
    if (why) {
      this.root.append(h('div', { class: 'card flat small bad-t', text: why }));
      return;
    }
    const now = synergiesOf(st, from);
    if (now.length) {
      const chips = h('div', { class: 'chips' }, h('span', { class: 'tiny muted', text: 'いまのシナジー：' }));
      for (const s of now) chips.append(h('span', { class: `chip ${s.bad ? 'bad' : 'good'}`, title: s.desc }, ic(s.bad ? 'warn' : 'heart'), s.name));
      this.root.append(chips);
    }
    const list = h('div', { class: 'list' });
    const cands = st.rooms.filter((r) => r.id !== from.id && r.floor < st.floorsOpen && r.kind !== 'rubble');
    cands.sort((a, b) => b.floor - a.floor || a.col - b.col);
    for (const r of cands) {
      const block = moveBlock(st, from.id, r.id);
      const [gold, mat] = moveCost(st, from.id, r.id);
      const other = r.kind === 'facility' && r.facility ? FACILITIES[r.facility].name : null;
      const syn = block ? [] : moveSynergyPreview(st, from.id, r.id);
      const chips = h('div', { class: 'chips' });
      for (const s of syn) chips.append(h('span', { class: `chip ${s.bad ? 'bad' : 'good'}`, title: s.desc }, ic(s.bad ? 'warn' : 'heart'), s.name));
      if (!syn.length && !block) chips.append(h('span', { class: 'tiny muted', text: 'シナジーなし' }));
      const where = `${r.floor + 1}F・左から${r.col + 1}番目`;
      const go = btn([other ? '入れ替え' : '移動', costTag(gold, mat)], () => {
        this.ui.dialogs.confirm({
          title: other ? `${name}と${other}を入れ替えますか？` : `${name}を${where}へ移しますか？`,
          text: `${gold}G と資材${mat} がかかります。レベル・働き手・罠はそのまま移ります。`,
          ok: other ? '入れ替える' : '移す',
          onOk: () => {
            if (g.cmd(moveFacility(st, from.id, r.id))) {
              g.audio.sfx('click');
              this.ui.openRoom(r.id);
            }
          },
        });
      }, other ? 'blue small' : 'red small');
      go.disabled = !!block || !canPay(st, gold, mat);
      list.append(
        h(
          'div',
          { class: 'card col', style: 'gap:8px' },
          h(
            'div',
            { class: 'row top' },
            h('div', { class: 'thumb' }, h('img', { src: roomThumb(r.kind === 'facility' && r.facility ? r.facility : 'empty', r.level), alt: '' })),
            h(
              'div',
              { class: 'grow col', style: 'gap:4px' },
              h('div', { class: 'h4', text: where }),
              h('div', { class: 'small', text: block ? block : other ? `${other}（Lv${r.level}）と入れ替え` : '空き部屋へ移動' }),
              chips,
            ),
          ),
          h('div', { class: 'row', style: 'justify-content:flex-end' }, go),
        ),
      );
    }
    this.root.append(list);
  }
}
