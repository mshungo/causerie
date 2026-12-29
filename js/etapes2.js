/* 練習の画面その2：本番（お題で話す、Claude と対話する）、測定、ふり返り。 */
'use strict';

/* ---------- 話すのをとる部品 ---------- */
/**
 * zone の中に、残り時間・声の大きさ・聞きとった文を出して、話すのをとる。
 * 必ずクリックの中から呼ぶ。時間が来るか「話し終えた」を押すと surFin(結果) を呼ぶ。
 * aides（文の出だしの列）があれば「出てこない」のボタンを出し、押すたびに次の一つを見せる。
 */
function prise(zone, { sec, cibles = [], libelleFin = '話し終えた', aides = [], surFin }) {
  const tps = h('div', { class: 'minuteur' }, fmtDuree(sec));
  const barre = h('i'); const niv = h('i');
  const direct = h('div', { class: 'direct' });
  const puces = cibles.map((e) => ({ e, el: h('span', { class: 'puce gris fr-puce' }, e.fr) }));
  const avis = h('p', { class: 'note' });
  const fin = h('button', { class: 'btn rouge', type: 'button' }, libelleFin);
  const zoneAides = h('div', { class: 'pile serre' }); let vues = 0;
  const aide = aides.length ? h('button', { class: 'btn calme', type: 'button', onclick: () => {
    ajouter(zoneAides, h('p', { class: 'fr moyen' }, aides[vues++]));
    if (vues >= aides.length) aide.remove();
  } }, '出てこない') : null;
  let clos = false;

  const cap = Son.capter({
    surTexte(t) {
      direct.textContent = t.length > 220 ? '…' + t.slice(-220) : t;
      puces.forEach((p) => { if (contientExpr(t, p.e.fr)) p.el.className = 'puce ok fr-puce'; });
    },
    surNiveau(n) { niv.style.width = `${Math.min(100, n * 500)}%`; },
    surErreur(code) {
      avis.textContent = code === 'refus' ? 'マイクが許可されていない。時間だけ計って続ける。'
        : code === 'micro' ? 'マイクが見つからない。時間だけ計って続ける。'
          : '聞き取りが止まった。時間だけ計って続ける。';
    },
  });
  if (!cap.mode) avis.textContent = 'この画面では声を文字にできない。時間を計るので、声に出して話す。';

  const chrono = decompte(sec, { el: tps, jauge: barre, surFin: terminer });
  async function terminer() {
    if (clos) return; clos = true;
    chrono.stop(); fin.disabled = true; fin.textContent = '止めている';
    const res = (await cap.arreter()) || { texte: '', mots: 0, duree: chrono.ecoule() };
    res.cibles = puces.filter((p) => contientExpr(res.texte, p.e.fr)).map((p) => p.e.id);
    surFin(res);
  }
  fin.addEventListener('click', terminer);

  poser(zone, h('div', { class: 'pile entre' },
    tps, h('div', { class: 'jauge' }, barre),
    Son.peutEnregistrer() && Store.profil.enregistrer ? h('div', { class: 'niveau-son' }, niv) : null,
    puces.length ? h('div', { class: 'rangee' }, puces.map((p) => p.el)) : null,
    zoneAides, direct, avis, h('div', { class: 'rangee fin' }, aide, fin)));
  return { terminer, abandonner() { clos = true; chrono.stop(); cap.arreter(); } };
}

/**
 * 一回分の数字。前に出すのは、ひと息で話せた語数（間から間まで）と1分あたりの語数。
 * avant があれば、前の回より良くなったものに色をつける。間の長さそのものは良し悪しを言わない。
 */
function mesuresVue(res, avant) {
  const cases = [];
  const mieux = (k) => avant && avant[k] && res[k] && res[k] > avant[k];
  if (res.mlr) cases.push(h('div', { class: mieux('mlr') ? 'haut' : '' }, h('b', null, String(res.mlr), h('small', null, '語')), h('span', null, 'ひと息で話した長さ')));
  if (res.dpm) cases.push(h('div', { class: mieux('dpm') ? 'haut' : '' }, h('b', null, String(res.dpm)), h('span', null, '1分あたりの語数')));
  if (res.phonation) {
    const parMin = res.duree ? Math.round(res.pauses / res.duree * 60) : 0;
    const avantMin = avant && avant.duree && avant.phonation ? avant.pauses / avant.duree * 60 : null;
    cases.push(h('div', { class: avantMin != null && parMin < avantMin ? 'haut' : '' }, h('b', null, String(parMin)), h('span', null, '間の数（1分あたり）')));
  }
  if (res.mots) cases.push(h('div', null, h('b', null, String(res.mots)), h('span', null, '話した語数')));
  if (!cases.length) cases.push(h('div', null, h('b', null, fmtDuree(res.duree)), h('span', null, '話した時間')));
  return h('div', { class: 'mesures' }, cases);
}

/**
 * Claude の添削を並べる。直しは、まず自分で言い直してから見る（言い直しを促すほうが残る）。
 * チェックしたものは、あとで復習のカードになる。初めからチェックが入るのは二つまで。
 */
function retourVue(r, panier) {
  if (!r) return null;
  const bloc = h('div', { class: 'pile entre' });
  if (r.point_fort) ajouter(bloc, h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, 'よかった点'), h('p', { class: 'fr' }, r.point_fort)));
  const lignes = [];
  const ligne = (item, avant, apres, pourquoi) => {
    panier.push(item);
    const coche = h('input', { type: 'checkbox', checked: item.garde, onchange: (ev) => { item.garde = ev.currentTarget.checked; } });
    const cache = h('span', { class: 'pile serre', hidden: !!avant }, h('span', { class: 'mieux' }, apres), pourquoi ? h('span', { class: 'pourquoi' }, pourquoi) : null,
      h('label', { class: 'pourquoi' }, coche, ' 復習に入れる'));
    const voir = h('button', { class: 'btn calme mini', type: 'button', onclick: () => { voir.parentNode.remove(); cache.hidden = false; } }, '直しを見る');
    lignes.push(h('div', { class: 'correction' }, avant ? h('span', { class: 'dit' }, avant) : null, avant ? h('div', null, voir) : null, cache));
  };
  let gardes = 0;
  (r.corrections || []).slice(0, 3).forEach((c) => {
    if (!c || !c.mieux) return;
    ligne({ fr: c.mieux, ja: c.ja || '', dit: c.dit || '', note: c.pourquoi || '', garde: gardes++ < 2 }, c.dit, c.mieux, c.pourquoi);
  });
  (r.manques || []).slice(0, 2).forEach((c) => {
    if (!c || !c.fr) return;
    ligne({ fr: c.fr, ja: c.ja || '', dit: '', note: '言えなかったこと', garde: gardes++ < 2 }, c.ja, c.fr, '');
  });
  (r.enrichir || []).slice(0, 2).forEach((c) => {
    if (!c || !c.essayez) return;
    ligne({ fr: c.essayez, ja: c.ja || '', dit: c.au_lieu_de || '', note: '言い方を広げる', garde: false }, c.au_lieu_de, c.essayez, '');
  });
  if (lignes.length) ajouter(bloc, h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '直し'), h('p', { class: 'note' }, '自分で言い直してから、直しを見る。'), h('div', null, lignes)));
  if (r.structure) ajouter(bloc, h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '組み立て'), h('p', { class: 'fr fin' }, r.structure)));
  if (r.interaction) ajouter(bloc, h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, 'やりとり'), h('p', { class: 'fr fin' }, r.interaction)));
  return bloc;
}
/** 選んだ直しを復習のカードにする */
function garderPanier(panier) {
  panier.filter((x) => x.garde).forEach((x) => {
    const id = Store.ajouterPerso({ fr: x.fr, ja: x.ja, note: x.note, dit: x.dit });
    if (!Store.carte(id)) Store.noter(id, 2);
  });
}
const panierVue = (panier) => panier.map((item) => h('div', { class: 'correction' }, h('label', null,
  h('input', { type: 'checkbox', checked: item.garde, onchange: (ev) => { item.garde = ev.currentTarget.checked; } }),
  h('span', { class: 'pile serre' }, item.dit ? h('span', { class: 'dit' }, item.dit) : item.ja ? h('span', { class: 'pourquoi' }, item.ja) : null, h('span', { class: 'mieux' }, item.fr)))));

/* ---------- お題の中身をそろえる ---------- */
function matiereDe(et) {
  const D = Donnees.D;
  if (et.mode === 'culture') {
    const t = D.textes.find((x) => x.id === et.texteId);
    if (!t) return null;
    const q = t.questions || [];
    return { cle: t.id, titre: t.titre, corps: [t.fr], question: q[1] || q[0] || 'Présentez ce sujet et donnez votre avis.', pistes: [], jury: q.slice(0, 1), lexique: t.mots || [], niveau: 'B2-C1' };
  }
  const s = et.sujet || D.sujets.find((x) => x.id === et.sujetId);
  if (!s) return null;
  const liste = (x) => (Array.isArray(x) ? x.map((y) => (typeof y === 'string' ? y : y.titre || y.fr || y.idee || Object.values(y).filter((v) => typeof v === 'string').join(' : '))) : []);
  if (s.type === 'c1') {
    return { cle: s.id, titre: s.titre, corps: [s.doc1, s.doc2].filter(Boolean), docs: true, question: s.question, invente: true,
      pistes: (s.plan || []).map((pl, i) => (typeof pl === 'string' ? { nom: `${i + 1}`, items: [pl] } : { nom: pl.partie_fr || `${i + 1}`, items: liste(pl.idees) })), jury: liste(s.jury), lexique: s.lexique || [], niveau: 'C1' };
  }
  return { cle: s.id, titre: s.titre, corps: [s.declencheur].filter(Boolean), question: s.question, invente: true,
    pistes: [{ nom: '賛成の論点', items: liste(s.pour) }, { nom: '反対の論点', items: liste(s.contre) }, { nom: '例', items: liste(s.exemples) }].filter((p) => p.items.length),
    jury: liste(s.jury), lexique: s.lexique || [], niveau: s.niv || 'B2' };
}
const lexiqueVue = (lex) => (lex && lex.length ? h('details', { class: 'plie' }, h('summary', null, '語彙を見る'),
  h('div', { class: 'rangee' }, lex.map((l) => h('span', { class: 'puce gris' }, h('span', { class: 'fr-puce' }, l.fr), l.ja ? `　${l.ja}` : '')))) : null);
const ciblesVue = (cibles) => (cibles.length ? h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '今日の表現を入れる'), h('div', { class: 'rangee' }, cibles.map((e) => h('span', { class: 'puce fr-puce' }, e.fr)))) : null);

/* ---------- Claude の外で開いているとき：依頼文を写して貼り、答えを貼り戻す ---------- */
async function copier(texte, zone) {
  try { await navigator.clipboard.writeText(texte); return true; } catch (e) {
    const t = h('textarea', { class: 'champ', readonly: true, rows: '4' }); t.value = texte;
    ajouter(zone, t); t.focus(); t.select();
    return false;
  }
}
function relaisVue(zone, demande, surRetour) {
  const manque = h('input', { class: 'champ', type: 'text', placeholder: '言えなかったことを日本語で書く（なければ空のまま）' });
  const avis = h('p', { class: 'note' }); const secours = h('div');
  const champ = h('textarea', { class: 'champ', rows: '4', placeholder: '返ってきた答えを貼る', 'aria-label': '返ってきた答え' });
  const lire = h('button', { class: 'btn', type: 'button', onclick: () => {
    const r = IA.lireReponse(champ.value);
    if (r) surRetour(r); else avis.textContent = '答えを読めなかった。{ から } までを全部貼る。';
  } }, '添削を読みこむ');
  const suite = h('div', { class: 'pile', hidden: true }, champ, h('div', { class: 'rangee fin' }, lire));
  const copie = h('button', { class: 'btn rouge', type: 'button', onclick: async () => {
    vider(secours);
    const ok = await copier(demande(manque.value.trim()), secours);
    avis.textContent = ok ? '依頼文をコピーした。Claude などに貼って送り、返ってきた答えを下に貼る。' : '下の依頼文をコピーして Claude などに貼り、返ってきた答えをその下に貼る。';
    suite.hidden = false;
  } }, '添削の依頼文をコピーする');
  poser(zone, manque, h('div', { class: 'rangee fin' }, h('a', { class: 'btn calme', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'Claude を開く'), copie), avis, secours, suite);
}

/* ---------- 本番：お題で話す ---------- */
Etapes.parole = (cont, et, ctx) => {
  if (et.choix && et.choix.length > 1 && !et.choisi) {
    const sujets = et.choix.map((id) => Donnees.D.sujets.find((s) => s.id === id)).filter(Boolean);
    if (sujets.length > 1) {
      poser(cont, h('div', { class: 'feuille pile entre' },
        enTete(et, ctx),
        h('p', { class: 'titre' }, '話したいお題を選ぶ'),
        h('div', { class: 'pile serre' }, sujets.map((s) => h('button', { class: 'tuile', type: 'button', onclick: () => { et.sujetId = s.id; et.choisi = true; Etapes.parole(cont, et, ctx); } },
          h('b', { class: 'fr moyen', style: { backgroundImage: 'none' } }, s.titre), h('span', { class: 'fr fin', style: { backgroundImage: 'none' } }, s.question))))));
      return;
    }
  }
  if (Palier.bas && avisDe(et)) return Etapes.echelle(cont, et, ctx);
  const m = matiereDe(et);
  if (!m) return ctx.suivant({});
  const descendre = avisDe(et) ? () => { Son.taire(); Palier.mettre(3); Etapes.echelle(cont, et, ctx); } : null;
  const cibles = (et.cibles || []).map(Donnees.expr).filter(Boolean);
  const E = { tours: [], retour: null, panier: [], reponses: [] };
  const reprise = et.mode === 'reprise';
  const sujetTexte = `${m.titre}. ${m.question}`;
  const tete = (extra) => enTete(et, ctx, extra);
  const numTour = (i) => h('span', { class: 'note' }, et.tours.length > 1 ? `${i + 1}回目 / ${et.tours.length}回` : '');

  function sujetBloc(ouvert) {
    return h('div', { class: 'pile' },
      h('p', { class: 'fr grand' }, m.titre),
      ouvert ? m.corps.map((c, i) => h('div', { class: 'pile serre' }, m.docs ? h('span', { class: 'etiquette' }, `Document ${i + 1}`) : null, h('p', { class: 'fr' }, c))) : null,
      ouvert && m.invente ? h('p', { class: 'note petit' }, '練習用に作った文章で、人物や数字は実在しない。') : null,
      h('p', { class: 'fr moyen' }, m.question));
  }

  function preparation() {
    const tps = h('span', { class: 'note' });
    const chrono = decompte(et.prep, { el: tps });
    const defi = Store.profil.defi;
    const aller = h('button', { class: 'btn rouge gros', type: 'button' }, `${fmtDuree(et.tours[0])} 話す`);
    const feuille = h('div', { class: 'feuille pile entre' },
      tete(h('span', { class: 'note' }, '準備　', tps)),
      sujetBloc(!reprise),
      reprise ? h('p', { class: 'ja' }, '前に話したお題。メモを見ずに、組み立てを思い出してから一度だけ話す。') : null,
      m.pistes.length ? h('details', { class: 'plie', open: true }, h('summary', null, '手がかり'),
        h('div', { class: 'pile serre' }, m.pistes.map((p) => h('div', null, h('span', { class: m.docs ? 'fr fin' : 'etiquette', style: m.docs ? { fontWeight: '600' } : null }, p.nom), h('ul', { class: 'fr fin', style: { margin: '0', paddingLeft: '20px' } }, p.items.map((i) => h('li', null, i))))))) : null,
      lexiqueVue(m.lexique),
      ciblesVue(cibles),
      defi ? h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '前回からの課題'), h('p', { class: 'fr fin' }, defi)) : null,
      h('div', { class: 'rangee fin' }, descendre ? h('button', { class: 'btn texte', type: 'button', onclick: () => { chrono.stop(); descendre(); } }, '段を下げる') : null, aller));
    aller.addEventListener('click', () => { chrono.stop(); tour(0, feuille); });
    poser(cont, feuille);
  }

  function tour(i, feuille) {
    const zone = h('div');
    poser(feuille,
      tete(numTour(i)),
      h('p', { class: 'fr moyen' }, m.question),
      E.retour && E.retour.defi && i > 0 ? h('div', { class: 'reponse' }, h('p', { class: 'fr fin' }, E.retour.defi)) : null,
      zone);
    prise(zone, { sec: et.tours[i], cibles, aides: AMORCES, surFin: (res) => apres(i, res, feuille) });
    window.scrollTo(0, 0);
  }

  function apres(i, res, feuille) {
    E.tours.push(res);
    Store.majJour({ '+mots': res.mots, '+tours': 1, '+sec': Math.round(res.duree), sujet: m.titre,
      ...(i === 0 && res.dpm ? { dpm1: res.dpm } : {}), ...(i === 0 && res.mlr ? { mlr: res.mlr } : {}), ...(res.dpm ? { dpm: res.dpm } : {}) });
    const dernier = i + 1 >= et.tours.length;
    const zoneRetour = h('div', { class: 'pile' });
    const suite = h('button', { class: 'btn', type: 'button' });
    poser(feuille,
      tete(numTour(i)),
      h('p', { class: 'fr moyen' }, m.question),
      mesuresVue(res, E.tours[i - 1]),
      res.url ? h('audio', { controls: true, src: res.url }) : null,
      res.texte ? h('details', { class: 'plie' }, h('summary', null, '聞きとられた文を見る'), h('p', { class: 'fr fin' }, res.texte)) : null,
      zoneRetour,
      h('div', { class: 'rangee fin' }, suite));

    suite.textContent = !dernier ? `同じ話を ${fmtDuree(et.tours[i + 1])} で言い直す` : et.questions > 0 ? '質問に答える' : '次へ';
    suite.addEventListener('click', () => {
      Son.taire();
      if (!dernier) tour(i + 1, feuille);
      else if (et.questions > 0) question(0, feuille);
      else finir();
    });

    /* 添削は最初の回のあとに一度だけ受ける。言い直しで直しを使うため。 */
    const peut = i === 0 && !E.retour && IA.dispo() && res.mots >= 15;
    if (peut) {
      suite.className = 'btn calme';
      const manque = h('input', { class: 'champ', type: 'text', placeholder: '言えなかったことを日本語で書く（なければ空のまま）' });
      const demander = h('button', { class: 'btn rouge', type: 'button' }, '添削を受ける');
      ajouter(zoneRetour, manque, h('div', { class: 'rangee fin' }, demander));
      demander.addEventListener('click', async () => {
        poser(zoneRetour, h('p', { class: 'note' }, 'Claude が読んでいる。'));
        const r = await IA.retour({ sujet: sujetTexte, transcription: res.texte, cibles: cibles.map((e) => e.fr), duree: res.duree, niveau: m.niveau, manque: manque.value.trim() });
        if (!zoneRetour.isConnected) { if (r) E.retour = r; return; }
        vider(zoneRetour);
        if (r) {
          E.retour = r;
          ajouter(zoneRetour, retourVue(r, E.panier), r.defi && !dernier ? h('div', { class: 'reponse pile serre' }, h('span', { class: 'etiquette' }, '次の回で'), h('p', { class: 'fr' }, r.defi)) : null);
          suite.className = 'btn rouge';
        } else ajouter(zoneRetour, h('p', { class: 'note' }, IA.message || '添削を受けとれなかった。'));
      });
    } else if (i === 0 && !E.retour && IA.relais() && res.mots >= 15) {
      suite.className = 'btn calme';
      relaisVue(zoneRetour, (manque) => IA.demandeRetour({ sujet: sujetTexte, transcription: res.texte, cibles: cibles.map((e) => e.fr), duree: res.duree, niveau: m.niveau, manque }), (r) => {
        E.retour = r;
        poser(zoneRetour, retourVue(r, E.panier), r.defi && !dernier ? h('div', { class: 'reponse pile serre' }, h('span', { class: 'etiquette' }, '次の回で'), h('p', { class: 'fr' }, r.defi)) : null);
        suite.className = 'btn rouge';
      });
    } else {
      suite.className = 'btn rouge';
      if (i === 0 && !E.retour) {
        ajouter(zoneRetour, h('p', { class: 'note' }, !res.texte ? (res.url ? '録音を聞いて、言いよどんだ所を一つ決めてから言い直す。' : '言いよどんだ所を一つ決めてから言い直す。')
          : res.mots < 15 ? '聞きとれた語が少なく、添削に回せなかった。' : (IA.message || '')));
        if (descendre && res.texte && res.mots < 15) ajouter(zoneRetour, h('div', { class: 'rangee' }, h('button', { class: 'btn calme mini', type: 'button', onclick: descendre }, '段を下げて言う')));
      }
    }
    window.scrollTo(0, 0);
  }

  async function question(k, feuille) {
    const deja = E.reponses.map((r) => r.q);
    const zone = h('div', { class: 'pile' });
    poser(feuille, tete(h('span', { class: 'note' }, `質問 ${k + 1} / ${et.questions}`)), h('p', { class: 'note' }, m.titre), zone);
    ajouter(zone, h('p', { class: 'note' }, '質問を用意している。'));
    let q = null;
    const dernierTexte = E.tours.map((t) => t.texte).filter(Boolean).pop() || '';
    if (IA.dispo() && dernierTexte.length > 80) {
      const r = await avecDelai(IA.relance({ sujet: sujetTexte, transcription: dernierTexte, deja }), 12000);
      q = r && r.question;
    }
    if (!q) q = m.jury.filter((x) => !deja.includes(x))[0] || 'Pourriez-vous préciser votre position par un exemple concret ?';
    if (!zone.isConnected) return;
    const repondre = h('button', { class: 'btn rouge', type: 'button' }, '答える');
    const zonePrise = h('div');
    poser(zone, h('p', { class: 'fr grand' }, q), h('div', { class: 'rangee' }, bEcouter(q, { libelle: '質問を聞く' })), zonePrise, h('div', { class: 'rangee fin' }, repondre));
    Son.dire(q);
    repondre.addEventListener('click', () => {
      repondre.remove();
      prise(zonePrise, { sec: 60, surFin: (res) => {
        E.reponses.push({ q, texte: res.texte });
        Store.majJour({ '+mots': res.mots, '+sec': Math.round(res.duree) });
        const suite = h('button', { class: 'btn rouge', type: 'button', onclick: () => (k + 1 < et.questions ? question(k + 1, feuille) : finir()) }, k + 1 < et.questions ? '次の質問' : '次へ');
        poser(zonePrise, h('div', { class: 'pile' }, res.url ? h('audio', { controls: true, src: res.url }) : null,
          res.texte ? h('p', { class: 'fr fin' }, res.texte) : null, h('div', { class: 'rangee fin' }, suite)));
      } });
    });
  }

  function finir() {
    Son.taire();
    Store.marquerFait(m.cle);
    if (et.mode === 'nouveau' && et.sujetId && et.slot) Parcours.ecrireMemo({ ['sujet' + et.slot]: et.sujetId });
    const premier = E.tours[0] || {}; const fin = E.tours[E.tours.length - 1] || {};
    if (E.tours.length > 1 && fin.dpm) Store.majJour({ dpm3: fin.dpm });
    ctx.suivant({ titre: m.titre, tours: E.tours.map(({ url, ...r }) => r), retour: E.retour, panier: E.panier, dpm1: premier.dpm || 0, dpmFin: fin.dpm || 0,
      mlr1: premier.mlr || 0, mlrFin: fin.mlr || 0, cibles: Array.from(new Set(E.tours.flatMap((t) => t.cibles || []))) });
  }

  preparation();
};

/* ---------- 測定：新しい話題で、準備1分、2分、言い直しなし ---------- */
Etapes.mesure = (cont, et, ctx) => {
  const s = et.fixe ? null : Donnees.D.sujets.find((x) => x.id === et.sujetId);
  const FIXE = 'Qu’est-ce qui vous a occupé ces dernières semaines, et que comptez-vous faire dans les semaines qui viennent ?';
  const question = et.fixe ? FIXE : s ? s.question : 'Quel est, selon vous, le changement le plus important de ces dix dernières années ?';
  const serie = (Store.profil.temoins || []).filter((t) => !!t.fixe === !!et.fixe);
  const tps = h('span', { class: 'note' });
  const chrono = decompte(60, { el: tps });
  const zone = h('div');
  const aller = h('button', { class: 'btn rouge gros', type: 'button' }, '2:00 話す');
  const avant = et.fixe ? serie[0] : serie[serie.length - 1];      // 定点は最初の回と、ふだんは前回と比べる
  const consigne = h('p', { class: 'ja' }, et.fixe ? '4週ごとに同じ問いで話し、最初の回と比べる。' : '練習していない話題で一度だけ話し、先週までの数字と比べる。');
  const pied = h('div', { class: 'rangee fin' }, aller);
  const feuille = h('div', { class: 'feuille pile entre' },
    enTete(et, ctx, h('span', { class: 'note' }, '準備　', tps)),
    h('p', { class: 'fr grand' }, question), consigne, zone, pied);
  aller.addEventListener('click', () => {
    chrono.stop(); pied.remove(); consigne.remove(); tps.parentNode.remove();
    prise(zone, { sec: 120, surFin: (res) => {
      const t = { date: jourISO(), dpm: res.dpm, mlr: res.mlr, mots: res.mots, duree: Math.round(res.duree), phonation: res.phonation, pauses: res.pauses, sujet: et.fixe ? '定点' : question, ...(et.fixe ? { fixe: true } : {}) };
      if (res.mots || res.phonation) Store.ajouterTemoin(t);
      Store.majJour({ '+mots': res.mots, '+sec': Math.round(res.duree), '+tours': 1 });
      if (s) Store.marquerFait(s.id);
      poser(zone, h('div', { class: 'pile' },
        mesuresVue(res, avant && avant.duree ? avant : null),
        avant ? h('p', { class: 'note' }, `${et.fixe ? '最初の回' : '前回'}（${dateCourte(avant.date)}）は、ひと息 ${avant.mlr || '—'} 語、1分あたり ${avant.dpm || '—'} 語。`)
          : h('p', { class: 'note' }, res.mots || res.phonation ? 'これが最初の記録になる。' : '声をとれなかったので、今回は記録しない。'),
        res.url ? h('audio', { controls: true, src: res.url }) : null,
        h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => ctx.suivant({ mesure: t }) }, '次へ'))));
    } });
  });
  poser(cont, feuille);
};

/* ---------- 本番：Claude と対話する ---------- */
Etapes.dialogue = (cont, et, ctx) => {
  const sc = SCENARIOS.find((s) => s.id === et.scenarioId) || SCENARIOS[SCENARIOS.length - 1];
  if (!IA.dispo()) {
    if (et.secours) return Etapes.parole(cont, { ...et.secours, type: 'parole', nom: et.nom, sujetId: et.sujetId, cibles: et.cibles }, ctx);
    if (IA.relais()) {
      const s = sc.avecSujet ? Donnees.D.sujets.find((x) => x.id === et.sujetId) : null;
      const avis = h('p', { class: 'note' }); const zone = h('div');
      poser(cont, h('div', { class: 'feuille pile' }, h('p', { class: 'titre' }, sc.titre), h('p', { class: 'ja' }, sc.sous),
        s ? h('p', { class: 'fr moyen' }, s.question) : null,
        h('p', { class: 'ja' }, '場面と相手の役を書いた依頼文をコピーし、Claude などに貼ると、そこで対話が始まる。'), avis, zone,
        h('div', { class: 'rangee fin' },
          h('button', { class: 'btn calme', type: 'button', onclick: () => ctx.suivant({}) }, '戻る'),
          h('a', { class: 'btn calme', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener' }, 'Claude を開く'),
          h('button', { class: 'btn rouge', type: 'button', onclick: async () => {
            vider(zone);
            const ok = await copier(IA.reglesDialogue({ ...sc, situation: sc.situation + (s ? ` Sujet : « ${s.titre} » — ${s.question}` : ''), cibles: [] }), zone);
            avis.textContent = ok ? '依頼文をコピーした。' : '下の依頼文をコピーする。';
            Store.marquerFait('sc-' + sc.id);
          } }, '対話の依頼文をコピーする'))));
      return;
    }
    poser(cont, h('div', { class: 'feuille pile' }, h('p', { class: 'titre' }, 'この画面では Claude と対話できない'), h('p', { class: 'note' }, IA.message || 'claude.ai で開くと使える。'),
      h('div', { class: 'rangee fin' }, h('button', { class: 'btn', type: 'button', onclick: () => ctx.suivant({}) }, '戻る'))));
    return;
  }
  const sujet = sc.avecSujet ? Donnees.D.sujets.find((s) => s.id === et.sujetId) : null;
  const cibles = (et.cibles || []).map(Donnees.expr).filter(Boolean);
  const scene = { ...sc, situation: sc.situation + (sujet ? ` Sujet : « ${sujet.titre} » — ${sujet.question}` : ''), cibles: cibles.map((e) => e.fr) };
  const tours = []; const panier = [];
  const MIN = 4, MAX = 8;
  let mots = 0, annule = null;

  const fil = h('div', { class: 'fil-dialogue' });
  const bas = h('div', { class: 'pile' });
  const compte = h('span', { class: 'note' });
  const feuille = h('div', { class: 'feuille pile entre' },
    enTete(et, ctx, compte),
    h('p', { class: 'titre' }, sc.titre),
    h('p', { class: 'ja' }, sc.sous),
    sujet ? h('p', { class: 'fr moyen' }, sujet.question) : null,
    ciblesVue(cibles),
    fil, bas);
  poser(cont, feuille);
  const nbMoi = () => tours.filter((t) => t.role === 'user').length;
  const majCompte = () => { compte.textContent = nbMoi() ? `${nbMoi()} 往復` : ''; };

  poser(bas, h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge gros', type: 'button', onclick: () => lui() }, '対話を始める')));

  async function lui() {
    const bulle = h('div', { class: 'bulle lui entre' }, '…');
    ajouter(fil, bulle);
    poser(bas, h('p', { class: 'note' }, '相手が話している。'));
    const ctrl = new AbortController(); annule = ctrl;
    const t = await IA.repliquer(tours, scene, { signal: ctrl.signal, onText: ({ text }) => { bulle.textContent = text; } });
    if (!feuille.isConnected) return;
    if (!t) {
      bulle.remove();
      poser(bas, h('p', { class: 'note' }, IA.message || '答えが返らなかった。'), h('div', { class: 'rangee fin' },
        nbMoi() >= 1 ? h('button', { class: 'btn calme', type: 'button', onclick: conclure }, 'ここで終える') : h('button', { class: 'btn calme', type: 'button', onclick: () => ctx.suivant({}) }, '次へ'),
        h('button', { class: 'btn', type: 'button', onclick: () => lui() }, 'もう一度試す')));
      return;
    }
    const propre = t.replace(/[*_#]/g, '').trim();
    bulle.textContent = propre;
    tours.push({ role: 'assistant', content: propre });
    ajouter(bulle, ' ', bEcouter(propre, { classe: 'btn texte mini' }));
    Son.dire(propre);
    if (nbMoi() >= MAX) return conclure();
    moi();
  }

  function moi() {
    const zone = h('div');
    const peutEcouter = !!Son.modeEcoute();
    const champ = h('textarea', { class: 'champ fr fin', rows: '2', placeholder: 'Écrivez votre réponse…', lang: 'fr' });
    const envoyer = (texte) => {
      const t = texte.trim(); if (!t) return;
      Son.taire();
      tours.push({ role: 'user', content: t });
      mots += compterMots(t);
      ajouter(fil, h('div', { class: 'bulle moi entre' }, t));
      majCompte(); lui();
    };
    const parler = h('button', { class: 'btn rouge gros', type: 'button' }, '話す');
    parler.addEventListener('click', () => {
      poser(bas, zone);
      prise(zone, { sec: 60, cibles, libelleFin: '言い終えた', surFin: (res) => {
        Store.majJour({ '+mots': res.mots, '+sec': Math.round(res.duree) });
        if (res.texte) return envoyer(res.texte);
        poser(bas, h('p', { class: 'note' }, '声を文字にできなかった。言ったことを打ちこむ。'), champ, h('div', { class: 'rangee fin' }, h('button', { class: 'btn', type: 'button', onclick: () => envoyer(champ.value) }, '送る')));
      } });
    });
    poser(bas,
      peutEcouter ? null : champ,
      h('div', { class: 'rangee fin' },
        nbMoi() >= MIN ? h('button', { class: 'btn calme', type: 'button', onclick: conclure }, 'ここで終える') : null,
        peutEcouter ? parler : h('button', { class: 'btn rouge', type: 'button', onclick: () => envoyer(champ.value) }, '送る')));
  }

  async function conclure() {
    Son.taire(); if (annule) annule.abort();
    Store.majJour({ '+tours': 1, sujet: sc.titre });
    poser(bas, h('p', { class: 'note' }, 'Claude がやりとりを読み返している。'));
    const r = await IA.bilanDialogue({ tours, sc: scene });
    if (!feuille.isConnected) return;
    const dits = tours.filter((t) => t.role === 'user').map((t) => t.content).join(' ');
    poser(bas,
      r ? retourVue(r, panier) : h('p', { class: 'note' }, IA.message || 'まとめは受けとれなかった。'),
      h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => {
        Store.marquerFait('sc-' + sc.id);
        ctx.suivant({ titre: sc.titre, dialogue: true, retour: r, panier, mots, cibles: cibles.filter((e) => contientExpr(dits, e.fr)).map((e) => e.id) });
      } }, '次へ')));
  }
};

/* ---------- ふり返り ---------- */
Etapes.bilan = (cont, et, ctx) => {
  const R = ctx.res || {};
  const p = R.parole || R.dialogue || {};
  const jour = Store.jour() || {};
  const panier = [...((R.parole || {}).panier || []), ...((R.dialogue || {}).panier || [])];
  const cibles = Parcours.apprisAujourdhui();
  const employees = new Set([...((R.parole || {}).cibles || []), ...((R.dialogue || {}).cibles || [])]);
  let aisance = 0;

  const choixAisance = h('div', { class: 'choix' }, ['言葉が出なかった', 'ときどき詰まった', 'ほぼ流れた', '楽に話せた'].map((lib, i) =>
    h('button', { type: 'button', 'aria-pressed': 'false', onclick: (ev) => { aisance = i + 1; $$('button', choixAisance).forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); } }, lib)));

  const lignesPanier = panierVue(panier);
  const prochain = Parcours.apercu((ctx.plan.jour || 0) + 1);
  const progres = p.mlr1 && p.mlrFin && p.tours && p.tours.length > 1
    ? h('p', { class: 'ja' }, `ひと息で話した長さは、1回目が ${p.mlr1} 語、最後が ${p.mlrFin} 語。`)
    : p.dpm1 && p.dpmFin && p.tours && p.tours.length > 1 ? h('p', { class: 'ja' }, `1回目は1分あたり ${p.dpm1} 語、最後は ${p.dpmFin} 語。`) : null;

  function terminer() {
    garderPanier(panier);
    const defi = p.retour && p.retour.defi ? p.retour.defi : Store.profil.defi;
    Store.majJour({ fin: true, ...(aisance ? { aisance } : {}) });
    Store.majProfil({ jourParcours: (Store.profil.jourParcours || 0) + 1, defi: defi || '' });
    Parcours.ecrireMemo({ enCours: null });
    ctx.terminer();
  }

  poser(cont, h('div', { class: 'feuille pile entre' },
    enTete(et, ctx),
    h('p', { class: 'titre' }, '今日の練習はここまで'),
    h('div', { class: 'mesures' },
      h('div', null, h('b', null, String(jour.mots || 0)), h('span', null, '話した語数')),
      h('div', null, h('b', null, String(Math.max(1, Math.round((jour.sec || 0) / 60))), h('small', null, '分')), h('span', null, '声を出した時間')),
      h('div', null, h('b', null, String(jour.cartes || 0)), h('span', null, '復習したカード'))),
    progres,
    cibles.length ? h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '今日の表現'), h('div', { class: 'rangee' },
      cibles.map(Donnees.expr).filter(Boolean).map((e) => h('span', { class: employees.has(e.id) ? 'puce ok fr-puce' : 'puce gris fr-puce' }, e.fr))),
      employees.size ? h('p', { class: 'note' }, '緑は、本番で使えた表現。') : null) : null,
    lignesPanier.length ? h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '復習に入れる直し'), h('div', null, lignesPanier)) : null,
    h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, '今日の話しやすさ'), choixAisance),
    prochain ? h('div', { class: 'reponse pile serre' }, h('span', { class: 'etiquette' }, '次回'), h('p', { class: 'ja' }, prochain)) : null,
    h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge gros', type: 'button', onclick: terminer }, '記録して終える'))));
};
