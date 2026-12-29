/* 記録の置き場所。
   手もとの控え（localStorage）にいつも書き、Claude の保存領域（db）が使えるときはそこへも写す。
   db には data/users/<本人のid>/ の下に、profil・cartes・journal・perso の四つの文書を置く。 */
'use strict';

const Store = (() => {
  const CLE = 'causerie.v1';
  const PARTS = ['profil', 'cartes', 'journal', 'perso'];

  function defauts() {
    return {
      v: 1,
      profil: {
        cree: null,          // 始めた日
        accueil: false,      // 最初の設定を済ませたか
        quand: '',           // いつ・何のあとに
        sinon: '',           // その時にできなかった日の代案
        but: '',             // この3か月の目標
        ou: '',              // どこで
        format: 'normal',    // court / normal / long
        niveau: 'B2',        // B2 から始めるか C1 から始めるか
        nouveaux: 3,         // 一日に入れる新しい表現の数
        voix: 'auto',        // auto / claude / nav
        vitesse: 1,
        enregistrer: true,   // 自分の声を録るか
        retourJa: false,     // 添削の説明を日本語にするか
        corrigerEnDirect: true, // 対話の途中で、相手が言い直しを求めるか
        objectif: 5,         // 週に何日やるか
        palier: 1,           // 本番の段（1 読む、2 はめる、3 自分で言う、4 三回話す）
        palierOk: 0,         // いまの段で「言えた」回数
        jourParcours: 0,     // 進んだ日数（通しの練習を終えるごとに一つ進む）
        faits: {},           // お題・文章・発音の項目を使った日 {id: jourNum}
        cando: {},           // できること一覧の自己評価
        temoins: [],         // 月ごとの記録用スピーチ [{date, dpm, mots, duree, texte}]
        defi: '',            // 次の回への課題
      },
      cartes: {},            // id -> [次の日, S, D, 回数, 忘れた回数, 最後に見た日]
      journal: {},           // 'YYYY-MM-DD' -> その日の記録
      perso: {},             // 自分の誤りから作ったカード id -> {fr, ja, note, cree, m, x}
      maj: { profil: 0, cartes: 0, journal: 0, perso: 0 },
    };
  }

  let S = defauts();
  const ecouteurs = new Set();
  let db = null, uid = null;
  const sync = { etat: 'local', lu: {}, message: '' };   // local / lecture / ok / attente / erreur
  const sale = new Set();
  const enCours = {};
  let minuterie = null;

  /* ---------- 手もとの控え ---------- */
  function lire() {
    try {
      const brut = localStorage.getItem(CLE);
      if (!brut) return;
      const o = JSON.parse(brut);
      const d = defauts();
      S = { ...d, ...o, profil: { ...d.profil, ...(o.profil || {}) }, maj: { ...d.maj, ...(o.maj || {}) } };
    } catch (e) { /* 読めなければ初期の状態で続ける */ }
  }
  function garder() {
    try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* 容量や設定で書けないことがある */ }
  }
  function toucher(part) {
    S.maj[part] = Date.now();
    garder();
    sale.add(part);
    clearTimeout(minuterie);
    minuterie = setTimeout(vidanger, 1200);
    prevenir();
  }
  function prevenir() { ecouteurs.forEach((f) => { try { f(S); } catch (e) { console.error(e); } }); }

  /* ---------- db との突き合わせ ---------- */
  const refDoc = (part) => db.doc(`data/users/${uid}/${part}`);

  function fusionner(part, dist, majDist) {
    let change = false;         // 手もとが変わったか
    let aPousser = false;       // db へ書き戻す必要があるか
    if (part === 'profil') {
      if (majDist > S.maj.profil) { S.profil = { ...defauts().profil, ...dist }; S.maj.profil = majDist; change = true; }
      else if (majDist < S.maj.profil) aPousser = true;
    } else if (part === 'cartes') {
      for (const [id, c] of Object.entries(dist || {})) {
        const l = S.cartes[id];
        if (!l || c[5] > l[5] || (c[5] === l[5] && c[3] > l[3])) { S.cartes[id] = c; change = true; }
      }
      for (const [id, l] of Object.entries(S.cartes)) {
        const c = (dist || {})[id];
        if (!c || l[5] > c[5] || (l[5] === c[5] && l[3] > c[3])) { aPousser = true; break; }
      }
    } else if (part === 'journal') {
      for (const [jour, r] of Object.entries(dist || {})) {
        const l = S.journal[jour];
        if (!l) { S.journal[jour] = r; change = true; continue; }
        const f = fusionJour(l, r);
        if (JSON.stringify(f) !== JSON.stringify(l)) { S.journal[jour] = f; change = true; }
        if (JSON.stringify(f) !== JSON.stringify(r)) aPousser = true;
      }
      for (const jour of Object.keys(S.journal)) if (!(dist || {})[jour]) { aPousser = true; break; }
    } else if (part === 'perso') {
      for (const [id, p] of Object.entries(dist || {})) {
        const l = S.perso[id];
        if (!l || (p.m || 0) > (l.m || 0)) { S.perso[id] = p; change = true; }
      }
      for (const [id, l] of Object.entries(S.perso)) {
        const p = (dist || {})[id];
        if (!p || (l.m || 0) > (p.m || 0)) { aPousser = true; break; }
      }
    }
    if (change) { S.maj[part] = Math.max(S.maj[part], majDist || 0); garder(); }
    return { change, aPousser };
  }
  function fusionJour(a, b) {
    const o = { ...b, ...a };
    for (const k of ['sec', 'mots', 'cartes', 'tours']) o[k] = Math.max(a[k] || 0, b[k] || 0);
    o.fait = Array.from(new Set([...(a.fait || []), ...(b.fait || [])]));
    o.fin = !!(a.fin || b.fin);
    o.mini = !!(a.mini || b.mini);
    if ((b.sec || 0) > (a.sec || 0)) { for (const k of ['dpm', 'dpm1', 'dpm3', 'sujet', 'aisance']) if (b[k] != null) o[k] = b[k]; }
    return o;
  }

  async function lirePart(part) {
    try {
      const snap = await avecDelai(refDoc(part).get(), 15000, 'delai');
      if (snap === 'delai') return false;
      if (snap.exists) {
        const corps = snap.data() || {};
        const { change, aPousser } = fusionner(part, corps.d, corps.maj || 0);
        sync.lu[part] = true;
        if (aPousser) sale.add(part);
        if (change) prevenir();
        return true;
      }
      if (snap.metadata && snap.metadata.fromCache) return false;   // まだ確かな答えではない
      sync.lu[part] = true;
      if (S.maj[part]) sale.add(part);
      return true;
    } catch (e) { return false; }
  }

  async function tirer() {
    if (!db) return;
    sync.etat = 'lecture'; prevenir();
    const res = await Promise.all(PARTS.map(lirePart));
    sync.etat = res.every(Boolean) ? 'ok' : 'attente';
    prevenir();
    vidanger();
    if (sync.etat === 'attente') setTimeout(tirer, 60000);
  }

  async function ecrire(part) {
    if (!db || !sync.lu[part]) return;           // 一度も読めていない文書には書かない
    if (enCours[part]) return;
    enCours[part] = true;
    try {
      while (sale.has(part)) {
        sale.delete(part);
        await refDoc(part).set({ d: JSON.parse(JSON.stringify(S[part])), maj: S.maj[part] });
      }
      sync.message = '';
    } catch (e) {
      sale.add(part);
      sync.message = e && e.code === 'quota_exceeded' ? '保存領域がいっぱいで書きこめなかった。' : '';
      if (e && (e.code === 'revoked' || e.code === 'not_granted')) { db = null; sync.etat = 'local'; }
    } finally { enCours[part] = false; prevenir(); }
  }
  function vidanger() { if (db) Array.from(sale).forEach(ecrire); }

  async function brancher() {
    if (!window.claude || !window.claude.use) return;
    try {
      const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!d || !u) return;
      const id = await u.id();
      if (!id) return;
      db = d; uid = id;
      await tirer();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - derniereLecture > 5 * 60e3) { derniereLecture = Date.now(); tirer(); }
      });
    } catch (e) { /* db が使えなければ手もとの控えだけで動く */ }
  }
  let derniereLecture = Date.now();

  /* ---------- 外から使う口 ---------- */
  lire();

  const api = {
    get etat() { return S; },
    get profil() { return S.profil; },
    get sync() { return { ...sync, branche: !!db }; },
    brancher,
    surChangement(f) { ecouteurs.add(f); return () => ecouteurs.delete(f); },

    majProfil(patch) { Object.assign(S.profil, patch); toucher('profil'); },
    marquerFait(id) { S.profil.faits[id] = numJour(); toucher('profil'); },

    carte(id) { return S.cartes[id] || null; },
    noter(id, note) { S.cartes[id] = SRS.noter(S.cartes[id], note, numJour()); toucher('cartes'); return S.cartes[id]; },
    oublierCarte(id) { delete S.cartes[id]; toucher('cartes'); },

    jour(iso = jourISO()) { return S.journal[iso] || null; },
    majJour(patch, iso = jourISO()) {
      const j = S.journal[iso] || { fait: [], sec: 0, mots: 0, cartes: 0, tours: 0 };
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'fait') j.fait = Array.from(new Set([...(j.fait || []), ...[].concat(v)]));
        else if (k.startsWith('+')) j[k.slice(1)] = (j[k.slice(1)] || 0) + v;
        else j[k] = v;
      }
      S.journal[iso] = j; toucher('journal');
      return j;
    },

    ajouterPerso({ fr, ja, note, dit }) {
      const id = 'x' + idCourt(fr);
      S.perso[id] = { fr, ja: ja || '', note: note || '', dit: dit || '', cree: jourISO(), m: Date.now() };
      toucher('perso');
      return id;
    },
    retirerPerso(id) { if (S.perso[id]) { S.perso[id] = { ...S.perso[id], x: true, m: Date.now() }; toucher('perso'); } delete S.cartes[id]; toucher('cartes'); },

    ajouterTemoin(t) { S.profil.temoins = [...(S.profil.temoins || []), t].slice(-36); toucher('profil'); },

    exporter() { return JSON.stringify(S); },
    importer(texte) {
      const o = JSON.parse(texte);
      if (!o || o.v !== 1 || !o.profil) throw new Error('format');
      const d = defauts();
      S = { ...d, ...o, profil: { ...d.profil, ...o.profil }, maj: { profil: Date.now(), cartes: Date.now(), journal: Date.now(), perso: Date.now() } };
      garder(); PARTS.forEach((p) => sale.add(p)); vidanger(); prevenir();
    },
  };
  return api;
})();
