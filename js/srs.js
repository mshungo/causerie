/* 間隔反復。FSRS-4.5 の既定の重みをそのまま使う。
   カードの状態は [次の日, 安定度S, 難しさD, 回数, 忘れた回数, 最後に見た日] の配列で持つ。 */
'use strict';

const SRS = (() => {
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const DECAY = -0.5, FACTOR = 19 / 81;
  const RETENTION = 0.9;      // ねらう想起率
  const MAX_INTERVALLE = 365;

  const d0 = (g) => borne(W[4] - (g - 3) * W[5], 1, 10);
  const rappel = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
  const intervalle = (s) => borne(Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1)), 1, MAX_INTERVALLE);

  /** note: 1 もう一度 / 2 やっと / 3 言えた / 4 すぐ言えた */
  function noter(carte, note, aujourdhui) {
    let [, s, d, n, l, dern] = carte || [0, 0, 0, 0, 0, 0];
    if (!n) {
      s = W[note - 1];
      d = d0(note);
    } else {
      const t = Math.max(0, aujourdhui - dern);
      const r = rappel(t, s);
      const dNouv = d - W[6] * (note - 3);
      d = borne(W[7] * d0(3) + (1 - W[7]) * dNouv, 1, 10);
      if (note === 1) {
        s = Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
        l += 1;
      } else {
        const bonus = (note === 2 ? W[15] : 1) * (note === 4 ? W[16] : 1);
        s = s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * bonus);
      }
    }
    s = Math.max(0.1, s);
    const iv = note === 1 ? 1 : intervalle(s);
    return [aujourdhui + iv, +s.toFixed(2), +d.toFixed(2), n + 1, l, aujourdhui];
  }

  const due = (carte, aujourdhui) => !!carte && carte[0] <= aujourdhui;
  /** いま思い出せる見込み（0〜1） */
  const force = (carte, aujourdhui) => (carte && carte[3] ? rappel(Math.max(0, aujourdhui - carte[5]), carte[1]) : 0);
  /** 「身についた」と数える目安：安定度が21日を超えたもの */
  const acquis = (carte) => !!carte && carte[1] >= 21;

  return { noter, due, force, acquis, intervalle, rappel };
})();
