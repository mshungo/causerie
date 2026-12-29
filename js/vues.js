/* 練習の外側の画面：最初の設定、今日、自由練習、表現集、記録、設定。 */
'use strict';

const Vues = {};
const LIVRES = { w: 'Production orale DELF B2 / DALF C1', e: 'Préparer le DELF / le DALF', c: 'クラウン フランス語熟語辞典', r: 'フランス語会話表現ランキング', x: '自分の言い直し' };
const DUREES = { court: '5分ほど', normal: '15分ほど', long: '25分ほど' };

function groupeChoix(options, valeur, surChoix) {
  const g = h('div', { class: 'choix' });
  options.forEach(([v, lib]) => ajouter(g, h('button', { type: 'button', 'aria-pressed': String(v === valeur), onclick: (ev) => {
    $$('button', g).forEach((b) => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); surChoix(v);
  } }, lib)));
  return g;
}
const titrePage = (t, sous) => h('div', { class: 'pile serre' }, h('h1', { class: 'titre' }, t), sous ? h('p', { class: 'note' }, sous) : null);

/* ---------- 最初の設定 ---------- */
const QUAND = ['朝のコーヒーのあと', '研究室に着いたら', '昼食のあと', '夕食のあと', '寝る前'];
const SINON = ['寝る前に2分だけやる', '次の日の朝にまわす', '移動の合間に短めにやる'];
/** 「〜のあとに、〜で練習する」の一文 */
const phraseQuand = (P) => (P.quand ? `${P.quand}${/[らにで]$/.test(P.quand) ? '' : 'に'}、${P.ou ? P.ou + 'で' : ''}練習する。` : '');

Vues.accueil = (cont) => {
  const v = { niveau: 'B2', format: 'normal', quand: '', ou: '', sinon: '', but: '', objectif: 5 };
  const phrase = h('p', { class: 'ja', style: { fontWeight: '700' } });
  const majPhrase = () => { phrase.textContent = phraseQuand(v) ? `${phraseQuand(v)}${v.sinon ? `できなかった日は、${v.sinon}。` : ''}` : ''; lire.hidden = !phrase.textContent; };
  const lire = h('p', { class: 'note', hidden: true }, 'この文を一度、声に出して読む。');
  const champQuand = h('input', { class: 'champ', type: 'text', placeholder: 'ほかの時を書く', oninput: (ev) => { v.quand = ev.currentTarget.value; majPhrase(); } });
  const champOu = h('input', { class: 'champ', type: 'text', placeholder: '研究室、書斎など', oninput: (ev) => { v.ou = ev.currentTarget.value; majPhrase(); } });
  poser(cont, h('div', { class: 'pile large entre' },
    h('div', { class: 'pile' },
      h('h1', { class: 'cursif', style: { fontSize: '40px', lineHeight: '1.3' } }, 'Causerie'),
      h('p', { class: 'ja' }, '毎日フランス語を声に出して、話す力を B2 から C1 へ上げるための練習帳である。覚えた表現を思い出してから新しい表現を入れ、最後にお題について話す。話す練習は四つの段に分かれ、見本の4文を読むところから始める。'),
      h('p', { class: 'ja' }, (IA.relais() ? '話した内容は、依頼文を Claude などに貼って添削してもらう。選んだ直しは次の日からの復習に回る。' : '話した内容は Claude が添削し、選んだ直しは次の日からの復習に回る。') + '復習では、答えを見る前に声に出して思い出す。すぐに出てこなかった表現ほど、思い出せたときに長く残る。')),
    h('div', { class: 'carte pile large' },
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, 'いつ、どこでやるか'),
        h('p', { class: 'note' }, '毎日していることの直後に置くと、始めるのに迷わなくなる。ほかの時刻にやった日も、同じ一回に数える。'),
        groupeChoix(QUAND.map((q) => [q, q]), '', (x) => { v.quand = x; champQuand.value = ''; majPhrase(); }),
        champQuand,
        h('label', { class: 'ligne' }, '場所', champOu)),
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, 'その時にできなかった日はどうするか'),
        groupeChoix(SINON.map((q) => [q, q]), '', (x) => { v.sinon = x; majPhrase(); })),
      h('div', { class: 'pile serre' }, phrase, lire),
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, 'この3か月でできるようになりたいこと'),
        h('input', { class: 'champ', type: 'text', placeholder: '学会の質疑にフランス語で答える、など', oninput: (ev) => { v.but = ev.currentTarget.value; } })),
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, '週に何日やるか'),
        groupeChoix([[3, '3日'], [5, '5日'], [7, '毎日']], v.objectif, (x) => { v.objectif = x; }),
        h('p', { class: 'note' }, '5日なら、残りの2日は休んでも目標に届く。')),
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, '一回の長さ'),
        groupeChoix(Object.keys(DUREES).map((k) => [k, `${Parcours.FORMATS[k].nom}（${DUREES[k]}）`]), v.format, (x) => { v.format = x; })),
      h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, 'どの形式から始めるか'),
        groupeChoix([['B2', 'DELF B2 の形式から'], ['C1', 'DALF C1 の形式から']], v.niveau, (x) => { v.niveau = x; }),
        h('p', { class: 'note' }, 'B2 は短い記事に意見を述べる。C1 は資料二つをもとに発表を組み立てる。B2 から始めても、5週目から C1 の形式が入る。')),
      h('div', { class: 'rangee fin' }, h('button', { class: 'btn rouge gros', type: 'button', onclick: () => {
        Store.majProfil({ ...v, accueil: true, cree: jourISO() });
        App.aller('aujourdhui');
      } }, '始める')))));
};

/* ---------- 今日 ---------- */
Vues.aujourdhui = (cont) => {
  const P = Store.profil;
  const jour = Store.jour();
  const fait = !!(jour && jour.fin);
  const plan = Parcours.planDuJour();
  const memo = Parcours.lireMemo().enCours;
  const reprise = memo && memo.iso === plan.iso && memo.j === plan.jour && !!memo.bas === plan.bas && memo.idx > 0 && !fait ? memo : null;
  const sem = Parcours.semaineEnCours();
  const dus = Parcours.aRevoir().length;
  const ecart = Parcours.ecart();
  const retour = !fait && !reprise && ecart != null && ecart >= 3;      // 3日以上あいたあとは、短い復習から戻る

  const semaineVue = h('div', { class: 'rangee entre' },
    h('div', { class: 'semaine' }, sem.jours.map((d, i) => h('div', null, h('i', { class: `${d.etat} ${d.auj ? 'auj' : ''}`.trim() }), ['月', '火', '水', '木', '金', '土', '日'][i]))),
    h('p', { class: 'note' }, `今週 ${sem.faits} 日 / 目標 ${sem.objectif} 日`));

  const lancer = (format) => Seance.lancer(Parcours.planDuJour(format), { depuis: reprise && reprise.format === format ? reprise.idx : 0 });
  const teteSemaine = h('div', { class: 'pile serre' },
    h('span', { class: 'etiquette' }, `今週の型　第${plan.numSemaine + 1}週　6回のうち${plan.k + 1}回目`),
    h('p', { class: 'titre' }, plan.semaine.titre),
    h('p', { class: 'fr fin' }, plan.semaine.cle));
  const liste = (pl, rp) => h('ul', { class: 'etapes-liste' }, pl.etapes.map((e, i) => h('li', { class: rp && rp.format === pl.format && i < rp.idx ? 'fait' : '' },
    h('b', null, e.nom), h('span', null, e.type === 'revision' ? (dus ? `${Math.min(dus, e.max)} 枚` : 'なし') : e.quoi))));

  let feuille;
  if (fait) {
    feuille = h('div', { class: 'feuille pile' },
      h('p', { class: 'titre' }, '今日の分は済んだ'),
      h('div', { class: 'mesures' },
        h('div', null, h('b', null, String(jour.mots || 0)), h('span', null, '話した語数')),
        jour.mlr ? h('div', null, h('b', null, String(jour.mlr), h('small', null, '語')), h('span', null, 'ひと息で話した長さ')) : null,
        h('div', null, h('b', null, String(jour.cartes || 0)), h('span', null, '復習したカード'))),
      h('div', { class: 'reponse pile serre' }, h('span', { class: 'etiquette' }, '次回'), h('p', { class: 'ja' }, Parcours.apercu(P.jourParcours || 0))),
      h('div', { class: 'rangee fin' },
        h('button', { class: 'btn calme', type: 'button', onclick: () => Seance.lancer(Parcours.planDuJour()) }, '次の回を今日やる'),
        h('a', { class: 'btn', href: '#libre' }, '自由練習をする')));
  } else if (retour) {
    const court = Parcours.planDuJour('court');
    const RAISONS = ['仕事が立てこんだ', '出張や旅行', '体調', 'そのほか'];
    feuille = h('div', { class: 'feuille pile' },
      h('div', { class: 'pile serre' },
        h('p', { class: 'titre' }, `${ecart} 日あいた。短い復習から戻る`),
        h('p', { class: 'ja' }, 'これまでの記録はそのまま残っている。あいた日の分をまとめて取り返す必要はない。')),
      h('div', { class: 'pile serre' }, h('span', { class: 'etiquette' }, 'あいた理由'),
        groupeChoix(RAISONS.map((r) => [r, r]), '', (r) => Store.majJour({ pause: r }))),
      liste(court, null),
      h('div', { class: 'rangee' },
        h('button', { class: 'btn rouge gros', type: 'button', onclick: () => lancer('court') }, '短めの練習を始める'),
        P.format !== 'court' ? h('button', { class: 'btn texte', type: 'button', onclick: () => lancer(P.format) }, 'いつもの長さでやる') : null));
  } else {
    feuille = h('div', { class: 'feuille pile' },
      teteSemaine,
      liste(plan, reprise),
      Palier.vue(() => App.dessiner()),
      h('div', { class: 'rangee' },
        h('button', { class: 'btn rouge gros', type: 'button', onclick: () => lancer(P.format) }, reprise && reprise.format === P.format ? '続きから始める' : '今日の練習を始める'),
        P.format !== 'court' ? h('button', { class: 'btn texte', type: 'button', onclick: () => lancer('court') }, '短めにする') : null,
        h('button', { class: 'btn texte', type: 'button', onclick: () => Seance.lancer(Parcours.planMini()) }, '2分だけやる')),
      plan.trop ? h('p', { class: 'note' }, `復習が ${dus} 枚たまっているので、今日は新しい表現を入れない。`) : null);
  }

  /* 最初に一度、マイクの許可を済ませる（許可すると画面が読みこみ直されるので、練習の前にやっておく） */
  let micro = null;
  if (!P.micOk) {
    const avis = h('p', { class: 'note' });
    const possible = Son.modeEcoute() || Son.peutEnregistrer();
    const b = h('button', { class: 'btn calme mini', type: 'button', onclick: async () => {
      b.disabled = true; avis.textContent = 'フランス語でひとこと話す。';
      let err = null;
      const prise = Son.capter({ surErreur: (c) => { err = c; } });
      await attendre(3500);
      const r = await prise.arreter();
      b.disabled = false;
      if (err || r.erreur) avis.textContent = IA.relais() ? 'マイクが使えなかった。ブラウザの設定でマイクを許可してから、もう一度押す。' : 'マイクが使えなかった。許可したあとに画面が読みこみ直されたら、もう一度押す。';
      else { Store.majProfil({ micOk: true }); avis.textContent = r.texte ? `聞きとれた：${r.texte}` : 'マイクは使える。'; }
    } }, 'マイクを確かめる');
    micro = h('div', { class: 'carte pile serre' },
      h('p', { class: 'ja' }, possible ? (IA.relais() ? '練習の前に一度、マイクを許可しておく。' : '練習の前に一度、マイクを許可しておく。許可すると画面が読みこみ直される。') : IA.relais() ? 'このブラウザではマイクが使えない。Chrome か Edge で開くと、声を文字にして添削を受けられる。' : 'この画面ではマイクが使えない。Chrome か Edge で claude.ai を開くと、声を文字にして添削を受けられる。'),
      possible ? h('div', { class: 'rangee' }, b) : null, avis);
  }

  poser(cont, h('div', { class: 'pile large entre' },
    h('div', { class: 'pile serre' },
      h('p', { class: 'cursif', style: { fontSize: '26px', lineHeight: '1.5' } }, dateFR()),
      phraseQuand(P) ? h('p', { class: 'note' }, phraseQuand(P)) : null,
      P.but ? h('p', { class: 'note' }, `3か月の目標：${P.but}`) : null),
    micro,
    feuille,
    semaineVue));
};

/* ---------- 自由練習 ---------- */
Vues.libre = (cont) => {
  const D = Donnees.D;
  const retour = () => Vues.libre(cont);
  const un = (etape) => Seance.lancer({ iso: jourISO(), format: 'libre', jour: Store.profil.jourParcours || 0, etapes: [etape] }, { libre: true });
  const tete = (t, sous) => h('div', { class: 'pile serre' }, h('div', null, h('button', { class: 'btn texte mini', type: 'button', onclick: retour }, '自由練習へ戻る')), titrePage(t, sous));
  const faitLe = (id) => (id in Store.profil.faits ? h('span', { class: 'puce ok' }, '済') : null);
  const ligne = (titre, sous, action, marque) => h('button', { class: 'tuile', type: 'button', onclick: action }, h('b', { class: sous === null ? '' : '' }, titre, marque ? ' ' : '', marque || null), sous ? h('span', null, sous) : null);

  function sujets() {
    let niv = Store.profil.niveau === 'C1' ? 'c1' : 'b2';
    const zone = h('div', { class: 'tuiles' });
    const avis = h('p', { class: 'note' });
    const dessiner = () => {
      poser(zone, D.sujets.filter((s) => s.type === niv).map((s) => {
        const b = h('button', { class: 'tuile', type: 'button', onclick: () => un({ type: 'parole', nom: 'お題で話す', mode: 'nouveau', sujetId: s.id, tours: [120, 90, 60], prep: niv === 'c1' ? 120 : 60, questions: 1, cibles: [] }) },
          h('b', { class: 'fr fin' }, s.titre, ' ', faitLe(s.id)), h('span', null, s.theme || s.domaine || ''));
        return b;
      }));
    };
    const creer = h('button', { class: 'btn calme', type: 'button' }, 'Claude に新しいお題を作ってもらう');
    creer.addEventListener('click', async () => {
      creer.disabled = true; avis.textContent = 'お題を作っている。';
      const r = await IA.nouveauSujet({ niveau: niv.toUpperCase(), theme: '', evites: D.sujets.map((s) => s.titre) });
      creer.disabled = false;
      if (!r || !r.titre) { avis.textContent = IA.message || 'お題を受けとれなかった。'; return; }
      avis.textContent = '';
      const sujet = { id: 'ia-' + idCourt(r.titre), type: 'b2', niv: niv.toUpperCase(), titre: r.titre, theme: r.theme || '', declencheur: r.declencheur || '', question: r.question || '', pour: r.pour || [], contre: r.contre || [], exemples: [], jury: r.jury || [], lexique: r.lexique || [] };
      un({ type: 'parole', nom: 'お題で話す', mode: 'nouveau', sujet, tours: [120, 90, 60], prep: 60, questions: 1, cibles: [] });
    });
    poser(cont, h('div', { class: 'pile entre' }, tete('お題で話す', 'お題を選ぶと、いまの段で始まる。'),
      Palier.vue(),
      groupeChoix([['b2', 'B2 の形式'], ['c1', 'C1 の形式']], niv, (x) => { niv = x; dessiner(); }),
      IA.dispo() ? h('div', { class: 'rangee' }, creer, avis) : null, zone));
    dessiner();
  }
  function scenes() {
    poser(cont, h('div', { class: 'pile entre' }, tete('Claude と対話する', IA.relais() ? '場面を選んで依頼文をコピーし、Claude などに貼って話す。' : '4往復から8往復で終え、最後に直しを受ける。'),
      IA.dispo() || IA.relais() ? null : h('p', { class: 'avis' }, 'この画面では Claude と対話できない。claude.ai で開くと使える。'),
      h('div', { class: 'tuiles' }, SCENARIOS.map((sc) => ligne(sc.titre, sc.sous, () => {
        const sujet = sc.avecSujet ? Parcours.choisir(D.sujets, (q) => q.id, Math.random, 1)[0] : null;
        un({ type: 'dialogue', nom: '対話', scenarioId: sc.id, sujetId: sujet && sujet.id, cibles: [] });
      }, faitLe('sc-' + sc.id))))));
  }
  function textes() {
    poser(cont, h('div', { class: 'pile entre' }, tete('文章に重ねて言う', '聞いてから、手本に声を重ねる。'),
      h('div', { class: 'tuiles' }, D.textes.map((t) => ligne(h('span', { class: 'fr fin' }, t.titre), `${t.titre_ja}　${t.niv}`, () => un({ type: 'oreille', genre: 'texte', nom: '耳と口', texteId: t.id }), faitLe(t.id))))));
  }
  function phon() {
    const CAT = { voyelle: '母音', nasale: '鼻母音', 'semi-voyelle': '半母音', consonne: '子音', liaison: 'リエゾン', 'enchaînement': 'アンシェヌマン', e_muet: '無音の e', rythme: 'リズム', intonation: 'イントネーション', autre: 'そのほか' };
    const groupes = {};
    D.phon.points.forEach((p) => { (groupes[p.cat] = groupes[p.cat] || []).push(p); });
    poser(cont, h('div', { class: 'pile large entre' }, tete('発音', '日本語話者がまちがえやすい音を、対で聞き分けてから文で言う。'),
      Object.entries(groupes).map(([cat, pts]) => h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, CAT[cat] || cat),
        h('div', { class: 'tuiles' }, pts.map((p) => ligne(p.titre, p.cible, () => un({ type: 'oreille', genre: 'phon', nom: '発音', phonId: p.id }), faitLe(p.id))))))));
  }
  function hassou() {
    const PART = { mot: '語の選び方', phrase: '文の組み立て', oral: '話しことば' };
    const groupes = {};
    D.hassou.forEach((x) => { (groupes[x.partie] = groupes[x.partie] || []).push(x); });
    poser(cont, h('div', { class: 'pile large entre' }, tete('言い方の型', '日本語の組み立てをそのまま移すと不自然になる所を、フランス語の言い方に直す。'),
      Object.entries(groupes).map(([part, xs]) => h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, PART[part] || part),
        h('div', { class: 'tuiles' }, xs.map((x) => ligne(x.titre, null, () => un({ type: 'oreille', genre: 'hassou', nom: '言い方の型', hassouId: x.id }), faitLe(x.id))))))));
  }
  function mesure() {
    const sujet = Parcours.choisir(D.sujets, (q) => q.id, Math.random, 1)[0];
    un({ type: 'mesure', nom: '測定', sujetId: sujet && sujet.id });
  }

  const dus = Parcours.aRevoir().length;
  poser(cont, h('div', { class: 'pile large entre' },
    titrePage('自由練習', '今日の練習とは別に、やりたいものを選ぶ。'),
    h('div', { class: 'tuiles' },
      ligne('お題で話す', `${D.sujets.length} 題。B2 と C1 の形式`, sujets),
      ligne('Claude と対話する', `${SCENARIOS.length} の場面`, scenes),
      ligne('文章に重ねて言う', `${D.textes.length} 編`, textes),
      ligne('発音', `${D.phon.points.length} 項目`, phon),
      ligne('言い方の型', `${D.hassou.length} 項目`, hassou),
      ligne('口ならし', '日本語を見て、すぐフランス語で言う。10問', () => un({ type: 'reflexes', nom: '口ならし', items: melanger(D.reflexes).slice(0, 10) })),
      ligne('復習', dus ? `期日が来たカードが ${dus} 枚` : '期日が来たカードはない', () => un({ type: 'revision', nom: '復習', max: 0 })),
      ligne('伸びを測る', '練習していない話題で、準備1分、2分話す', mesure))));
};

/* ---------- 表現集 ---------- */
Vues.expressions = (cont) => {
  const D = Donnees.D;
  const f = { q: '', fn: '', etat: '', n: 60 };
  const liste = h('div', { class: 'liste-expr' });
  const compte = h('p', { class: 'note' });
  const plus = h('button', { class: 'btn calme', type: 'button', onclick: () => { f.n += 60; dessiner(); } }, 'もっと見る');
  const tout = () => [...Object.keys(Store.etat.perso).map(Donnees.expr).filter(Boolean), ...D.expressions];

  function rangee(e) {
    const c = Store.carte(e.id);
    const point = h('span', { class: `etat-point ${c ? (SRS.acquis(c) ? 'acquis' : 'appris') : ''}` });
    const d = h('details', null, h('summary', null, point, h('span', { class: 'fr' }, e.fr), h('span', { class: 'ja' }, e.ja || e.note || '')));
    d.addEventListener('toggle', () => {
      if (!d.open || d.dataset.plein) return; d.dataset.plein = '1';
      const etat = h('span', { class: 'note' });
      const bouton = h('button', { class: 'btn calme mini', type: 'button' });
      const maj = () => {
        const k = Store.carte(e.id);
        bouton.textContent = k ? '復習から外す' : '復習に入れる';
        etat.textContent = k ? `次は ${dateCourte(isoDeNum(k[0]))}。${k[3]} 回` : '';
        point.className = `etat-point ${k ? (SRS.acquis(k) ? 'acquis' : 'appris') : ''}`;
      };
      bouton.addEventListener('click', () => { if (Store.carte(e.id)) Store.oublierCarte(e.id); else Store.noter(e.id, 2); maj(); });
      maj();
      ajouter(d, h('div', { class: 'dedans' },
        e.dit ? h('p', { class: 'note' }, `前の言い方：${e.dit}`) : null,
        e.ex ? h('p', { class: 'fr fin' }, e.ex) : null, e.exj ? h('p', { class: 'note' }, e.exj) : null, e.note && e.ja ? h('p', { class: 'note' }, e.note) : null,
        h('div', { class: 'rangee' }, h('span', { class: 'puce' }, FONCTIONS[e.fn] || ''), e.niv ? h('span', { class: 'puce gris' }, e.niv) : null, e.reg && e.reg !== 'courant' ? h('span', { class: 'puce gris' }, e.reg) : null, h('span', { class: 'note petit' }, LIVRES[e.s] || '')),
        h('div', { class: 'rangee' }, bEcouter(e.fr), e.ex ? bEcouter(e.ex, { libelle: '例文を聞く' }) : null, bouton, etat,
          e.s === 'x' ? h('button', { class: 'btn texte mini', type: 'button', onclick: () => { Store.retirerPerso(e.id); d.remove(); } }, '消す') : null)));
    });
    return d;
  }
  function dessiner() {
    const q = normFR(f.q); const qj = f.q.trim();
    const res = tout().filter((e) => {
      if (f.fn && e.fn !== f.fn) return false;
      const c = Store.carte(e.id);
      if (f.etat === 'appris' && !c) return false;
      if (f.etat === 'acquis' && !(c && SRS.acquis(c))) return false;
      if (f.etat === 'neuf' && c) return false;
      if (!qj) return true;
      return (q && normFR(e.fr).includes(q)) || (e.ja || '').includes(qj);
    });
    compte.textContent = `${res.length} 件`;
    poser(liste, res.slice(0, f.n).map(rangee));
    plus.hidden = res.length <= f.n;
  }
  const fns = Object.entries(FONCTIONS).filter(([k]) => k === 'perso' ? Object.keys(Store.etat.perso).length : D.expressions.some((e) => e.fn === k));
  poser(cont, h('div', { class: 'pile entre' },
    titrePage('表現集', '教材から取った表現と、自分の言い直し。'),
    h('input', { class: 'champ', type: 'search', placeholder: 'フランス語か日本語で探す', oninput: (ev) => { f.q = ev.currentTarget.value; f.n = 60; dessiner(); } }),
    h('div', { class: 'rangee' },
      h('select', { class: 'champ', style: { width: 'auto' }, 'aria-label': '働き', onchange: (ev) => { f.fn = ev.currentTarget.value; f.n = 60; dessiner(); } }, h('option', { value: '' }, 'すべての働き'), fns.map(([k, v]) => h('option', { value: k }, v))),
      h('select', { class: 'champ', style: { width: 'auto' }, 'aria-label': '状態', onchange: (ev) => { f.etat = ev.currentTarget.value; f.n = 60; dessiner(); } },
        h('option', { value: '' }, 'すべて'), h('option', { value: 'appris' }, '復習に入っている'), h('option', { value: 'acquis' }, '身についた'), h('option', { value: 'neuf' }, 'まだ入れていない')),
      compte),
    liste, h('div', null, plus)));
  dessiner();
};

/* ---------- 記録 ---------- */
const CANDO = [
  ['c1', '準備した発表を、メモに頼らず5分つづけられる'],
  ['c2', '資料二つの要点を、自分の言葉でまとめて紹介できる'],
  ['c3', '話の途中で構成を告げ、次の話題へ移れる'],
  ['c4', '反対の意見を受けとめてから、自分の立場を言い直せる'],
  ['c5', '言葉が出ないとき、言い換えて切り抜けられる'],
  ['c6', '質問の意図を確かめてから、例を挙げて答えられる'],
  ['c7', 'くだけた会話の速さについていき、あいづちと聞き返しを入れられる'],
  ['c8', '慣用句を場面に合わせて使える'],
];
Vues.suivi = (cont) => {
  const T = Parcours.totaux();
  const J = Store.etat.journal;
  /* 直近18週の暦 */
  const fin = numJour(); const debut = numJour(lundiDe(isoDeNum(fin - 17 * 7)));
  const cases = [];
  for (let n = debut; n <= fin; n++) {
    const r = J[isoDeNum(n)];
    const niv = !r ? 0 : r.fin ? ((r.mots || 0) > 400 ? 3 : 2) : r.mini || r.mots || r.cartes ? 1 : 0;
    cases.push(h('i', { class: niv ? `n${niv}` : '', title: isoDeNum(n) }));
  }
  /* 週ごとの測定（練習していない話題での数字）の推移 */
  const T2 = (Store.profil.temoins || []).filter((t) => t.mlr || t.dpm);
  const cle = T2.some((t) => t.mlr) ? 'mlr' : 'dpm';
  const pts = T2.filter((t) => t[cle]).map((t) => ({ k: t.date, v: t[cle] })).slice(-30);
  const unite = cle === 'mlr' ? '語' : '語/分';
  let courbe = h('p', { class: 'note' }, '測定を2回すると、ここに推移が出る。本番が4段目に上がると、6回に一度、今日の練習に入る。');
  if (pts.length >= 2) {
    const W = 600, H = 120, mx = 8, my = 14;
    const min = Math.min(...pts.map((p) => p.v)) * 0.9, max = Math.max(...pts.map((p) => p.v)) * 1.1;
    const x = (i) => mx + i * (W - 2 * mx) / (pts.length - 1); const y = (v) => H - my - (v - min) / (max - min || 1) * (H - 2 * my);
    const NS = 'http://www.w3.org/2000/svg';
    const el = (t, a) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    const svg = el('svg', { class: 'courbe', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': '測定の推移' });
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    svg.append(el('path', { class: 'aire', d: `${d} L${x(pts.length - 1)},${H - my} L${x(0)},${H - my} Z` }), el('line', { class: 'axe', x1: mx, y1: H - my, x2: W - mx, y2: H - my }), el('path', { class: 'trait', d }),
      el('circle', { class: 'point', cx: x(pts.length - 1), cy: y(pts[pts.length - 1].v), r: 4 }));
    const moy = (xs) => +(xs.reduce((a, b) => a + b.v, 0) / xs.length).toFixed(1);
    courbe = h('div', { class: 'pile serre' }, svg,
      h('div', { class: 'rangee entre note petit' }, h('span', null, `${dateCourte(pts[0].k)}　${pts[0].v} ${unite}`), h('span', null, `${dateCourte(pts[pts.length - 1].k)}　${pts[pts.length - 1].v} ${unite}`)),
      pts.length >= 5 ? h('p', { class: 'note' }, `直近4回の平均は ${moy(pts.slice(-4))} ${unite}、その前の平均は ${moy(pts.slice(0, -4).slice(-4))} ${unite}。`) : null);
  }
  const temoins = (Store.profil.temoins || []).slice().reverse();
  const cando = h('div', { class: 'pile' }, CANDO.map(([id, lib]) => h('div', { class: 'pile serre' }, h('p', { class: 'ja' }, lib),
    groupeChoix([[0, 'まだ'], [1, 'ときどき'], [2, 'できる']], Store.profil.cando[id] || 0, (v) => Store.majProfil({ cando: { ...Store.profil.cando, [id]: v } })))));

  poser(cont, h('div', { class: 'pile large entre' },
    titrePage('記録'),
    h('div', { class: 'carte pile' },
      h('div', { class: 'mesures six' },
        h('div', null, h('b', null, String(T.jours)), h('span', null, '練習した日')),
        h('div', null, h('b', null, String(T.semaines)), h('span', null, '目標に届いた週')),
        h('div', null, h('b', null, String(T.minutes), h('small', null, '分')), h('span', null, '声を出した時間')),
        h('div', null, h('b', null, String(T.mots)), h('span', null, '話した語数')),
        h('div', null, h('b', null, String(T.appris)), h('span', null, '復習に入れた表現')),
        h('div', null, h('b', null, String(T.acquis)), h('span', null, '身についた表現'))),
      h('div', { class: 'calendrier', 'aria-label': '直近18週の練習' }, cases)),
    h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, cle === 'mlr' ? 'ひと息で話した長さ（測定の日）' : '1分あたりの語数（測定の日）'),
      h('p', { class: 'note' }, '練習したお題では数字が必ず上がるので、伸びは練習していない話題で見る。'), courbe),
    temoins.length ? h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, '測定の記録'),
      h('table', { class: 'simple' }, h('tr', null, h('th', null, '日'), h('th', null, 'ひと息'), h('th', null, '語数/分'), h('th', null, '間/分'), h('th', null, '話題')),
        temoins.slice(0, 12).map((t) => h('tr', null, h('td', null, dateCourte(t.date)), h('td', null, String(t.mlr || '—')), h('td', null, String(t.dpm || '—')),
          h('td', null, t.pauses != null && t.duree ? String(Math.round(t.pauses / t.duree * 60)) : '—'), h('td', { class: 'fr fin' }, t.sujet || ''))))) : null,
    h('div', { class: 'pile' }, h('p', { class: 'sous-titre' }, 'C1 でできること'), cando)));
};

/* ---------- 設定 ---------- */
Vues.reglages = (cont) => {
  const P = Store.profil;
  const ligne = (titre, corps, note) => h('div', { class: 'pile serre' }, h('p', { class: 'sous-titre' }, titre), corps, note ? h('p', { class: 'note' }, note) : null);
  const sync = Store.sync;
  const etatSync = !sync.branche ? 'このブラウザの中だけに保存している。ほかの端末へ移すときは、記録を書き出して読みこむ。' : sync.etat === 'ok' ? 'Claude の保存領域と合わせてある。ほかの端末でも続きから使える。' : sync.etat === 'lecture' ? '保存領域を読んでいる。' : '保存領域につながらない。この端末の控えで続けている。';
  const zoneDonnees = h('div', { class: 'pile serre' });
  const voixEtat = Son.modeVoix() === 'claude' ? 'いまは Claude の声で読む。' : Son.modeVoix() === 'nav' ? `いまはブラウザの声（${Son.voixNav}）で読む。` : 'この画面では読み上げが使えない。';
  const ecoute = Son.modeEcoute() ? '使える' : '使えない（時間だけ計る）';

  poser(cont, h('div', { class: 'pile large entre' },
    titrePage('設定'),
    h('div', { class: 'carte pile large' },
      ligne('一回の長さ', groupeChoix(Object.keys(DUREES).map((k) => [k, `${Parcours.FORMATS[k].nom}（${DUREES[k]}）`]), P.format, (v) => Store.majProfil({ format: v }))),
      ligne('本番の段', Palier.vue(null, false)),
      ligne('一日に入れる新しい表現', groupeChoix([[2, '2つ'], [3, '3つ'], [4, '4つ']], P.nouveaux, (v) => Store.majProfil({ nouveaux: v })), '増やすと、数日後から復習の枚数も増える。'),
      ligne('週に何日やるか', groupeChoix([[3, '3日'], [5, '5日'], [7, '毎日']], P.objectif, (v) => Store.majProfil({ objectif: v }))),
      ligne('お題の形式', groupeChoix([['B2', 'B2 から'], ['C1', 'C1 を中心に']], P.niveau, (v) => Store.majProfil({ niveau: v }))),
      ligne('いつ、どこで', h('div', { class: 'pile serre' },
        h('input', { class: 'champ', type: 'text', value: P.quand || '', placeholder: 'いつ（朝のコーヒーのあと、など）', onchange: (ev) => Store.majProfil({ quand: ev.currentTarget.value }) }),
        h('input', { class: 'champ', type: 'text', value: P.ou || '', placeholder: 'どこで', onchange: (ev) => Store.majProfil({ ou: ev.currentTarget.value }) }))),
      ligne('3か月の目標', h('input', { class: 'champ', type: 'text', value: P.but || '', placeholder: '学会の質疑にフランス語で答える、など', onchange: (ev) => Store.majProfil({ but: ev.currentTarget.value }) }))),
    h('div', { class: 'carte pile large' },
      ligne('読み上げの声', IA.relais() ? null : groupeChoix([['auto', '自動'], ['claude', 'Claude の声'], ['nav', 'ブラウザの声']], P.voix, (v) => Store.majProfil({ voix: v })), voixEtat),
      ligne('読み上げの速さ', h('div', { class: 'rangee' }, groupeChoix([[0.85, 'ゆっくり'], [1, 'ふつう'], [1.15, '速め']], P.vitesse, (v) => Store.majProfil({ vitesse: v })), bEcouter('Il me semble que la question mérite d’être posée autrement.', { libelle: '試しに聞く' }))),
      ligne('自分の声を録る', groupeChoix([[true, '録る'], [false, '録らない']], P.enregistrer, (v) => Store.majProfil({ enregistrer: v })), '録音はこの画面の中だけで再生し、どこにも保存しない。間の数は録音から数える。'),
      ligne('添削の説明', groupeChoix([[false, 'フランス語で'], [true, '日本語で']], P.retourJa, (v) => Store.majProfil({ retourJa: v }))),
      ligne('対話の途中の直し', groupeChoix([[true, '相手が言い直しを求める'], [false, '終わってからまとめて']], P.corrigerEnDirect !== false, (v) => Store.majProfil({ corrigerEnDirect: v })), '途中で求めるのは、一回の対話で2度まで。'),
      h('table', { class: 'simple' },
        h('tr', null, h('th', null, '声を文字にする'), h('td', null, ecoute, IA.relais() && Son.modeEcoute() ? '。声は、ブラウザの会社（Chrome なら Google）に送られて文字になる' : '')),
        h('tr', null, h('th', null, 'Claude の添削'), h('td', null, IA.dispo() ? '使える' : IA.relais() ? '依頼文をコピーして受ける' : '使えない')))),
    h('div', { class: 'carte pile' },
      ligne('記録の保存', h('p', { class: 'ja' }, etatSync), sync.message || null),
      h('div', { class: 'rangee' },
        h('button', { class: 'btn calme mini', type: 'button', onclick: () => {
          const t = h('textarea', { class: 'champ', readonly: true, rows: '5' }); t.value = Store.exporter();
          poser(zoneDonnees, h('p', { class: 'note' }, '全部を選んでコピーし、メモなどに貼って控える。'), t); t.focus(); t.select();
        } }, '記録を書き出す'),
        h('button', { class: 'btn calme mini', type: 'button', onclick: () => {
          const t = h('textarea', { class: 'champ', rows: '5', placeholder: '書き出した記録を貼る' }); const avis = h('p', { class: 'note' });
          poser(zoneDonnees, t, h('div', { class: 'rangee' }, h('button', { class: 'btn mini', type: 'button', onclick: () => {
            try { Store.importer(t.value); avis.textContent = '読みこんだ。'; } catch (e) { avis.textContent = '読めなかった。書き出した文字をそのまま貼る。'; }
          } }, 'いまの記録と置きかえる'), avis));
        } }, '記録を読みこむ')),
      zoneDonnees)));
};
