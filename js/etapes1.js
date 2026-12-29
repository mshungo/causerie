/* 練習の画面その1：口ならし、復習、新しい表現、耳と口。
   どの画面も (cont, et, ctx) を受けとり、終わったら ctx.suivant(結果) を呼ぶ。 */
'use strict';

const Etapes = {};

/* ---------- 共通の部品 ---------- */
function bEcouter(texte, { vitesse, libelle = '聞く', classe = 'btn calme mini' } = {}) {
  const b = h('button', { class: classe, type: 'button' }, libelle);
  let joue = false;
  b.addEventListener('click', async () => {
    if (joue) { Son.taire(); return; }
    if (!Son.modeVoix()) { b.textContent = '読み上げが使えない'; b.disabled = true; return; }
    joue = true; b.textContent = '止める';
    await Son.dire(typeof texte === 'function' ? texte() : texte, { vitesse: typeof vitesse === 'function' ? vitesse() : vitesse });
    joue = false; b.textContent = libelle;
  });
  return b;
}
function enTete(et, ctx, extra) {
  return h('div', { class: 'pile serre' },
    h('div', { class: 'rangee entre' }, h('span', { class: 'etiquette' }, et.nom || ''), extra || null),
    ctx && ctx.fil ? ctx.fil() : null);
}
/** 秒読み。el の文字と jauge の幅を動かし、終わったら surFin を呼ぶ。stop() で止まる。 */
function decompte(sec, { el, jauge, surFin, surTic }) {
  const t0 = performance.now(); let fini = false;
  const tic = () => {
    if (fini) return;
    const passe = (performance.now() - t0) / 1000; const reste = Math.max(0, sec - passe);
    if (el) { el.textContent = fmtDuree(Math.ceil(reste)); el.classList.toggle('fin', reste <= 10); }
    if (jauge) jauge.style.width = `${Math.min(100, passe / sec * 100)}%`;
    if (surTic) surTic(passe);
    if (reste <= 0) { fini = true; if (surFin) surFin(); return; }
    setTimeout(tic, 200);
  };
  tic();
  return { stop() { fini = true; }, ecoule: () => (performance.now() - t0) / 1000 };
}
const exprLigne = (e) => h('div', { class: 'pile serre' },
  h('p', { class: 'fr moyen' }, e.fr),
  h('p', { class: 'ja' }, e.ja),
  e.ex ? h('p', { class: 'fr fin' }, e.ex) : null,
  e.exj ? h('p', { class: 'note' }, e.exj) : null,
  e.note ? h('p', { class: 'note' }, e.note) : null);

/* ---------- 口ならし ---------- */
Etapes.reflexes = (cont, et, ctx) => {
  const file = et.items.map((x) => ({ ...x, essai: 0 }));
  let ok = 0, total = file.length, i = 0, chrono = null;
  const DELAI = 4;

  function carte() {
    if (chrono) chrono.stop();
    const it = file[i];
    if (!it) return ctx.suivant({ ok, total });
    const barre = h('i');
    const zone = h('div', { class: 'pile' });
    const voir = h('button', { class: 'btn rouge', type: 'button', onclick: reveler }, '答えを見る');
    poser(cont, h('div', { class: 'feuille pile entre' },
      enTete(et, ctx, h('span', { class: 'note' }, `${Math.min(i + 1, total)} / ${total}`)),
      it.sit ? h('p', { class: 'note' }, it.sit) : null,
      h('p', { class: 'ja grand' }, it.ja),
      h('div', { class: 'jauge rouge' }, barre),
      zone,
      h('div', { class: 'rangee fin' }, voir)));
    chrono = decompte(DELAI, { jauge: barre });
    function reveler() {
      chrono.stop(); voir.remove();
      ajouter(zone, h('div', { class: 'reponse pile serre entre' },
        h('p', { class: 'fr grand' }, it.fr),
        it.plus ? h('p', { class: 'fr fin' }, it.plus) : null,
        h('div', { class: 'rangee' }, bEcouter(it.fr), it.plus ? bEcouter(it.plus, { libelle: '長い言い方を聞く' }) : null)),
      h('div', { class: 'rangee fin' },
        h('button', { class: 'btn calme', type: 'button', onclick: () => noter(false) }, '言えなかった'),
        h('button', { class: 'btn', type: 'button', onclick: () => noter(true) }, '言えた')));
      Son.dire(it.fr);
    }
    function noter(bien) {
      Son.taire();
      if (bien) { if (!it.essai) ok++; } else if (!it.essai) { file.push({ ...it, essai: 1 }); }
      Store.marquerFait('r' + idCourt(it.ja));
      i++; carte();
    }
  }
  carte();
};

/* ---------- 復習 ---------- */
Etapes.revision = (cont, et, ctx) => {
  const ids = Parcours.aRevoir(et.max);
  const file = ids.map((id) => ({ id, premier: true }));
  let fait = 0; const total = file.length; let reussis = 0;

  if (!total) {
    if (ctx.plan.format !== 'libre') return ctx.suivant({ cartes: 0 });   // 通しの練習では、何も出さずに次へ進む
    poser(cont, h('div', { class: 'feuille pile entre' },
      enTete(et, ctx),
      h('p', { class: 'titre' }, '今日、復習するカードはない'),
      h('p', { class: 'note' }, Object.keys(Store.etat.cartes).length ? '次のカードは、期日が来た日に出る。' : '新しい表現を覚えると、次の日からここに出る。'),
      h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => ctx.suivant({ cartes: 0 }) }, '次へ'))));
    return;
  }

  function carte() {
    const cur = file.shift();
    if (!cur) return ctx.suivant({ cartes: total, reussis });
    const e = Donnees.expr(cur.id);
    if (!e) return carte();
    const zone = h('div', { class: 'pile' });
    const voir = h('button', { class: 'btn rouge', type: 'button', onclick: reveler }, '答えを見る');
    const indice = e.s === 'x' && !e.ja
      ? h('div', { class: 'pile serre' }, h('p', { class: 'note' }, '前にこう言った。言い直す。'), h('p', { class: 'fr moyen', style: { textDecoration: 'line-through', textDecorationColor: 'var(--marge)' } }, e.dit))
      : h('div', { class: 'pile serre' },
        e.sit ? h('p', { class: 'note' }, e.sit) : null,
        h('p', { class: 'ja grand' }, e.ja),
        e.exj ? h('p', { class: 'note' }, `たとえば：${e.exj}`) : null);
    poser(cont, h('div', { class: 'feuille pile entre' },
      enTete(et, ctx, h('span', { class: 'note' }, `残り ${file.length + 1} 枚`)),
      h('span', { class: 'puce' }, FONCTIONS[e.fn] || ''),
      indice, zone, h('div', { class: 'rangee fin' }, voir)));

    function reveler() {
      voir.remove();
      const notes = h('div', { class: 'notes4' },
        h('button', { class: 'btn calme', type: 'button', onclick: () => noter(1) }, 'もう一度'),
        h('button', { class: 'btn calme', type: 'button', onclick: () => noter(2) }, 'やっと'),
        h('button', { class: 'btn', type: 'button', onclick: () => noter(3) }, '言えた'),
        h('button', { class: 'btn', type: 'button', onclick: () => noter(4) }, 'すぐ言えた'));
      ajouter(zone, h('div', { class: 'reponse pile serre entre' },
        h('p', { class: 'fr grand' }, e.fr),
        e.s === 'x' && e.ja && e.dit ? h('p', { class: 'note' }, '前の言い方：', h('span', { class: 'fr fin', style: { textDecoration: 'line-through', textDecorationColor: 'var(--marge)' } }, e.dit)) : null,
        e.ex ? h('p', { class: 'fr fin' }, e.ex) : null,
        e.note ? h('p', { class: 'note' }, e.note) : null,
        h('div', { class: 'rangee' }, bEcouter(e.fr), e.ex ? bEcouter(e.ex, { libelle: '例文を聞く' }) : null)), notes);
      Son.dire(e.fr);
    }
    function noter(n) {
      Son.taire();
      if (cur.premier) { Store.noter(cur.id, n); Store.majJour({ '+cartes': 1 }); fait++; if (n >= 3) reussis++; }
      if (n === 1) file.push({ id: cur.id, premier: false });      // その場でもう一度出す（記録には最初の答えだけを使う）
      carte();
    }
  }
  carte();
};

/* ---------- 新しい表現 ---------- */
Etapes.nouveautes = (cont, et, ctx) => {
  const exprs = et.ids.map(Donnees.expr).filter(Boolean).filter((e) => !Store.carte(e.id));
  if (!exprs.length) return ctx.suivant({ nouveaux: 0 });
  const reserve = (et.reserve || []).map(Donnees.expr).filter(Boolean).filter((e) => !Store.carte(e.id));
  let i = 0;
  /* もう使える表現は、2週間後に一度だけ確かめることにして、控えの表現と入れかえる */
  function connue() {
    Son.taire();
    Store.noter(exprs[i].id, 4);
    const r = reserve.shift();
    if (r) { exprs[i] = r; return presenter(); }
    exprs.splice(i, 1);
    if (i < exprs.length) return presenter();
    if (exprs.length) return rappel(0, melanger(exprs));
    ctx.suivant({ nouveaux: 0 });
  }

  function presenter() {
    const e = exprs[i];
    poser(cont, h('div', { class: 'feuille pile entre' },
      enTete(et, ctx, h('span', { class: 'note' }, `${i + 1} / ${exprs.length}`)),
      h('span', { class: 'puce' }, FONCTIONS[e.fn] || ''),
      h('p', { class: 'fr grand' }, e.fr),
      h('p', { class: 'ja' }, e.ja),
      e.ex ? h('div', { class: 'reponse pile serre' }, h('p', { class: 'fr' }, e.ex), e.exj ? h('p', { class: 'note' }, e.exj) : null) : null,
      e.note ? h('p', { class: 'note' }, e.note) : null,
      h('div', { class: 'rangee' }, bEcouter(e.fr), e.ex ? bEcouter(e.ex, { libelle: '例文を聞く' }) : null),
      h('p', { class: 'ja' }, '3回声に出してから、自分のことで一文つくって言う。'),
      h('div', { class: 'rangee fin' },
        h('button', { class: 'btn texte', type: 'button', onclick: connue }, 'もう使える'),
        h('button', { class: 'btn rouge', type: 'button', onclick: () => { Son.taire(); i++; if (i < exprs.length) presenter(); else rappel(0, melanger(exprs)); } }, i + 1 < exprs.length ? '次の表現' : '思い出してみる'))));
    Son.dire(e.fr);
  }

  function rappel(k, ordre) {
    const e = ordre[k];
    if (!e) return ctx.suivant({ nouveaux: exprs.length });
    const zone = h('div', { class: 'pile' });
    const voir = h('button', { class: 'btn rouge', type: 'button', onclick: reveler }, '答えを見る');
    poser(cont, h('div', { class: 'feuille pile entre' },
      enTete(et, ctx, h('span', { class: 'note' }, `思い出す ${k + 1} / ${ordre.length}`)),
      h('p', { class: 'ja grand' }, e.ja),
      e.exj ? h('p', { class: 'note' }, `たとえば：${e.exj}`) : null,
      zone, h('div', { class: 'rangee fin' }, voir)));
    function reveler() {
      voir.remove();
      ajouter(zone, h('div', { class: 'reponse pile serre entre' }, h('p', { class: 'fr grand' }, e.fr), e.ex ? h('p', { class: 'fr fin' }, e.ex) : null),
        h('div', { class: 'rangee fin' },
          h('button', { class: 'btn calme', type: 'button', onclick: () => noter(1) }, '言えなかった'),
          h('button', { class: 'btn', type: 'button', onclick: () => noter(2) }, '言えた')));
      Son.dire(e.fr);
    }
    /* 覚えたばかりなので、言えても次は明日に出す */
    function noter(n) { Son.taire(); Store.noter(e.id, n); rappel(k + 1, ordre); }
  }
  presenter();
};

/* ---------- 耳と口 ---------- */
Etapes.oreille = (cont, et, ctx) => {
  if (et.genre === 'modele') {
    /* 本番で受けとった「自分の話を直した文」があればそれを手本にし、なければ教材の文章を使う */
    const r = ((ctx.res || {}).parole || {}).retour;
    const modele = r && typeof r.modele === 'string' && r.modele.length > 60 ? r.modele.trim() : '';
    if (modele) return oreilleTexte(cont, et, ctx, { id: null, titre: 'Votre propos, corrigé', titre_ja: '自分の話を直した文', fr: modele, ja: '' });
    return oreilleTexte(cont, et, ctx);
  }
  if (et.genre === 'texte') return oreilleTexte(cont, et, ctx);
  if (et.genre === 'phon') return oreillePhon(cont, et, ctx);
  return oreilleHassou(cont, et, ctx);
};

function choixVitesse(etat) {
  const mk = (v, lib) => h('button', { type: 'button', 'aria-pressed': String(etat.v === v), onclick: (ev) => { etat.v = v; $$('button', ev.currentTarget.parentNode).forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); } }, lib);
  return h('div', { class: 'choix' }, mk(0.8, 'ゆっくり'), mk(1, 'ふつう'), mk(1.15, '速め'));
}

/** 文章に重ねて言う：聞く → 重ねて二回 → ひとりで読んで録る */
function oreilleTexte(cont, et, ctx, donne) {
  const t = donne || Donnees.D.textes.find((x) => x.id === et.texteId);
  if (!t) return ctx.suivant({});
  const marquer = () => { if (t.id) Store.marquerFait(t.id); };
  const etat = { v: 1, pas: 0, cache: false };
  const corps = h('p', { class: 'fr' }, t.fr);
  const trad = t.ja ? h('details', { class: 'plie' }, h('summary', null, '訳を見る'), h('p', { class: 'note' }, t.ja)) : null;
  const zone = h('div', { class: 'pile' });
  const lib = ['まず聞く', '声を重ねる（1回目）', '声を重ねる（2回目）', 'ひとりで読む'];
  const consigne = h('p', { class: 'ja' });
  const sansVoix = !Son.modeVoix();
  if (sansVoix) etat.pas = 3;            // 読み上げが使えない画面では、音読と録音だけにする
  const action = h('button', { class: 'btn rouge', type: 'button' });
  const passer = h('button', { class: 'btn texte', type: 'button', onclick: () => { Son.taire(); finir(); } }, 'ここで終える');
  let prise = null;

  function maj() {
    consigne.textContent = sansVoix && etat.pas === 3 ? 'この画面では読み上げが使えない。声に出して読み、録って聞き返す。'
      : ['文字を見ずに、音だけを聞く。', '文字を見ながら、声を重ねる。', '文字を隠して、音だけを頼りに重ねる。', '手本なしで読む。録って、聞き比べる。'][etat.pas] || '';
    action.textContent = lib[etat.pas] || '次へ';
    corps.style.visibility = etat.pas === 0 || etat.pas === 2 ? 'hidden' : 'visible';
  }
  action.addEventListener('click', async () => {
    if (etat.pas <= 2) {
      action.disabled = true;
      await Son.dire(t.fr, { vitesse: etat.v });
      action.disabled = false; etat.pas++; maj();
    } else if (etat.pas === 3) {
      if (!prise) {
        prise = Son.capter({});
        action.textContent = '読み終えた';
      } else {
        action.disabled = true;
        const res = await prise.arreter(); prise = null;
        Store.majJour({ '+sec': Math.round(res.duree) });
        etat.pas = 4; action.disabled = false; action.textContent = '次へ';
        const mots = normFR(t.fr).split(' '); const dits = new Set(normFR(res.texte).split(' '));
        const taux = res.texte ? Math.round(mots.filter((m) => dits.has(m)).length / mots.length * 100) : null;
        ajouter(zone, h('div', { class: 'pile serre entre' },
          res.url ? h('audio', { controls: true, src: res.url }) : null,
          sansVoix ? null : h('div', { class: 'rangee' }, bEcouter(t.fr, { libelle: '手本をもう一度聞く', vitesse: () => etat.v })),
          taux != null ? h('p', { class: 'note' }, `聞きとられた語は ${taux}%（機械の聞き取りなので目安）。`) : null,
          h('p', { class: 'ja' }, '手本と聞き比べて、直す所を一つ決める。')));
        marquer();
      }
    } else finir();
  });
  function finir() { if (prise) prise.arreter(); marquer(); ctx.suivant({ texte: t.id }); }

  poser(cont, h('div', { class: 'feuille pile entre' },
    enTete(et, ctx),
    h('p', { class: 'titre' }, t.titre, t.titre_ja ? h('span', { class: 'note' }, `　${t.titre_ja}`) : null),
    corps, trad,
    h('hr', { class: 'sep' }),
    consigne, sansVoix ? null : choixVitesse(etat), zone,
    h('div', { class: 'rangee fin' }, passer, action)));
  maj();
}

/** 発音：仕組みを読む → 対の聞き分け → 文で言う */
function oreillePhon(cont, et, ctx) {
  const p = Donnees.D.phon.points.find((x) => x.id === et.phonId);
  if (!p) return ctx.suivant({});
  const rnd = aleaDe(p.id + jourISO());
  const paires = p.paires.slice(0, 8);
  const quiz = { n: 0, ok: 0, cible: null, total: Math.min(6, paires.length * 2) };
  const zoneQuiz = h('div', { class: 'pile serre' });

  function tirer() {
    if (quiz.n >= quiz.total) {
      poser(zoneQuiz, h('p', { class: 'ja' }, `聞き分け：${quiz.total} 問中 ${quiz.ok} 問`));
      return;
    }
    const pr = paires[Math.floor(rnd() * paires.length)];
    const k = rnd() < 0.5 ? 0 : 1;
    quiz.cible = { pr, k };
    const b0 = h('button', { type: 'button' }, pr[0]); const b1 = h('button', { type: 'button' }, pr[1]);
    const rejouer = h('button', { class: 'btn calme mini', type: 'button', onclick: () => Son.dire(pr[k]) }, 'もう一度聞く');
    const rep = (j, b) => () => {
      if (b0.disabled) return;
      b0.disabled = b1.disabled = true;
      (k === 0 ? b0 : b1).classList.add('juste');
      if (j !== k) b.classList.add('faux'); else quiz.ok++;
      quiz.n++; setTimeout(tirer, 900);
    };
    b0.addEventListener('click', rep(0, b0)); b1.addEventListener('click', rep(1, b1));
    poser(zoneQuiz, h('p', { class: 'note' }, `どちらが聞こえたか（${quiz.n + 1} / ${quiz.total}）`), h('div', { class: 'paires' }, h('div', null, b0, b1)), h('div', null, rejouer));
    Son.dire(pr[k]);
  }

  const phrases = h('div', { class: 'pile serre' }, p.phrases.slice(0, 5).map((ph) => {
    const lecteur = h('div');
    let prise = null;
    const rec = h('button', { class: 'btn calme mini', type: 'button' }, '録る');
    rec.addEventListener('click', async () => {
      if (!prise) { prise = Son.capter({}); rec.textContent = '止める'; }
      else {
        const r = await prise.arreter(); prise = null; rec.textContent = '録る';
        poser(lecteur, r.url ? h('audio', { controls: true, src: r.url }) : null, r.texte ? h('p', { class: 'note' }, `機械にはこう聞こえた：${r.texte}`) : null);
      }
    });
    return h('div', { class: 'pile serre' }, h('p', { class: 'fr' }, ph), h('div', { class: 'rangee' }, bEcouter(ph), Son.peutEnregistrer() || Son.modeEcoute() ? rec : null), lecteur);
  }));

  poser(cont, h('div', { class: 'feuille pile entre' },
    enTete(et, ctx),
    h('p', { class: 'titre' }, p.titre),
    p.cible ? h('span', { class: 'puce fr-puce' }, p.cible) : null,
    h('p', { class: 'ja' }, p.comment),
    p.piege ? h('p', { class: 'note' }, `日本語話者のくせ：${p.piege}`) : null,
    p.astuce ? h('p', { class: 'note' }, p.astuce) : null,
    p.correction ? h('details', { class: 'plie' }, h('summary', null, '教師用の本にある直し方'), h('p', { class: 'note' }, p.correction)) : null,
    h('hr', { class: 'sep' }),
    h('p', { class: 'sous-titre' }, '対になる語'),
    h('div', { class: 'paires' }, paires.map((pr) => h('div', null, pr.map((m) => h('button', { type: 'button', onclick: () => Son.dire(m) }, m))))),
    Son.modeVoix() ? h('div', { class: 'pile serre' }, h('div', null, h('button', { class: 'btn calme', type: 'button', onclick: (ev) => { ev.currentTarget.remove(); tirer(); } }, '聞き分けを試す')), zoneQuiz) : null,
    h('hr', { class: 'sep' }),
    h('p', { class: 'sous-titre' }, '文で言う'),
    phrases,
    p.virelangue ? h('p', { class: 'fr fin' }, p.virelangue) : null,
    h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => { Son.taire(); Store.marquerFait(p.id); ctx.suivant({ phon: p.id }); } }, '次へ'))));
}

/** 言い方の型：日本語の組み立てから離れる */
function oreilleHassou(cont, et, ctx) {
  const x = Donnees.D.hassou.find((y) => y.id === et.hassouId);
  if (!x) return ctx.suivant({});
  const exos = h('div', { class: 'pile' }, x.exercices.map((ex) => {
    const rep = h('div', { class: 'pile serre' });
    const voir = h('button', { class: 'btn calme mini', type: 'button' }, '答えを見る');
    voir.addEventListener('click', () => {
      voir.remove();
      ajouter(rep, h('div', { class: 'reponse pile serre entre' },
        h('p', { class: 'fr moyen' }, ex.fr),
        ex.calque_fr ? h('p', { class: 'note' }, 'こう言いがち：', h('span', { class: 'fr fin', style: { textDecoration: 'line-through', textDecorationColor: 'var(--marge)' } }, ex.calque_fr)) : null,
        h('div', null, bEcouter(ex.fr))));
      Son.dire(ex.fr);
    });
    return h('div', { class: 'pile serre' }, h('p', { class: 'ja', style: { fontWeight: '700' } }, ex.ja), h('div', null, voir), rep);
  }));
  poser(cont, h('div', { class: 'feuille pile entre' },
    enTete(et, ctx),
    h('p', { class: 'titre' }, x.titre),
    h('p', { class: 'ja' }, x.principe),
    x.piege ? h('p', { class: 'note' }, `日本語話者のくせ：${x.piege}`) : null,
    h('div', { class: 'pile serre' }, x.modeles.map((m) => h('div', { class: 'rangee' }, h('div', { style: { flex: '1', minWidth: '220px' } }, h('p', { class: 'fr' }, m.fr), h('p', { class: 'note' }, m.ja)), bEcouter(m.fr)))),
    h('hr', { class: 'sep' }),
    h('p', { class: 'sous-titre' }, 'フランス語で言ってから、答えを見る'),
    exos,
    h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => { Son.taire(); Store.marquerFait(x.id); ctx.suivant({ hassou: x.id }); } }, '次へ'))));
}
