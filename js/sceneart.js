/** Sprite placement for the original art pack. Coordinates are 1x; files are @2x. */

import { ART, SPR } from "./artmeta.js?v=47f978d959d2";

const src = (file) => `${ART}/${file}`;

/** Plot centre in the 1000×575 city view. Matches the baked city-base crop. */
export function foot(i, j) {
  const x2 = 1500 + (i - j) * 128;
  const y2 = 330 + (i + j) * 64;
  return { x: (x2 - 500) / 2, y: (y2 - 162) / 2 };
}

export function placed(file, i, j, fp = 1) {
  const s = SPR[file];
  const f = fp === 2 ? foot(i + 0.5, j + 0.5) : foot(i, j);
  return {
    src: src(file),
    left: f.x - s.ax / 2,
    top: f.y - s.ay / 2 + 2,
    w: s.w / 2,
    h: s.h / 2,
    z: Math.round((i + j + (fp === 2 ? 0.8 : 0)) * 10),
  };
}

/** [file, i, j, footprint] footprint 2 is the keep. */
export const BUILD_SPOT = {
  main: ["city/bld_zhucheng.webp", 3, 3, 2],
  mint: ["city/bld_zhubichang.webp", 0, 1, 1],
  shangshu: ["city/bld_shangshutai.webp", 1, 2, 1],
  granary: ["city/bld_liangcang.webp", 0, 3, 1],
  vault: ["city/bld_yinku.webp", 1, 4, 1],
  strategy: ["city/bld_junjichu.webp", 2, 5, 1],
  barracks: ["city/bld_bingying.webp", 3, 6, 1],
  drill: ["city/bld_xiaochang.webp", 2, 6, 1],
  market: ["city/bld_shichang.webp", 5, 5, 1],
  shop: ["city/bld_shangdian.webp", 6, 6, 1],
  bank: ["city/bld_qianzhuang.webp", 0, 6, 1],
  smith: ["city/bld_tiejiangpu.webp", 1, 6, 1],
  post: ["city/bld_yizhan.webp", 4, 7, 1],
  textile: ["city/bld_fangzhiju.webp", 7, 5, 1],
  account: ["city/bld_zhangfang.webp", 5, 7, 1],
  drill2: ["city/bld_jianlou.webp", 7, 1, 1],
};

export const HOUSE_SPOT = [
  ["house1", 1, 0], ["house2", 2, 0], ["house3", 3, 0], ["house4", 4, 1],
  ["house5", 5, 1], ["house6", 5, 2], ["house7", 6, 3], ["house8", 6, 4],
  ["house9", 6, 5], ["house10", 7, 6],
];

/** Lower ranks move outward toward the camera. Keep mirrored lanes clear at centre. */
export const FORM = {
  7: [151, 232], 8: [117, 363], 9: [79, 498],
  4: [275, 224], 5: [244, 355], 6: [211, 490],
  1: [395, 216], 2: [368, 347], 3: [341, 482],
};

export function stackKind(u) {
  if (u.klass === "spear") return "spearman";
  if (["cavalry","archer","mechanic","support","medic","scheme"].includes(u.klass)) return u.klass;
  return "infantry";
}

export function stackDraw(kind, pose, face) {
  const file = `battle/stack_${kind}_${pose}_${face}.webp`;
  const s = SPR[file] || SPR[`battle/stack_infantry_${pose}_${face}.webp`];
  const use = SPR[file] ? file : `battle/stack_infantry_${pose}_${face}.webp`;
  return { src: src(use), w: s.w * 0.5, h: s.h * 0.5 };
}

export function flagDraw(color, mirror) {
  const file = `battle/flag_${color}_a_blank${mirror ? "_l" : ""}.webp`;
  const s = SPR[file];
  return { src: src(file), w: s.w * 0.42, h: s.h * 0.42 };
}

export function campDraw(kind, index) {
  const file = kind === "locked" ? "campaign/supply_carts.webp"
    : kind === "leader" || kind === "boss" || kind === "legion" ? (index % 2 ? "campaign/fort_palisade.webp" : "campaign/camp_large.webp")
    : kind === "elite" ? "campaign/camp_small.webp"
    : (index % 3 === 0 ? "campaign/tent_command.webp" : "campaign/camp_rebel.webp");
  const s = SPR[file];
  const sc = 0.55;
  return { src: src(file), w: s.w * sc, h: s.h * sc, ax: s.ax * sc, ay: s.ay * sc };
}
