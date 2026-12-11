// ダイアログ：イベント、精算、襲撃の結果、確認、メニュー、あそびかた、記録、導入
import { B } from '../sim/balance';
import { eventDef, viewEvent, type EventResult, type Speaker } from '../sim/events';
import { nextRaid } from '../sim/state';
import type { PendingEvent } from '../sim/types';
import { getGuestArt, getHeroArt, getMonsterArt, getNpcArt } from './art';
import { btn, costTag, fmt, h, ic, signed } from './dom';
import { guestPortrait, heroPortrait, lordPortrait, monsterFace, npcPortrait } from './portraits';
import type { UI } from './ui';

interface Modal {
  el: HTMLElement;
  closable: boolean;
  onClose?: () => void;
  update?: () => void;
  kind: string;
}

const SPEAKER_NAME: Record<Speaker, string> = {
  actor: '',
  honegawa: '執事ホネガワ',
  merchant: '旅の行商人',
  previous: '先代魔王',
  guest: 'お客様',
  hero: '見習い勇者',
  banker: '魔界銀行',
  other: '来訪者',
};

export class Dialogs {
  private ui: UI;
  private stack: Modal[] = [];
  private layer: HTMLElement | null = null;

  constructor(ui: UI) {
    this.ui = ui;
  }

  isOpen(): boolean {
    return this.stack.length > 0;
  }

  update(): void {
    for (const m of this.stack) m.update?.();
  }

  private open(m: Modal): void {
    if (!this.layer) {
      this.layer = h('div', { class: 'modal-layer' });
      this.layer.addEventListener('click', (e) => {
        if (e.target === this.layer) {
          const top = this.stack[this.stack.length - 1];
          if (top?.closable) this.close();
        }
      });
      this.ui.root.append(this.layer);
    }
    for (const s of this.stack) s.el.style.display = 'none';
    this.stack.push(m);
    this.layer.append(m.el);
    const f = m.el.querySelector('button.btn') as HTMLButtonElement | null;
    window.setTimeout(() => f?.focus({ preventScroll: true }), 30);
  }

  close(): void {
    const m = this.stack.pop();
    if (!m) return;
    m.el.remove();
    const top = this.stack[this.stack.length - 1];
    if (top) top.el.style.display = '';
    else {
      this.layer?.remove();
      this.layer = null;
    }
    m.onClose?.();
  }

  closeAll(): void {
    while (this.stack.length) {
      const m = this.stack.pop()!;
      m.el.remove();
    }
    this.layer?.remove();
    this.layer = null;
  }

  escape(): void {
    const top = this.stack[this.stack.length - 1];
    if (top?.closable) this.close();
  }

  private frame(o: { kicker?: string; title: string; icon?: HTMLElement | null; body: (HTMLElement | null)[]; foot?: (HTMLElement | null)[]; wide?: boolean; closeX?: boolean }): HTMLElement {
    const head = h('div', { class: 'modal-head' });
    if (o.icon) head.append(o.icon);
    head.append(h('div', { class: 'grow col', style: 'gap:2px' }, o.kicker ? h('div', { class: 'modal-kicker', text: o.kicker }) : null, h('div', { class: 'modal-title', text: o.title })));
    if (o.closeX) head.append(h('button', { class: 'closebtn', type: 'button', 'aria-label': '閉じる', onclick: () => this.close() }, ic('close')));
    const body = h('div', { class: 'modal-body' });
    for (const b of o.body) if (b) body.append(b);
    const el = h('div', { class: `modal${o.wide ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }, head, body);
    if (o.foot && o.foot.length) {
      const f = h('div', { class: 'modal-foot' });
      for (const b of o.foot) if (b) f.append(b);
      el.append(f);
    }
    return el;
  }

  // ---------------------------------------------------------------- イベント
  event(ev: PendingEvent): void {
    const g = this.ui.g;
    const st = this.ui.st;
    if (!st) return;
    const v = viewEvent(st, ev);
    if (!v) {
      g.dropEvent(ev);
      return;
    }
    const def = eventDef(ev.id)!;
    const sp = def.speaker;
    let src = npcPortrait('honegawa', 72);
    let tachieSrc: string | undefined = getNpcArt('honegawa');
    let who = SPEAKER_NAME[sp];
    if (sp === 'actor' && v.ctx.actor) {
      src = monsterFace(v.ctx.actor, 72);
      tachieSrc = getMonsterArt(v.ctx.actor.species);
      who = v.ctx.actor.name;
    } else if (sp === 'merchant') {
      src = npcPortrait('merchant', 72);
      tachieSrc = getNpcArt('merchant');
    } else if (sp === 'previous') {
      src = npcPortrait('previous', 72);
      tachieSrc = getNpcArt('previous');
    } else if (sp === 'banker') {
      src = npcPortrait('banker', 72);
      tachieSrc = getNpcArt('banker');
    } else if (sp === 'guest') {
      const gk = ev.id === 'gourmet' ? 'witch' : 'ghost';
      src = guestPortrait(gk, 2, 72);
      tachieSrc = getGuestArt(gk);
    } else if (sp === 'hero') {
      src = heroPortrait('novice', 5, false, 72, 'sad');
      tachieSrc = getHeroArt('novice');
    } else if (sp === 'other') {
      src = ev.id === 'union' ? monsterFace(st.monsters[0] ?? ({} as never), 72) : npcPortrait('banker', 72);
      tachieSrc = ev.id === 'union' && st.monsters[0] ? getMonsterArt(st.monsters[0].species) : getNpcArt('banker');
    }
    if (sp === 'other' && ev.id === 'union' && st.monsters[0]) who = '魔物労働組合';
    if (sp === 'other' && ev.id === 'tax') who = '魔界税務署';
    const icon = h('div', { class: 'portrait', style: 'width:64px;height:64px;border-radius:50%' }, h('img', { src, alt: '' }));

    const story = h('div', { class: 'story' });
    const choices = h('div', { class: 'choices' });
    let typing = true;
    const full = v.text;
    let shown = 0;
    const finish = () => {
      typing = false;
      story.textContent = full;
      choices.style.visibility = 'visible';
    };
    choices.style.visibility = 'hidden';
    story.addEventListener('click', () => typing && finish());
    const tickType = () => {
      if (!typing) return;
      shown += 2;
      story.textContent = full.slice(0, shown);
      if (shown % 6 === 0) g.audio.sfx('type');
      if (shown >= full.length) finish();
      else window.setTimeout(tickType, 22);
    };
    v.choices.forEach((c, i) => {
      const b = btn([h('span', { text: c.label }), c.hint ? h('span', { class: 'hint', text: c.hint }) : null], () => {
        const res = g.resolve(ev, i);
        g.audio.sfx('click');
        if (res) this.showResult(el, res);
      }, `choice ${i === 0 ? 'red' : ''}`.trim(), { disabled: !c.enabled });
      choices.append(b);
    });
    const body = tachieSrc
      ? [
          h(
            'div',
            { class: 'tachie-layout' },
            h('div', { class: 'tachie-stage' }, h('img', { src: tachieSrc, alt: who })),
            h('div', { class: 'tachie-main' }, story, choices),
          ),
        ]
      : [story, choices];
    const el = this.frame({ kicker: who, title: v.title, icon, wide: !!tachieSrc, body });
    g.audio.sfx('event');
    this.open({ el, closable: false, kind: 'event' });
    window.setTimeout(tickType, 160);
  }

  private showResult(el: HTMLElement, res: EventResult): void {
    const body = el.querySelector('.modal-body') as HTMLElement;
    const kids: HTMLElement[] = [];
    if (res.roll) kids.push(h('div', { class: `roll${res.roll.ok ? '' : ' ng'}`, text: `成功率 ${Math.round(res.roll.p * 100)}% → ${res.roll.ok ? '成功！' : '失敗…'}` }));
    kids.push(h('div', { class: 'story', text: res.text }));
    if (res.lines.length) {
      const fx = h('div', { class: 'effects' });
      for (const l of res.lines) fx.append(h('div', { class: `effect${l.good ? '' : ' bad'}` }, ic(l.good ? 'check' : 'warn', 'sm'), l.text));
      kids.push(fx);
    }
    body.replaceChildren(...kids);
    const foot = h('div', { class: 'modal-foot' }, btn('OK', () => this.close(), 'red big'));
    el.querySelector('.modal-foot')?.remove();
    el.append(foot);
    this.ui.g.audio.sfx(res.roll && !res.roll.ok ? 'error' : 'page');
    window.setTimeout(() => (foot.querySelector('button') as HTMLButtonElement)?.focus(), 30);
  }

  // ---------------------------------------------------------------- 精算
  report(): void {
    const g = this.ui.g;
    const st = this.ui.st;
    const rep = st?.report;
    if (!st || !rep) {
      g.afterReport();
      return;
    }
    const goldLines = new Map<string, number>();
    const other: { label: string; amount: number; kind: string }[] = [];
    for (const l of rep.lines) {
      if (l.kind === 'gold') goldLines.set(l.label, (goldLines.get(l.label) ?? 0) + l.amount);
      else {
        const o = other.find((x) => x.label === l.label && x.kind === l.kind);
        if (o) o.amount += l.amount;
        else other.push({ ...l });
      }
    }
    const table = h('table', { class: 'ledger' });
    const rows = [...goldLines.entries()].filter(([, v]) => Math.round(v) !== 0).sort((a, b) => b[1] - a[1]);
    for (const [label, v] of rows) table.append(h('tr', null, h('td', { text: label }), h('td', { class: v > 0 ? 'plus' : 'minus', text: `${signed(v)} G` })));
    const delta = rep.goldEnd - rep.goldStart;
    table.append(h('tr', { class: 'total' }, h('td', { text: '今日の収支' }), h('td', { class: delta >= 0 ? 'plus' : 'minus', text: `${signed(delta)} G` })));

    const res = h(
      'div',
      { class: 'bigstat' },
      bigStat('gold', '所持金', `${fmt(rep.goldEnd)}`),
      bigStat('food', '食料', `${fmt(rep.foodEnd)}`),
      bigStat('mat', '資材', `${fmt(rep.matEnd)}`),
    );

    const det = h('details', { class: 'card flat small' });
    // 食料・資材ごとにまとめて、それぞれの計を出す（表示している数字の合計と一致させる）
    const sums: string[] = [];
    const t2 = h('table', { class: 'ledger', style: 'margin-top:6px' });
    for (const [kind, name] of [['food', '食料'], ['mat', '資材']] as const) {
      const list = other.filter((x) => x.kind === kind && Math.round(x.amount) !== 0).sort((a, b) => b.amount - a.amount);
      if (!list.length) continue;
      let sum = 0;
      for (const o of list) {
        sum += Math.round(o.amount);
        t2.append(h('tr', null, h('td', { text: `${name}：${o.label}` }), h('td', { class: o.amount > 0 ? 'plus' : 'minus', text: signed(o.amount) })));
      }
      t2.append(h('tr', { class: 'total' }, h('td', { text: `${name}の計` }), h('td', { class: sum >= 0 ? 'plus' : 'minus', text: signed(sum) })));
      sums.push(`${name} ${signed(sum)}`);
    }
    det.append(h('summary', { class: 'h4', style: 'cursor:pointer', text: `食料と資材の出入り${sums.length ? `（${sums.join('／')}）` : ''}` }));
    det.append(t2);

    const notes = h('ul', { class: 'notes' });
    for (const n of rep.notes) notes.append(h('li', null, ic(n.includes('足りず') || n.includes('脱走') || n.includes('看守がいない') || n.includes('借金') || n.includes('払えなかった') ? 'warn' : 'help', 'sm'), h('span', { text: n })));
    for (const n of rep.levelUps) notes.append(h('li', null, ic('up', 'sm'), h('span', { text: `${n}がレベルアップ！` })));
    for (const n of rep.quitters) notes.append(h('li', null, ic('door', 'sm'), h('span', { text: `${n}が城を去った…` })));
    if (rep.ransom > 0) notes.append(h('li', null, ic('gold', 'sm'), h('span', { text: `身代金 ${rep.ransom}G を受け取った` })));

    const nr = nextRaid({ ...st, day: st.day + 1 } as typeof st);
    const raidNote = nr
      ? h('div', { class: `card ${nr.day === st.day + 1 ? 'alert' : 'flat'} row` }, ic('raid'), h('span', { class: 'small', style: 'font-weight:800', text: nr.day === st.day + 1 ? `明日の夕方、勇者が来ます！「${nr.title}」` : `次の襲撃は${nr.day}日目（あと${nr.day - st.day}日）` }))
      : null;
    const debt = st.gold < 0 ? h('div', { class: 'card alert small', style: 'font-weight:800', text: `お金がマイナスです！ このまま${3 - st.debtDays}日続くと差し押さえになります。` }) : null;

    const el = this.frame({
      kicker: '夜の帳簿',
      title: `${rep.day}日目の精算`,
      icon: h('div', { class: 'portrait round', style: 'width:56px;height:56px' }, h('img', { src: npcPortrait('honegawa', 64), alt: '' })),
      body: [res, table, other.length ? det : null, notes.children.length ? notes : null, debt, raidNote],
      foot: [btn(['翌朝へ', ic('arrowR', 'sm')], () => this.close(), 'red big')],
    });
    this.open({ el, closable: false, kind: 'report', onClose: () => g.afterReport() });
    g.audio.sfx('page');
  }

  // ---------------------------------------------------------------- 襲撃の結果
  raidResult(): void {
    const g = this.ui.g;
    const st = this.ui.st;
    const raid = st?.raid;
    if (!st || !raid) return;
    const L = raid.loot;
    const ko = st.monsters.filter((m) => m.act === 'ko').length;
    const el = this.frame({
      kicker: raid.plan.title,
      title: raid.plan.final ? '伝説の勇者を撃退！' : '撃退成功！',
      icon: h('div', { class: 'portrait round', style: 'width:60px;height:60px' }, h('img', { src: lordPortrait(64), alt: '' })),
      body: [
        h('div', { class: 'bigstat' }, bigStat('sword', '撃破', `${L.defeated}`), bigStat('lock', '捕獲', `${L.captured}`), bigStat('door', '逃走', `${L.fled}`)),
        h(
          'div',
          { class: 'card flat kv' },
          h('span', { text: '戦利品' }),
          h('span', { class: 'v plus', text: `${fmt(L.gold)}G・資材${fmt(L.mat)}` }),
          raid.stolen > 0 ? h('span', { text: '盗まれたお金' }) : null,
          raid.stolen > 0 ? h('span', { class: 'v minus', text: `−${fmt(raid.stolen)}G` }) : null,
          h('span', { text: '魔王の体力' }),
          h('span', { class: 'v', text: `${Math.ceil(st.lordHp)} / ${st.lordHpMax}` }),
          h('span', { text: 'のびた魔物' }),
          h('span', { class: 'v', text: `${ko}体（夜には起きます）` }),
        ),
        L.captured > 0 ? h('div', { class: 'small', style: 'font-weight:700', text: '捕まえた勇者は牢屋へ。王国から身代金が届くことがあります。' }) : null,
        h('div', { class: 'small muted', style: 'font-weight:700', text: '発動した罠は、朝のうちに再装填しておきましょう。' }),
      ],
      foot: [btn(['夜へ', ic('arrowR', 'sm')], () => this.close(), 'red big')],
    });
    this.open({ el, closable: false, kind: 'raid', onClose: () => g.afterRaid() });
  }

  /** 任意のモーダル要素を開く */
  custom(el: HTMLElement, closable = true): void {
    this.open({ el, closable, kind: 'custom' });
  }

  // ---------------------------------------------------------------- 確認
  confirm(o: { title: string; text: string; ok: string; cost?: [number, number]; danger?: boolean; onOk: () => void; cancel?: string }): void {
    const el = this.frame({
      title: o.title,
      body: [h('div', { class: 'story', style: 'font-size:15px', text: o.text }), o.cost ? h('div', { class: 'row' }, h('span', { class: 'h4', text: '費用' }), costTag(o.cost[0], o.cost[1])) : null],
      foot: [
        btn(o.cancel ?? 'やめる', () => this.close(), ''),
        btn(o.ok, () => {
          this.close();
          o.onOk();
        }, o.danger ? 'red' : 'green'),
      ],
    });
    this.open({ el, closable: true, kind: 'confirm' });
  }

  // ---------------------------------------------------------------- メニュー
  menu(): void {
    const g = this.ui.g;
    const meta = g.meta;
    const vol = (label: string, key: 'bgm' | 'se', def: number) => {
      const id = `vol-${key}`;
      const input = h('input', { id, class: 'slider', type: 'range', min: '0', max: '1', step: '0.05', value: String(meta[key] ?? def) }) as HTMLInputElement;
      input.addEventListener('input', () => {
        meta[key] = Number(input.value);
        g.audio.setVolumes(meta.bgm ?? 0.55, meta.se ?? 0.8, !!meta.muted);
        if (key === 'se') g.audio.sfx('coin');
      });
      input.addEventListener('change', () => g.saveMetaNow());
      return h('label', { class: 'col', for: id, style: 'gap:4px' }, h('span', { class: 'h4', text: label }), input);
    };
    const hold = h('input', { id: 'hold', class: 'chk', type: 'checkbox' }) as HTMLInputElement;
    hold.checked = meta.pauseOnSheet ?? true;
    hold.addEventListener('change', () => {
      meta.pauseOnSheet = hold.checked;
      g.saveMetaNow();
    });
    const labels = h('input', { id: 'labels', class: 'chk', type: 'checkbox' }) as HTMLInputElement;
    labels.checked = g.r.showLabels;
    labels.addEventListener('change', () => (g.r.showLabels = labels.checked));
    const el = this.frame({
      title: 'メニュー',
      closeX: true,
      icon: ic('gear', 'lg'),
      body: [
        h('div', { class: 'card flat col', style: 'gap:10px' }, vol('BGM の音量', 'bgm', 0.55), vol('効果音の音量', 'se', 0.8), h('label', { class: 'row', for: 'labels' }, labels, h('span', { class: 'h4', text: '部屋の名前を表示' })), h('label', { class: 'row top', for: 'hold' }, hold, h('span', { class: 'col', style: 'gap:2px' }, h('span', { class: 'h4', text: 'パネルを開いている間は時間を止める' }), h('span', { class: 'tiny muted', text: '施設・魔物・求人などの画面を開くと、閉じるまで時計が止まります' })))),
        h('div', { class: 'col' }, btn([ic('help', 'sm'), 'あそびかた'], () => this.help(), 'wide'), btn([ic('log', 'sm'), 'できごとの記録'], () => this.log(), 'wide')),
        h('div', { class: 'small muted', text: 'セーブは毎朝自動で行われます。キーボード：スペース＝一時停止／営業開始、1〜3＝速度、F＝全体表示、Esc＝閉じる' }),
      ],
      foot: [
        btn([ic('home', 'sm'), 'タイトルへ'], () => {
          this.closeAll();
          g.toTitle();
        }, ''),
        btn('閉じる', () => this.close(), 'red'),
      ],
    });
    this.open({ el, closable: true, kind: 'menu' });
  }

  help(): void {
    const sec = (icon: string, title: string, text: string) => h('div', { class: 'card flat row top' }, ic(icon, 'lg'), h('div', { class: 'col', style: 'gap:2px' }, h('div', { class: 'h4', text: title }), h('div', { class: 'small', text })));
    const el = this.frame({
      title: 'あそびかた',
      closeX: true,
      wide: true,
      icon: ic('help', 'lg'),
      body: [
        sec('crown', 'めざすこと', `あなたは今日から魔王。${B.DAYS}日後に攻めてくる「伝説の勇者」を撃退するまで、ボロボロの魔王城を立て直しましょう。途中にも何度か勇者パーティがやって来ます。`),
        sec('sun', '1日の流れ', '朝：建設・採用・配置などの準備（時間は止まっています）→ 昼：営業。お客さんが来てお金を落とし、魔物が働く → 夕方：襲撃の日は勇者が来る → 夜：精算。給料・食費・維持費が引かれます。'),
        sec('gold', 'お金をかせぐ', '食堂と温泉にお客さんが来ます。働き手がいるほど売上アップ。評判が上がると客も増えます。勇者の戦利品、捕虜の身代金、宝石も大事な収入です。'),
        sec('monster', '魔物のお世話', '魔物は「食事」「お風呂」「ベッド」「給料」で満足します。満足度が低いとトラブルが増え、最後には辞めてしまいます。ほめたり叱ったりもできます。'),
        sec('warn', 'トラブル', '魔物の頭の上に赤い吹き出しが出たらトラブル発生。時間切れの前にタップして止めましょう。右下の［トラブル］ボタンで、その場所へすぐ移動できます。ゴブリンの盗み、ミミックのつまみ食い、ドラゴンのくしゃみ（火事）など、種族ごとにクセがあります。'),
        sec('trap', '勇者を迎え撃つ', '勇者は1階の門から部屋を通って最上階の玉座を目指します。襲撃の主役は部屋の「警備」の魔物と「罠」。強い魔物を育てて配置しましょう。突破されたら最後は魔王様自身が戦います。魔王の雷は威力の高い必殺技。ただし1回の襲撃で2回まで、魔力も大きく使います。回復役など、ここぞという相手に。'),
        sec('research', '研究と施設', '研究室で新しい罠や魔王スキルを研究。施設は強化でき、左右に並べる組み合わせで相性ボーナスが付きます。朝なら、お金と資材を払って施設を別の部屋へ移したり、入れ替えたりできます（部屋の画面の［移動する］）。崩れた上の階は修復すると使えるようになります。'),
        sec('cam', '操作', 'ドラッグで移動、ホイールやピンチで拡大縮小。部屋や魔物をタップすると詳しい情報が出ます。詳しい画面を開いている間は時計が止まります（メニューで切り替えできます）。'),
      ],
      foot: [btn('とじる', () => this.close(), 'red')],
    });
    this.open({ el, closable: true, kind: 'help' });
  }

  log(): void {
    const st = this.ui.st;
    if (!st) return;
    const list = h('ul', { class: 'notes' });
    const items = st.log.slice(-80).reverse();
    for (const l of items) {
      const t = `${l.day}日目 ${String(Math.floor(l.clock / 60) % 24).padStart(2, '0')}:${String(Math.floor(l.clock % 60)).padStart(2, '0')}`;
      list.append(h('li', null, ic(l.tone === 'good' ? 'check' : l.tone === 'bad' || l.tone === 'warn' ? 'warn' : 'help', 'sm'), h('span', { class: 'grow' }, h('span', { class: 'tiny muted', text: `${t}　` }), l.text)));
    }
    if (items.length === 0) list.append(h('li', { text: 'まだ記録はありません' }));
    const el = this.frame({ title: 'できごとの記録', closeX: true, icon: ic('log', 'lg'), body: [list], foot: [btn('とじる', () => this.close(), 'red')] });
    this.open({ el, closable: true, kind: 'log' });
  }

  // ---------------------------------------------------------------- 導入（ホネガワ）
  intro(): void {
    const g = this.ui.g;
    const pages = [
      '……お目覚めですか、魔王様。わたくし、この城の執事を三百年務めております、ホネガワでございます。',
      '先代様が「もう疲れた。温泉宿でも開く」と引退なさいまして……本日より、あなた様がこの魔王城の主でございます。',
      'ですが、ご覧のとおり城はボロボロ。お金はわずか、魔物はスライムとゴブリンとゾンビだけ……。',
      `そして悪い知らせがひとつ。${B.DAYS}日後、「伝説の勇者」がこの城に攻めてまいります。その前にも、腕試しの勇者たちが何度か来るでしょう。`,
      '魔物を雇い、施設を建て、お客様を呼んで稼ぎ、城を立て直すのです。魔物たちはクセ者ぞろいですが……きっと魔王様のお力になります。',
      'さあ、魔王としての最初の一日を始めましょう！',
    ];
    let i = 0;
    const story = h('div', { class: 'story' });
    const next = btn(['つぎへ', ic('arrowR', 'sm')], () => step(), 'red big');
    const skip = btn('とばす', () => this.close(), 'ghost');
    const step = () => {
      if (i >= pages.length) {
        this.close();
        return;
      }
      story.textContent = pages[i];
      g.audio.sfx('page');
      i++;
      if (i >= pages.length) next.replaceChildren('はじめる');
    };
    const tachie = getNpcArt('honegawa');
    const el = this.frame({
      kicker: '執事ホネガワ',
      title: '魔王城へようこそ',
      wide: !!tachie,
      icon: h('div', { class: 'portrait round', style: 'width:64px;height:64px' }, h('img', { src: npcPortrait('honegawa', 72), alt: '' })),
      body: tachie
        ? [
            h(
              'div',
              { class: 'tachie-layout' },
              h('div', { class: 'tachie-stage' }, h('img', { src: tachie, alt: '執事ホネガワ' })),
              h('div', { class: 'tachie-main' }, story),
            ),
          ]
        : [story],
      foot: [skip, next],
    });
    step();
    this.open({ el, closable: false, kind: 'intro', onClose: () => this.ui.coach.start() });
  }
}

function bigStat(icon: string, k: string, v: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k' }, ic(icon, 'sm'), ` ${k}`), h('span', { class: 'v', text: v }));
}
