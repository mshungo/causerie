/* 本番の段。意見を考えることとフランス語にすることを一度に求めないように、四つに分けて上げていく。
   1〜3 では、お題ごとの見本（立場、理由、例、譲歩の4文）を使う。4 は etapes2.js の「お題で話す」。 */
'use strict';

const PALIERS = [
  { nom: '読む', quoi: '見本の4文を声に出して読む' },
  { nom: 'はめる', quoi: '理由と例を選び、4文にして言う' },
  { nom: '自分で言う', quoi: '論点の日本語だけを見て、30秒で4文を言う' },
  { nom: '三回話す', quoi: '同じ話を、時間を縮めて三回話す' },
];
const Palier = {
  get n() { return borne(Store.profil.palier || 1, 1, 4); },
  get bas() { return this.n < 4; },
  get ici() { return PALIERS[this.n - 1]; },
  mettre(n) { Store.majProfil({ palier: borne(n, 1, 4), palierOk: 0 }); },
  /** 段を選ぶボタン。上げるのも下げるのも、いつでもできる。 */
  vue(surChoix, etiquette = true) {
    const quoi = h('p', { class: 'note' }, this.ici.quoi);
    return h('div', { class: 'pile serre' }, etiquette ? h('span', { class: 'etiquette' }, '本番の段') : null,
      groupeChoix(PALIERS.map((p, i) => [i + 1, `${i + 1} ${p.nom}`]), this.n, (n) => { this.mettre(n); quoi.textContent = this.ici.quoi; if (surChoix) surChoix(); }), quoi);
  },
};

/* 4段目で「出てこない」を押したときに、順に見せる出だし */
const AMORCES = ['À mon avis, …', "D'abord, …", 'Par exemple, …', 'De plus, …', 'Cela dit, …', "C'est pourquoi …"];

const avisDe = (et) => { const s = et.sujet || Donnees.D.sujets.find((x) => x.id === et.sujetId); return s && s.avis && s.avis.length === 2 ? s.avis : null; };

/** 見本の4文。r は理由の番号、e は例の番号。 */
function quatrePhrases(a, r, e) {
  const suite = (tete, teteJa, [fr, ja]) => ({ tete, fr: `${tete} ${fr}.`, ja: `${teteJa}、${ja}。`, amorce: `${tete} ${fr.split(' ').slice(0, 3).join(' ')} …` });
  return [
    { tete: a.pos[0], fr: a.pos[0], ja: a.pos[1], amorce: `${a.pos[0].split(' ').slice(0, 3).join(' ')} …` },
    suite("D'abord,", 'まず', a.r[r].t),
    suite('Par exemple,', 'たとえば', a.r[r].ex[e]),
    suite('Cela dit,', 'とはいえ', a.conc),
  ];
}

Etapes.echelle = (cont, et, ctx) => {
  const s = et.sujet || Donnees.D.sujets.find((x) => x.id === et.sujetId);
  const avis = avisDe(et);
  const E = { cote: null, r: 0, e: 0, comptes: new Set() };
  const feuille = h('div', { class: 'feuille pile entre' });
  const zone = h('div', { class: 'pile' });
  poser(cont, feuille);

  /** 画面の頭。どの画面からも段を下げられる。 */
  function page(...corps) {
    Son.taire();
    vider(zone);
    poser(feuille, enTete(et, ctx, h('span', { class: 'note' }, `${Palier.n}段目　${Palier.ici.nom}`)), h('p', { class: 'fr moyen' }, s.question), ...corps);
    window.scrollTo(0, 0);
  }
  const bas = (...boutons) => h('div', { class: 'rangee fin' },
    Palier.n > 1 ? h('button', { class: 'btn texte', type: 'button', onclick: () => { E.comptes.clear(); Palier.mettre(Palier.n - 1); jouer(); } }, '段を下げる') : null, boutons);
  const phrases = () => quatrePhrases(avis[E.cote], E.r, E.e);
  const lignes = (ps, fr) => h('div', { class: 'pile' }, ps.map((p) => h('div', { class: 'pile serre' }, fr ? h('p', { class: 'fr' }, fr(p)) : null, h('p', { class: fr ? 'note' : 'ja' }, p.ja))));
  const tuile = (fr, ja, action) => h('button', { class: 'tuile', type: 'button', onclick: action }, h('b', { class: 'fr fin', style: { backgroundImage: 'none' } }, fr), h('span', null, ja));

  function choisirCote() {
    const fond = s.declencheur ? [s.declencheur] : [s.doc1, s.doc2].filter(Boolean);
    page(
      h('p', { class: 'ja' }, 'どちらかの立場を選ぶ。自分の考えと違っていてもかまわない。'),
      h('div', { class: 'pile serre' }, avis.map((a, i) => tuile(a.pos[0], a.pos[1], () => { E.cote = i; E.r = 0; E.e = 0; jouer(); }))),
      fond.length ? h('details', { class: 'plie' }, h('summary', null, 'お題の背景を読む'), fond.map((c) => h('p', { class: 'fr fin' }, c)), h('p', { class: 'note petit' }, '練習用に作った文章で、人物や数字は実在しない。')) : null,
      bas());
  }

  function jouer() {
    if (!Palier.bas) { et.choisi = true; return Etapes.parole(cont, et, ctx); }
    if (E.cote == null) return choisirCote();
    return [lire, remplir, seul][Palier.n - 1]();
  }

  /** 話す（読む）ボタン。押すと zone で録り始める。 */
  function parler(libelle, opts) {
    const b = h('button', { class: 'btn rouge gros', type: 'button', onclick: () => {
      const pied = b.parentNode; pied.remove();
      prise(zone, { ...opts, surFin: apres });
    } }, libelle);
    return b;
  }

  /* 1 読む */
  function lire() {
    const ps = phrases();
    page(lignes(ps, (p) => p.fr), h('div', { class: 'rangee' }, bEcouter(ps.map((p) => p.fr).join(' '))), zone,
      bas(parler('声に出して読む', { sec: 45, libelleFin: '読み終えた' })));
  }

  /* 2 はめる：理由を選び、例を選び、出だしを見ながら言う */
  function remplir() {
    const a = avis[E.cote];
    page(h('p', { class: 'ja' }, '理由を選ぶ。'),
      h('div', { class: 'pile serre' }, a.r.map((x, i) => tuile(`D'abord, ${x.t[0]}.`, `${x.t[1]}。`, () => { E.r = i; exemple(); }))), bas());
  }
  function exemple() {
    const x = avis[E.cote].r[E.r];
    page(h('p', { class: 'fr' }, `D'abord, ${x.t[0]}.`), h('p', { class: 'ja' }, '例を選ぶ。'),
      h('div', { class: 'pile serre' }, x.ex.map((y, i) => tuile(`Par exemple, ${y[0]}.`, `${y[1]}。`, () => { E.e = i; dire(); }))), bas());
  }
  function dire() {
    const ps = phrases();
    page(lignes(ps, (p) => (p === ps[0] ? p.fr : `${p.tete} …`)), zone,
      bas(parler('4文を言う', { sec: 45, aides: ps.slice(1).map((p) => p.amorce) })));
  }

  /* 3 自分で言う：日本語の論点だけを見る */
  function seul() {
    const ps = phrases();
    page(lignes(ps, null), zone,
      bas(h('button', { class: 'btn calme', type: 'button', onclick: () => { E.e = 1 - E.e; if (!E.e) E.r = 1 - E.r; seul(); } }, '別の論点にする'),
        parler('0:30 話す', { sec: 30, aides: ps.map((p) => p.amorce) })));
  }

  function apres(res) {
    Store.majJour({ '+mots': res.mots, '+tours': 1, '+sec': Math.round(res.duree), sujet: s.titre });
    const ps = phrases();
    page(
      res.url ? h('audio', { controls: true, src: res.url }) : null,
      res.texte ? h('details', { class: 'plie' }, h('summary', null, '聞きとられた文を見る'), h('p', { class: 'fr fin' }, res.texte)) : null,
      Palier.n > 1 ? h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '見本'), lignes(ps, (p) => p.fr), h('div', { class: 'rangee' }, bEcouter(ps.map((p) => p.fr).join(' ')))) : null,
      h('p', { class: 'ja' }, Palier.n === 1 ? '最後まで読めたか。' : '4文を言えたか。'),
      h('div', { class: 'choix' }, [['ok', Palier.n === 1 ? '読めた' : '言えた'], ['mi', 'つかえた'], ['non', '出てこなかった']].slice(0, Palier.n === 1 ? 2 : 3).map(([v, lib]) => h('button', { type: 'button', onclick: () => bilan(v) }, lib))));
  }

  function bilan(v) {
    if (v === 'ok' && !E.comptes.has(E.cote)) { E.comptes.add(E.cote); Store.majProfil({ palierOk: (Store.profil.palierOk || 0) + 1 }); }
    const monter = v === 'ok' && Store.profil.palierOk >= 2;
    const n = Palier.n;
    const encore = h('button', { class: 'btn calme', type: 'button', onclick: jouer }, 'もう一度');
    const autre = h('button', { class: 'btn calme', type: 'button', onclick: () => { E.cote = 1 - E.cote; E.r = 0; E.e = 0; jouer(); } }, '反対の立場でも言う');
    const suite = h('button', { class: 'btn rouge', type: 'button', onclick: finir }, '次へ');
    if (monter) {
      page(h('p', { class: 'ja' }, `この段で${Store.profil.palierOk}回できた。次の段は「${PALIERS[n].nom}」で、${PALIERS[n].quoi}。`),
        h('div', { class: 'rangee' }, h('button', { class: 'btn', type: 'button', onclick: () => { E.comptes.clear(); Palier.mettre(n + 1); page(h('p', { class: 'ja' }, `${n + 1}段目に上がった。次の回からこの段で始まる。`), h('div', { class: 'rangee fin' }, h('button', { class: 'btn calme', type: 'button', onclick: jouer }, 'いまのお題で試す'), suite)); } }, '次の段に上がる')),
        h('div', { class: 'rangee fin' }, autre, h('button', { class: 'btn calme', type: 'button', onclick: finir }, 'この段を続ける')));
      return;
    }
    page(h('p', { class: 'ja' }, v === 'ok' ? '今日の本番はここまででよい。' : v === 'mi' ? `もう一度${n === 1 ? '読む' : '言う'}か、このまま次へ進む。` : '一つ下の段で言ってみる。このまま次へ進んでもよい。'),
      v === 'ok' ? h('div', { class: 'rangee fin' }, autre, suite) : bas(encore, suite));
  }

  function finir() {
    Store.marquerFait(s.id);
    if (et.slot) Parcours.ecrireMemo({ ['sujet' + et.slot]: s.id });
    ctx.suivant({ titre: s.titre, panier: [] });
  }

  jouer();
};
