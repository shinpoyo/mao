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
      title: 'ホワイト旅館',
      rank,
      score,
      text: '伝説の勇者を退けた夜、魔物たちは支配人を胴上げした。給料はちゃんと払われ、まかないはおいしく、温泉はいつも温かい。「魔界で一番働きたい旅館」ランキング第1位。勇者たちでさえ「次は泊まりに来ます」と言い残して帰っていった。',
      comment: 'ホネガワ「300年お仕えしてきましたが… こんなに笑顔の多い旅館は初めてです。支配人、あなたは最高の支配人です」',
    };
  }
  if (st.reputation >= 80) {
    return {
      key: 'overlord',
      title: '魔界一の名旅館',
      rank,
      score,
      text: '伝説の勇者すら追い返した名旅館の評判は、魔界のすみずみにまで広まった。予約は三年先までいっぱい。王国からは和平の使者が、なぜか浴衣姿でやってきた。',
      comment: 'ホネガワ「先代様の時代にもなかった大繁盛。先代様を超えましたな」',
    };
  }
  if (st.gold >= 4000) {
    return {
      key: 'rich',
      title: '大繁盛の大富豪',
      rank,
      score,
      text: '宝物庫には金貨が山と積まれ、魔界銀行の頭取が毎朝あいさつに来るようになった。勇者を撃退した翌日には「湯けむり旅館 2号館」の建設が始まったという。',
      comment: 'ホネガワ「支配人… 次は温泉チェーンの全国展開ですか？」',
    };
  }
  if (sat < 38) {
    return {
      key: 'black',
      title: 'ブラック旅館',
      rank,
      score,
      text: '勇者は追い返した。源泉も守った。…しかし魔物たちの目は死んでいた（ゾンビ以外も）。翌朝、魔物労働基準監督署の立ち入り調査が入ることになった。',
      comment: 'ホネガワ「勝ちは勝ちですが… 魔物たちにも、もう少し優しくしてあげてくださいね」',
    };
  }
  return {
    key: 'normal',
    title: '一人前の支配人',
    rank,
    score,
    text: '30日前はボロボロだった旅館は、今や湯けむりの絶えない立派な宿になった。問題児だらけの魔物たちとドタバタしながら、伝説の勇者まで退けたのだ。新米支配人はもう、どこに出しても恥ずかしくない一人前の支配人だ。',
    comment: 'ホネガワ「お疲れさまでした、支配人。…さて、明日からもドタバタの日々ですぞ」',
  };
}

export const GAMEOVER_TEXT: Record<'defeat' | 'bankrupt' | 'empty', { title: string; text: string }> = {
  defeat: {
    title: '源泉、封じられる',
    text: '支配人が倒れ、勇者たちは源泉に封印の札を貼った。湯けむりは消え、魔物たちは散り散りに。旅館には静寂だけが残った……。',
  },
  bankrupt: {
    title: '旅館、差し押さえ',
    text: '魔界銀行の取り立て屋たちが玄関に「差押」の札を貼った。源泉も、客室のふとんも、スライムのお気に入りのバケツも、すべて競売にかけられることになった。',
  },
  empty: {
    title: 'もぬけの殻',
    text: '気づけば旅館には誰もいなかった。魔物たちはみな辞めてしまったのだ。広い源泉の間で、支配人はひとりカップラーメンをすすった。',
  },
};
