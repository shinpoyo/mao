import type { EndingResult, GameState } from './types';

export interface EndingInfo extends EndingResult {
  text: string;
  comment: string;
}

export function avgSatisfaction(st: GameState): number {
  if (st.monsters.length === 0) return 0;
  return st.monsters.reduce((a, m) => a + m.sat, 0) / st.monsters.length;
}

export function computeScore(st: GameState): number {
  const sat = avgSatisfaction(st);
  return Math.round(
    Math.max(0, st.gold) / 8 +
      st.monsters.length * 25 +
      st.reputation * 8 +
      sat * 6 +
      st.stats.raidsWon * 60 +
      st.stats.heroesDefeated * 8 +
      st.researchDone.length * 15 +
      st.floorsOpen * 40 +
      (st.difficulty === 'hard' ? 400 : st.difficulty === 'easy' ? -200 : 0),
  );
}

export function rankOf(score: number): string {
  if (score >= 2600) return 'S';
  if (score >= 2000) return 'A';
  if (score >= 1450) return 'B';
  if (score >= 950) return 'C';
  return 'D';
}

/** 30日目の最終決戦に勝ったときのエンディング */
export function computeEnding(st: GameState): EndingInfo {
  const sat = avgSatisfaction(st);
  const score = computeScore(st);
  const rank = rankOf(score);
  const n = st.monsters.length;
  if (sat >= 72 && n >= 10) {
    return {
      key: 'white',
      title: 'ホワイト魔王城',
      rank,
      score,
      text: '伝説の勇者を退けた夜、魔物たちは魔王様を胴上げした。給料はちゃんと払われ、ごはんはおいしく、温泉はいつも温かい。「魔界で一番働きたい城」ランキング第1位。勇者たちでさえ「次は就職しに来ます」と言い残して帰っていった。',
      comment: 'ホネガワ「300年お仕えしてきましたが… こんなに笑顔の多い城は初めてです。魔王様、あなたは最高の魔王です」',
    };
  }
  if (st.reputation >= 80) {
    return {
      key: 'overlord',
      title: '魔界の覇者',
      rank,
      score,
      text: '伝説の勇者すら打ち破った魔王の名は、魔界のすみずみにまで轟いた。隣の山の魔王は引っ越し、王国は和平の使者を送ってきた。もはやこの城に挑もうという者はいない。',
      comment: 'ホネガワ「恐ろしい… いえ、誇らしい。先代様を超えましたな」',
    };
  }
  if (st.gold >= 4000) {
    return {
      key: 'rich',
      title: '大富豪魔王',
      rank,
      score,
      text: '宝物庫には金貨が山と積まれ、魔界銀行の頭取が毎朝あいさつに来るようになった。勇者を撃退した翌日には「魔王城リゾート2号店」の建設が始まったという。',
      comment: 'ホネガワ「魔王様… 次は株式上場ですか？」',
    };
  }
  if (sat < 38) {
    return {
      key: 'black',
      title: 'ブラック魔王城',
      rank,
      score,
      text: '勇者は撃退した。城も守った。…しかし魔物たちの目は死んでいた（ゾンビ以外も）。翌朝、魔物労働基準監督署の立ち入り調査が入ることになった。',
      comment: 'ホネガワ「勝ちは勝ちですが… 魔物たちにも、もう少し優しくしてあげてくださいね」',
    };
  }
  return {
    key: 'normal',
    title: '一人前の魔王',
    rank,
    score,
    text: '30日前はボロボロだった魔王城は、今や立派な城になった。問題児だらけの魔物たちとドタバタしながら、伝説の勇者まで退けたのだ。新米魔王はもう、どこに出しても恥ずかしくない一人前の魔王だ。',
    comment: 'ホネガワ「お疲れさまでした、魔王様。…さて、明日からもドタバタの日々ですぞ」',
  };
}

export const GAMEOVER_TEXT: Record<'defeat' | 'bankrupt' | 'empty', { title: string; text: string }> = {
  defeat: {
    title: '魔王、討伐される',
    text: '勇者の剣が玉座に届いた。「魔王、覚悟！」 …新米魔王の物語は、ここで幕を閉じた。魔物たちは散り散りになり、城には静寂だけが残った。',
  },
  bankrupt: {
    title: '魔王城、差し押さえ',
    text: '魔界銀行の取り立て屋たちが城門に「差押」の札を貼った。玉座も、温泉も、スライムのお気に入りのバケツも、すべて競売にかけられることになった。',
  },
  empty: {
    title: 'もぬけの殻',
    text: '気づけば城には誰もいなかった。魔物たちはみな辞めてしまったのだ。広い玉座の間で、魔王様はひとりカップラーメンをすすった。',
  },
};
