// 全画面：タイトル、ゲームオーバー、エンディング
import { titleLogoHTML } from './logo';
import { avgSatisfaction, type EndingInfo } from '../sim/ending';
import { DIFFICULTY_MUL } from '../sim/data/heroes';
import { hasSave, loadGame } from '../sim/save';
import type { Difficulty } from '../sim/types';
import { KEY_VISUAL_URL } from './art';
import { btn, fmt, h, ic } from './dom';
import { npcPortrait } from './portraits';
import type { UI } from './ui';

export class Screens {
  private ui: UI;
  private el: HTMLElement | null = null;

  constructor(ui: UI) {
    this.ui = ui;
  }

  isOpen(): boolean {
    return !!this.el;
  }

  close(): void {
    this.el?.remove();
    this.el = null;
  }

  private show(el: HTMLElement): void {
    this.close();
    this.el = el;
    this.ui.root.append(el);
  }

  // ---------------------------------------------------------------- タイトル
  title(): void {
    const g = this.ui.g;
    const menu = h('div', { class: 'menu' });
    const save = hasSave() ? loadGame() : null;
    const start = () => {
      g.audio.unlock();
      if (save) {
        this.ui.dialogs.confirm({
          title: 'はじめから遊びますか？',
          text: `いまのセーブデータ（${save.day}日目）は上書きされます。`,
          ok: 'はじめから',
          danger: true,
          onOk: () => this.difficulty(),
        });
      } else this.difficulty();
    };
    if (save) {
      menu.append(
        btn(
          [h('span', { class: 'col', style: 'gap:2px;align-items:center' }, h('span', { text: 'つづきから' }), h('span', { class: 'save-info', text: `${save.day}日目の朝・${DIFFICULTY_MUL[save.difficulty].label}・所持金 ${fmt(save.gold)}G` }))],
          () => {
            g.audio.unlock();
            g.audio.sfx('start');
            g.continueGame();
          },
          'red big',
        ),
      );
      menu.append(btn('はじめから', start, 'big'));
    } else menu.append(btn('はじめる', start, 'red big'));
    menu.append(
      h(
        'div',
        { class: 'row', style: 'gap:8px' },
        btn([ic('help', 'sm'), 'あそびかた'], () => this.ui.dialogs.help(), 'grow dark'),
        btn([ic('gear', 'sm'), '音の設定'], () => this.ui.dialogs.menu(), 'grow dark'),
      ),
    );
    const best = g.meta.bestRank
      ? h('div', { class: 'title-record' }, ic('crown', 'sm'), h('span', { text: `最高ランク ${g.meta.bestRank}（${g.meta.bestScore}点）・クリア${g.meta.clears ?? 0}回` }))
      : null;
    const el = h(
      'div',
      { class: 'screen title-screen' },
      h('img', { class: 'title-kv', src: KEY_VISUAL_URL, alt: '' }),
      h('div', { class: 'logo', html: titleLogoHTML() }),
      h('div', { class: 'title-bottom' }, menu, best, h('div', { class: 'title-foot', text: 'ドラッグで移動・ピンチ／ホイールで拡大　音が出ます' })),
    );
    this.show(el);
  }

  private difficulty(): void {
    const g = this.ui.g;
    const pick = (d: Difficulty) => {
      this.ui.dialogs.closeAll();
      g.audio.sfx('start');
      g.newGame(d);
    };
    const opt = (d: Difficulty, title: string, text: string, cls: string) =>
      btn([h('span', { class: 'h3', text: title }), h('span', { class: 'sub', text })], () => pick(d), `wide ${cls}`);
    const el = h(
      'div',
      { class: 'modal' },
      h('div', { class: 'modal-head' }, ic('crown', 'lg'), h('div', { class: 'modal-title', text: 'むずかしさを選ぶ' })),
      h(
        'div',
        { class: 'modal-body' },
        h(
          'div',
          { class: 'diff' },
          opt('easy', DIFFICULTY_MUL.easy.label, '勇者が弱く、収入が多め。のんびり城づくりを楽しみたい人に', 'green'),
          opt('normal', DIFFICULTY_MUL.normal.label, 'ドタバタと緊張のバランス。はじめての人にもおすすめ', 'red'),
          opt('hard', DIFFICULTY_MUL.hard.label, '勇者が強く、トラブルも多い。腕に覚えのある魔王に', 'dark'),
        ),
      ),
      h('div', { class: 'modal-foot' }, btn('もどる', () => this.ui.dialogs.close(), '')),
    );
    this.ui.dialogs.custom(el, true);
  }

  // ---------------------------------------------------------------- ゲームオーバー
  gameOver(title: string, text: string): void {
    const g = this.ui.g;
    const st = this.ui.st;
    const card = h(
      'div',
      { class: 'end-card' },
      h(
        'div',
        { class: 'end-body' },
        h('div', { class: 'modal-kicker', text: 'GAME OVER' }),
        h('div', { class: 'end-title', text: title }),
        h('div', { class: 'story', text }),
        st
          ? h(
              'div',
              { class: 'bigstat' },
              stat('生きのびた日数', `${st.day}日`),
              stat('撃退した襲撃', `${st.stats.raidsWon}回`),
              stat('倒した勇者', `${st.stats.heroesDefeated}人`),
            )
          : null,
      ),
      h(
        'div',
        { class: 'col' },
        hasSave() ? btn('この日の朝からやり直す', () => g.retryFromSave(), 'red big wide') : null,
        btn([ic('home', 'sm'), 'タイトルへ'], () => g.toTitle(), 'big wide'),
      ),
    );
    this.show(h('div', { class: 'screen end-screen' }, card));
  }

  // ---------------------------------------------------------------- エンディング
  ending(e: EndingInfo): void {
    const g = this.ui.g;
    const st = this.ui.st!;
    const body = h(
      'div',
      { class: 'end-body' },
      h('div', { class: 'row top' }, h('div', { class: 'grow col', style: 'gap:4px' }, h('div', { class: 'modal-kicker', text: 'ENDING' }), h('div', { class: 'end-title', text: e.title }), h('div', { class: 'h4', text: `スコア ${fmt(e.score)} 点` })), h('div', { class: 'rank', text: e.rank })),
      h('div', { class: 'story', text: e.text }),
      h('div', { class: 'card flat row top' }, h('div', { class: 'portrait round' }, h('img', { src: npcPortrait('honegawa', 64, 'happy'), alt: '' })), h('div', { class: 'small', style: 'font-weight:700;line-height:1.6', text: e.comment })),
      h(
        'div',
        { class: 'bigstat' },
        stat('魔物', `${st.monsters.length}体`),
        stat('平均満足度', `${Math.round(avgSatisfaction(st))}`),
        stat('所持金', `${fmt(st.gold)}G`),
        stat('評判', `${Math.round(st.reputation)}`),
        stat('撃退', `${st.stats.raidsWon}/${st.stats.raidsTotal}`),
        stat('倒した勇者', `${st.stats.heroesDefeated}人`),
      ),
      h('div', { class: 'small muted', style: 'font-weight:700', text: 'エンディングは5種類。魔物の満足度・評判・お金のため方で変わります。' }),
    );
    const card = h('div', { class: 'end-card' }, body, btn([ic('home', 'sm'), 'タイトルへ'], () => g.toTitle(), 'red big wide'));
    this.show(h('div', { class: 'screen end-screen' }, card));
  }
}

function stat(k: string, v: string): HTMLElement {
  return h('div', { class: 'stat' }, h('span', { class: 'k', text: k }), h('span', { class: 'v', text: v }));
}
