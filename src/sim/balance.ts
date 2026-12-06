// ゲームバランスの数値をまとめた場所。自動プレイBotでの検証結果をもとに調整する。

export const B = {
  SEC_PER_MIN: 0.15, // 1倍速で、ゲーム内1分 = 0.15秒
  DAY_START: 8 * 60,
  DAY_END: 18 * 60,
  GUEST_LAST: 16 * 60 + 30,
  GUEST_LEAVE: 17 * 60 + 20,
  NIGHT_SEC: 3.2, // 夜、魔物が寝床へ向かう演出の秒数
  DAYS: 30,

  START_GOLD: 420,
  START_FOOD: 36,
  START_MAT: 24,
  START_REP: 18,
  LORD_HP: 420,
  MANA_MAX: 100,
  MANA_REGEN: 2, // 襲撃中の毎秒回復（雷は25秒に1発ほど）
  RAID_START_MANA: 0.5, // 襲撃開始時の魔力（最大値に対する割合）。雷は開幕1発まで

  // 魔物の欲求（ゲーム内1分あたり）
  HUNGER_PER_MIN: 0.16,
  FATIGUE_PER_MIN: 0.115,
  EAT_MIN: 30,
  BATHE_MIN: 40,
  REST_MIN: 55,
  HUNGRY_AT: 48,
  TIRED_AT: 76,

  // 生産（効率1.0の働き手1人、ゲーム内1時間あたり）
  FARM_PER_H: 1.35,
  MINE_PER_H: 1.25,
  LAB_PER_H: 2.3,
  TRAPTECH_PER_H: 1.1,
  TRAIN_XP_PER_H: 9,
  LIBRARY_RP_PER_H: 1.1, // 図書館の研究ポイント
  LIBRARY_XP_PER_H: 5, // 図書館の司書が得る経験値
  ALCHEMY_FOOD_PER_H: 2.2, // 錬金工房が使う食料
  ALCHEMY_MAT_PER_H: 1.2, // 錬金工房が作る資材
  ALCHEMY_FOOD_KEEP: 30, // これより食料が少ないと錬金しない
  LEVEL_MUL: [1, 1.28, 1.6],

  // 客
  GUEST_BASE_PER_H: 0.45,
  GUEST_PER_REP: 0.021,
  KITCHEN_PRICE: 9,
  ONSEN_PRICE: 12,
  CASINO_PRICE: 22, // カジノの賭け金（大当たりで払い戻しあり）
  CASINO_JACKPOT: 0.11, // 大当たりの確率（ディーラーがいると下がる）
  HAUNTED_PRICE: 8,
  PRICE_LV: [1, 1.35, 1.8],
  STAFF_BONUS: 0.22,

  // 夜の精算
  SUBSIDY_BASE: 22,
  SUBSIDY_PER_REP: 0.65,
  UPKEEP_PER_ROOM: 3,
  INTEREST: [0.02, 0.03, 0.04],
  INTEREST_CAP: [40, 90, 170],
  CLEAR_COST: 30,
  PRISON_GRACE_NIGHTS: 1, // 看守がいなくても捕虜が逃げない夜の数（この次の夜に脱走）
  // 施設の移動（朝だけ）：1施設あたり 基本 + レベルごと。入れ替えは両方ぶん
  MOVE_GOLD: [40, 70, 110],
  MOVE_MAT: [6, 10, 16],
  FLOOR_COST: [
    [0, 0],
    [0, 0],
    [420, 70],
    [850, 140],
    [1500, 240],
  ] as [number, number][],
  CANDIDATE_REFRESH: 30,
  TROUBLE_RATE: 1.7, // トラブル発生率の全体倍率（ドタバタ感の要）

  // 戦闘（襲撃の主役は魔物。魔王の雷は「ここぞ」の必殺技）
  MON_ATK_MUL: 3, // 魔物の攻撃力の倍率
  MON_DMG_TAKEN: 0.42, // 魔物が受けるダメージの倍率（小さいほど打たれ強い）
  THUNDER_BASE: 100, // 必殺技なので威力は高い
  THUNDER_PER_DAY: 10,
  THUNDER_PER_RAID: 2, // 1回の襲撃で撃てる回数
  INFERNO_BASE: 40,
  INFERNO_PER_DAY: 5,
  LOOT_GOLD_PER_LV: 22,
  LOOT_MAT_PER_LV: 3,
  HERO_HP_PER_LV: 0.2,
  HERO_ATK_PER_LV: 0.13,
  MON_LV_MUL: 0.12,
  XP_PER_LEVEL: 60,
};
