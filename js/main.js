/* 全体をつなぐ：画面の切りかえと、練習の進行。 */
'use strict';

const Seance = (() => {
  let actif = null;

  /** plan の etapes を順に出す。libre は自由練習（一つだけやって戻る）。 */
  function lancer(plan, { depuis = 0, libre = false } = {}) {
    Son.taire();
    const cont = $('#vue');
    const mini = plan.format === 'mini';
    const ctx = { plan, res: {}, idx: Math.min(depuis, plan.etapes.length - 1) };
    actif = ctx;
    document.body.classList.add('en-seance');
    $('#quitter').hidden = false;

    ctx.fil = () => (plan.etapes.length > 1
      ? h('div', { class: 'fil', role: 'img', 'aria-label': `${ctx.idx + 1} / ${plan.etapes.length}` }, plan.etapes.map((e, i) => h('span', { class: i < ctx.idx ? 'fait' : i === ctx.idx ? 'ici' : '' })))
      : null);
    ctx.terminer = () => fermer(libre ? 'libre' : 'aujourdhui');
    ctx.suivant = (res) => {
      if (actif !== ctx) return;
      const et = plan.etapes[ctx.idx];
      if (!(et.type === 'mesure' && ctx.res.mesure)) ctx.res[et.type] = res || {};
      if (!libre && !mini) Store.majJour({ fait: et.type });
      ctx.idx++;
      if (libre) return finLibre(res || {});
      if (mini) { Store.majJour({ mini: true }); return fermer('aujourdhui'); }
      if (ctx.idx >= plan.etapes.length) return fermer('aujourdhui');
      Parcours.ecrireMemo({ enCours: { iso: plan.iso, j: plan.jour, format: plan.format, idx: ctx.idx, bas: !!plan.bas } });
      montrer();
    };

    /* 自由練習のあと：直しがあれば、復習に入れるものを選んでから戻る */
    function finLibre(res) {
      const panier = res.panier || [];
      if (!panier.length) return fermer('libre');
      poser(cont, h('div', { class: 'feuille pile entre' },
        h('p', { class: 'titre' }, '復習に入れる直しを選ぶ'),
        h('div', null, panierVue(panier)),
        h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge', type: 'button', onclick: () => {
          garderPanier(panier);
          if (res.retour && res.retour.defi) Store.majProfil({ defi: res.retour.defi });
          fermer('libre');
        } }, '記録して終える'))));
      window.scrollTo(0, 0);
    }

    function montrer() {
      const et = plan.etapes[ctx.idx];
      const f = Etapes[et.type];
      if (!f) return ctx.suivant({});
      if (!libre && (et.type === 'parole' || et.type === 'dialogue')) et.cibles = Parcours.apprisAujourdhui();
      f(cont, et, ctx);
      window.scrollTo(0, 0);
    }
    montrer();
  }

  function fermer(vers) {
    Son.taire();
    actif = null;
    document.body.classList.remove('en-seance');
    $('#quitter').hidden = true;
    App.aller(vers || 'aujourdhui', true);
  }

  return { lancer, fermer, get actif() { return !!actif; } };
})();

const App = (() => {
  const ROUTES = ['aujourdhui', 'libre', 'expressions', 'suivi', 'reglages'];
  const nomDe = () => { const n = (location.hash || '').replace('#', ''); return ROUTES.includes(n) ? n : 'aujourdhui'; };

  function dessiner() {
    if (Seance.actif) return;
    const cont = $('#vue');
    const nom = nomDe();
    const accueil = !Store.profil.accueil;
    $('.onglets').hidden = accueil;
    $$('.onglets a').forEach((a) => { if (a.getAttribute('href') === '#' + nom) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (!Donnees.pret) { poser(cont, h('p', { class: 'note' }, '教材を読みこんでいる。')); return; }
    if (accueil) return Vues.accueil(cont);
    Vues[nom](cont);
    window.scrollTo(0, 0);
  }
  function aller(nom, force) {
    if (nomDe() === nom || force && ('#' + nom) === location.hash) dessiner();
    else location.hash = nom;
    if (force && nomDe() === nom) dessiner();
  }

  async function demarrer() {
    window.addEventListener('hashchange', () => { if (Seance.actif) Seance.fermer(nomDe()); else dessiner(); });
    $('#quitter').addEventListener('click', () => Seance.fermer('aujourdhui'));
    dessiner();
    Son.brancher(); IA.brancher();
    Store.brancher().then(() => { if (!Seance.actif) dessiner(); });
    try { await Donnees.charger(); } catch (e) {
      poser($('#vue'), h('p', { class: 'avis rouge' }, '教材を読みこめなかった。ページを開き直す。'));
      return;
    }
    dessiner();
    /* 設定の画面だけは、声や保存の状態が変わったら描き直す */
    const siReglages = () => { if (!Seance.actif && nomDe() === 'reglages' && !document.activeElement.matches('input, textarea')) dessiner(); };
    Son.surChangement(siReglages); IA.surChangement(siReglages);
  }
  return { demarrer, aller, dessiner };
})();

App.demarrer();
