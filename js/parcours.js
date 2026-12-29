/* 素材の読みこみと、その日の練習の組み立て。
   12週でひと回りする。週ごとに話す型を一つ決め、6日の練習で同じお題を二度ずつ使う。 */
'use strict';

const Donnees = (() => {
  const D = { expressions: [], reflexes: [], hassou: [], textes: [], sujets: [], phon: { points: [], prosodie: [] } };
  let parId = new Map(); let pret = false;

  async function charger() {
    const noms = ['expressions', 'reflexes', 'hassou', 'textes', 'sujets', 'phon'];
    const res = await Promise.all(noms.map((n) => fetch(`data/${n}.json`).then((r) => { if (!r.ok) throw new Error(n); return r.json(); })));
    noms.forEach((n, i) => { D[n] = res[i]; });
    parId = new Map(D.expressions.map((e) => [e.id, e]));
    pret = true;
  }
  /** カードの中身を引く。自分の誤りから作ったカードも同じ形で返す。 */
  function expr(id) {
    if (parId.has(id)) return parId.get(id);
    const p = Store.etat.perso[id];
    if (p && !p.x) return { id, fr: p.fr, ja: p.ja, fn: 'perso', niv: '', reg: '', ex: '', exj: '', note: p.note, s: 'x', dit: p.dit || '' };
    return null;
  }
  return { charger, expr, get pret() { return pret; }, D };
})();

const FONCTIONS = {
  opinion: '意見を言う', accord: '賛成する', desaccord: '反対する', concession: '譲って切り返す', nuance: 'ぼかす・確かさを示す',
  cause: '原因を言う', consequence: '結果を言う', opposition: '対比する', but: '目的を言う', condition: '条件・仮定',
  exemple: '例を出す', ajout: '付け加える', ordre: '順序だてる', introduire: '切り出す', problematique: '問いを立てる',
  plan: '構成を告げる', transition: '話を移す', conclure: 'まとめる', reformuler: '言い換える', temps: 'つなぎ言葉',
  clarifier: '聞き返す', parole: '発言をとる・ゆずる', reagir: '受け答え・感情', proposer: '提案する', comparer: '比べる',
  insister: '強調する', source: '資料に触れる', politesse: 'あいさつ・礼儀', quotidien: '日常の決まり文句', idiome: '慣用句',
  autre: 'そのほか', perso: '自分の言い直し',
};

/* 12週の流れ。fns はその週に入れる表現の型。 */
const SEMAINES = [
  { titre: '意見を言い、言い切りを和らげる', fns: ['opinion', 'nuance'], cle: "Je trouve que… / Il me semble que… / J'ai tendance à penser que…" },
  { titre: '順序だてて、例で支える', fns: ['ordre', 'ajout', 'exemple'], cle: "D'abord… ensuite… enfin / Prenons le cas de…" },
  { titre: '原因と結果をつなぐ', fns: ['cause', 'consequence', 'but'], cle: 'étant donné que… / si bien que… / de sorte que…' },
  { titre: '譲ってから切り返す', fns: ['concession', 'opposition', 'desaccord'], cle: "Certes… mais… / Il n'en reste pas moins que…" },
  { titre: '切り出し、問いを立て、構成を告げる', fns: ['introduire', 'problematique', 'plan', 'source'], cle: 'accroche → problématique → annonce du plan' },
  { titre: '話を移し、言い換え、まとめる', fns: ['transition', 'reformuler', 'conclure'], cle: "Venons-en à… / Autrement dit… / En définitive…" },
  { titre: 'やりとりを動かす', fns: ['clarifier', 'parole', 'temps', 'reagir'], cle: "Si je comprends bien… / Permettez-moi d'ajouter…" },
  { titre: '賛成し、反論し、提案する', fns: ['accord', 'desaccord', 'proposer', 'insister'], cle: "Je vous rejoins sur ce point, mais… / Ne pourrait-on pas… ?" },
  { titre: '条件を置き、比べる', fns: ['condition', 'comparer', 'nuance'], cle: 'à condition que… / à supposer que… / autant… autant…' },
  { titre: '資料を使い、自分の言葉に直す', fns: ['source', 'reformuler', 'exemple'], cle: "D'après le premier document… / L'auteur souligne que…" },
  { titre: '慣用句で言葉の幅を広げる', fns: ['idiome', 'reagir'], cle: 'ne pas mâcher ses mots / avoir du pain sur la planche' },
  { titre: '総まとめ', fns: ['concession', 'transition', 'nuance', 'idiome'], cle: 'ここまでの型を一つの発表にまとめる' },
];

/* Claude を相手にする場面 */
const SCENARIOS = [
  { id: 'jury', titre: '発表のあとの質疑', sous: 'DALF の審査員が、いま話した内容を問いただす', registre: 'soutenu', avecSujet: true,
    role: "membre du jury d'un oral du DALF C1, courtois mais exigeant", situation: "Le candidat vient de présenter un exposé sur le sujet indiqué. Vous l'interrogez : précisions, exemples, objections." },
  { id: 'debat', titre: '反対の立場と討論', sous: '相手は、こちらと逆の意見をゆずらない', registre: 'courant', avecSujet: true,
    role: "contradicteur dans un débat radiophonique, vif mais de bonne foi", situation: "Débat sur le sujet indiqué. Vous défendez la position opposée à la sienne et vous lui demandez de justifier chaque affirmation." },
  { id: 'colloque', titre: '学会発表の質疑', sous: 'フランスの研究者が、発表の方法について質問する', registre: 'soutenu',
    role: "universitaire français spécialiste de littérature, dans la salle d'un colloque", situation: "Il vient de faire une communication de vingt minutes sur ses recherches. Vous commencez par lui demander de rappeler sa thèse en deux phrases, puis vous discutez sa méthode et ses exemples." },
  { id: 'reunion', titre: '学科の会議で提案する', sous: 'カリキュラムの変更に、慎重な同僚を説得する', registre: 'courant',
    role: "collègue enseignant, sceptique et attaché aux habitudes du département", situation: "Réunion de département. Il propose une réforme du cursus de français ; vous doutez de son utilité et vous demandez des arguments concrets." },
  { id: 'invite', titre: '来日した研究者を迎える', sous: '空港から大学まで、雑談をつなぐ', registre: 'courant',
    role: "chercheuse française invitée, qui arrive au Japon pour la première fois", situation: "Il vous accueille et vous accompagne jusqu'à l'université. Vous posez des questions sur la ville, la vie quotidienne, les étudiants, et vous parlez un peu de votre voyage." },
  { id: 'diner', titre: '友人との夕食', sous: 'くだけた口調で、日本についての思いこみに答える', registre: 'familier',
    role: "ami français de longue date, chaleureux, qui tutoie et parle un français familier (on, ça, « du coup », ellipses)", situation: "Dîner entre amis à Paris. Vous lui posez des questions sur le Japon avec quelques idées reçues, qu'il doit nuancer. Tutoyez-le." },
  { id: 'reclamation', titre: '窓口で苦情を言う', sous: '列車の運休で、払い戻しを求める', registre: 'courant',
    role: "agent au guichet d'une gare, poli mais retranché derrière le règlement", situation: "Son train a été supprimé et il a manqué une correspondance. Il demande un remboursement ; vous commencez par refuser, et vous ne cédez que s'il argumente avec calme et précision." },
  { id: 'editeur', titre: '締め切りの交渉', sous: '編集者に、原稿の期限を延ばしてもらう', registre: 'courant',
    role: "éditrice d'une revue universitaire, pressée par le calendrier d'impression", situation: "Il doit rendre un article dans trois jours et demande un délai. Vous êtes réticente ; négociez une solution." },
  { id: 'etudiant', titre: '留学を迷う学生に助言する', sous: '相手の不安を聞きとり、具体的に答える', registre: 'courant',
    role: "étudiant français de vingt ans, en licence, qui hésite à partir un an en échange au Japon", situation: "Vous lui demandez conseil. Vous avez des craintes : la langue, le coût, le retard dans les études. Vous répondez par des phrases courtes et vous avez besoin d'être rassuré par des arguments concrets." },
  { id: 'radio', titre: 'ラジオで本を紹介する', sous: '3分で、好きな一冊の魅力を伝える', registre: 'courant',
    role: "animatrice d'une émission littéraire à la radio", situation: "Vous l'interviewez sur un livre qu'il aime. Demandez-lui de le présenter, de lire mentalement une scène et de la raconter, puis de dire à qui il le conseillerait." },
  { id: 'voisin', titre: '隣人と騒音の話をする', sous: 'かどを立てずに、折り合いをつける', registre: 'familier',
    role: "voisin de palier, sympathique mais un peu susceptible", situation: "Il vient sonner chez vous parce que vous faites du bruit tard le soir. Vous vous justifiez d'abord, puis vous cherchez un arrangement." },
  { id: 'medecin', titre: '診察で症状を伝える', sous: 'いつから、どこが、どのように、を正確に言う', registre: 'courant',
    role: "médecin généraliste en consultation", situation: "Il vient vous voir pour un problème de santé qu'il choisit. Vous posez des questions précises : depuis quand, où, comment, antécédents, puis vous proposez une conduite à tenir." },
  { id: 'libre', titre: '自由に話す', sous: '話題は相手が出す。こちらからも質問する', registre: 'courant',
    role: "interlocuteur cultivé et curieux, qui aime la conversation", situation: "Conversation à bâtons rompus. Proposez un sujet de discussion inattendu (société, culture, vie quotidienne) et faites-le parler." },
];

const Parcours = (() => {
  /* 一回の長さ。復習の上限は一日20〜25枚（それを超える日は新しい表現を入れない）。
     本番は同じ話を三回、時間を縮めて言い直す（4分・3分・2分の練習と同じ比）。 */
  const FORMATS = {
    court: { nom: '短め', reflexes: 0, revision: 10, nouveaux: 0, oreille: false, tours: [90, 60], questions: 0, prep: 45 },
    normal: { nom: 'ふつう', reflexes: 4, revision: 20, nouveaux: 1, oreille: true, tours: [120, 90, 60], questions: 1, prep: 60 },
    long: { nom: '長め', reflexes: 6, revision: 25, nouveaux: 1, oreille: true, tours: [240, 180, 120], questions: 2, prep: 180 },
  };
  const D = Donnees.D;

  const semaineDe = (j) => SEMAINES[Math.floor(j / 6) % SEMAINES.length];
  const numSemaine = (j) => Math.floor(j / 6) % SEMAINES.length;

  /** まだ使っていないものを優先して、決まった並びから一つ選ぶ */
  function choisir(liste, cleDe, rnd, n = 1, filtre = null) {
    const faits = Store.profil.faits;
    let cand = filtre ? liste.filter(filtre) : liste.slice();
    if (!cand.length) cand = liste.slice();
    const neufs = cand.filter((x) => !(cleDe(x) in faits));
    const bassin = neufs.length >= n ? neufs : cand.slice().sort((a, b) => (faits[cleDe(a)] || 0) - (faits[cleDe(b)] || 0)).slice(0, Math.max(n, Math.ceil(cand.length / 3)));
    return melanger(bassin, rnd).slice(0, n);
  }

  /** 今日あたらしく入れる表現 */
  function nouveauxDuJour(j, n, rnd) {
    if (!n) return [];
    const fns = semaineDe(j).fns;
    const libres = D.expressions.filter((e) => !Store.carte(e.id));
    const c1 = Store.profil.niveau === 'C1';
    const plafond = c1 ? 4 : 3;                                  // B2 から始める人には C2 の表現を後回しにする
    const ok = (e) => NIVEAUX[e.niv] >= 2 && NIVEAUX[e.niv] <= plafond;
    /* 週の型に合う表現。C1 から始める人には C1 を先に、B2 から始める人には B2 と C1 を交互に出す。 */
    const cand = melanger(libres.filter((e) => fns.includes(e.fn) && e.s !== 'r' && ok(e)), rnd);
    const haut = cand.filter((e) => NIVEAUX[e.niv] >= 3), bas = cand.filter((e) => NIVEAUX[e.niv] < 3);
    const dansSemaine = c1 ? [...haut, ...bas] : haut.flatMap((e, i) => (bas[i] ? [bas[i], e] : [e])).concat(bas.slice(haut.length));
    const idiomes = libres.filter((e) => e.s === 'c' && ok(e));
    const parler = libres.filter((e) => e.s === 'r' && e.rang === 1 && ['parole', 'reagir', 'opinion', 'proposer', 'accord', 'desaccord'].includes(e.fn));
    const out = [];
    const prendre = (src, k) => { for (const e of src) { if (out.length >= n || k <= 0) break; if (!out.includes(e)) { out.push(e); k--; } } };
    prendre(dansSemaine, Math.max(1, n - 1));
    prendre(j % 2 ? melanger(parler, rnd) : melanger(idiomes, rnd), 1);
    prendre(dansSemaine, n);
    prendre(melanger(libres.filter(ok), rnd), n);
    return out.slice(0, n);
  }
  const NIVEAUX = { A2: 0, B1: 1, B2: 2, C1: 3, C2: 4 };

  /** 復習に出すカード。期日の古いものから上限まで取り、働きのちがうカードが混ざるように並べかえる。 */
  function aRevoir(max) {
    const auj = numJour();
    const ids = Object.entries(Store.etat.cartes).filter(([id, c]) => c[0] <= auj && Donnees.expr(id)).sort((a, b) => a[1][0] - b[1][0]).map(([id]) => id);
    return max ? melanger(ids.slice(0, max), aleaDe(`rev|${auj}`)) : ids;
  }

  function sujetPour(j, rnd, decal = 0) {
    const s = numSemaine(j);
    const c1 = Store.profil.niveau === 'C1' || s >= 4;
    const veutC1 = c1 && decal === 0;                            // 週の一つ目は C1 の形式、二つ目は B2 の形式
    const type = veutC1 ? 'c1' : 'b2';
    const [x] = choisir(D.sujets, (q) => q.id, rnd, 1, (q) => q.type === type);
    return x || null;
  }

  /* 発音は、日本語話者がつまずきやすい順に一つずつ進める（/u/、/y/、/ø/ と /œ/、鼻母音、/ʁ/ と /l/、/b/ と /v/、/ʒ/、子音の連続、リエゾン） */
  const PRIORITE_PHON = [/\/u\/|ou\b/, /\/y\//, /ø|œ/, /ɑ̃|ɔ̃|ɛ̃|nasal/, /ʁ|\/r\/|\/l\//, /\/v\/|\/b\//, /ʒ|ʃ/, /groupe|連続|子音/, /liaison|リエゾン/];
  function pointPhon(rnd) {
    const libres = D.phon.points.filter((x) => x.paires && x.paires.length >= 3 && !(x.id in Store.profil.faits));
    const rang = (x) => { const t = `${x.cible} ${x.titre} ${x.cat}`; const r = PRIORITE_PHON.findIndex((re) => re.test(t)); return r < 0 ? 99 : r; };
    if (libres.length) return libres.slice().sort((a, b) => rang(a) - rang(b))[0];
    return choisir(D.phon.points, (x) => x.id, rnd, 1, (x) => x.paires && x.paires.length >= 3)[0];
  }

  /**
   * その日の練習を組み立てる。同じ日・同じ進み具合なら、開き直しても同じ中身になる。
   * 6回でひと回り：
   *   0 新しいお題Aで三回話す → 自分の話を直した文に重ねて言う
   *   1 お題Aについて Claude の質問に答える → 発音
   *   2 新しいお題Bで三回話す → 自分の話を直した文に重ねて言う
   *   3 お題Bについて Claude と討論する → 言い方の型
   *   4 文化の文章に重ねて言う → その話題で話す
   *   5 新しい話題で伸びを測る → お題Aをもう一度だけ話す → 発音
   * 本番の段が4に上がるまでは、対話・測定・文化の話題を出さず、お題 A A B B C A を4文で言う。
   */
  function planDuJour(format = Store.profil.format, iso = jourISO()) {
    const F = FORMATS[format] || FORMATS.normal;
    const j = Store.profil.jourParcours || 0;
    const k = j % 6;
    const rnd = aleaDe(`${iso}|${j}`);
    const sem = semaineDe(j);
    const etapes = [];
    const memo = lireMemo();
    const dus = aRevoir().length;

    if (F.reflexes) {
      const cle = (r) => 'r' + idCourt(r.ja);
      const nbH = Math.floor(F.reflexes / 2);                    // 半分は日常の場面、半分は言い方の型から
      const items = [...choisir(D.reflexes, cle, rnd, F.reflexes - nbH, (r) => !r.h), ...choisir(D.reflexes, cle, rnd, nbH, (r) => r.h)];
      etapes.push({ type: 'reflexes', nom: '口ならし', quoi: '日本語を見て、すぐフランス語で言う', items });
    }
    etapes.push({ type: 'revision', nom: '復習', quoi: '覚えた表現を思い出して言う', max: F.revision });
    const trop = dus > F.revision;                               // 復習がたまっている日は、新しい表現を入れない
    const nbNv = F.nouveaux && !trop ? Store.profil.nouveaux + (format === 'long' ? 1 : 0) : 0;
    const tous = nouveauxDuJour(j, nbNv ? nbNv + 8 : 0, rnd);     // うしろの8つは「もう使える」を押したときの控え
    const nv = tous.slice(0, nbNv);
    if (nv.length) etapes.push({ type: 'nouveautes', nom: '新しい表現', quoi: `今週の型：${sem.titre}`, ids: nv.map((e) => e.id), reserve: tous.slice(nbNv).map((e) => e.id) });

    const sujetDe = (id, decal) => D.sujets.find((s) => s.id === id) || sujetPour(j, rnd, decal);
    const oreille = (o) => { if (F.oreille && o) etapes.push({ type: 'oreille', nom: '耳と口', ...o }); };
    const nouveau = (slot) => {
      /* お題は三つ出して、話したいものを本人が選ぶ */
      const c1 = (Store.profil.niveau === 'C1' || numSemaine(j) >= 4) && slot === 'A';
      const trois = choisir(D.sujets, (q) => q.id, rnd, 3, (q) => q.type === (c1 ? 'c1' : 'b2'));
      const sujet = trois[0];
      etapes.push({ type: 'parole', nom: '本番', mode: 'nouveau', slot, sujetId: sujet && sujet.id, choix: trois.map((x) => x.id), tours: F.tours, prep: F.prep * (c1 ? 2 : 1), questions: F.questions,
        quoi: '三つのお題から選んで、三回話す' });
      const [t] = choisir(D.textes, (x) => x.id, rnd, 1);
      oreille({ genre: 'modele', quoi: '自分の話を直した文に重ねて言う', texteId: t && t.id });
    };
    const echange = (slot, scenarioId) => {
      const sujet = sujetDe(memo['sujet' + slot], slot === 'A' ? 0 : 1);
      const sc = SCENARIOS.find((x) => x.id === scenarioId);
      etapes.push({ type: 'dialogue', nom: '本番', scenarioId, sujetId: sujet && sujet.id, quoi: IA.relais() ? `もう一度話し、質問に答える${sujet ? `：${sujet.titre}` : ''}` : sujet ? `${sc.titre}：${sujet.titre}` : sc.titre,
        secours: { mode: 'reprise', tours: [F.tours[Math.min(1, F.tours.length - 1)]], prep: 30, questions: Math.max(2, F.questions + 1) } });
    };

    if (Palier.bas) {
      const slot = 'AABBCA'[k];
      const ancien = k % 2 ? D.sujets.find((s) => s.id === memo['sujet' + slot]) : null;      // 1・3・5 は前のお題をもう一度
      const trois = ancien ? [ancien] : choisir(D.sujets, (q) => q.id, rnd, 3, (q) => q.type === (Store.profil.niveau === 'C1' && slot === 'A' ? 'c1' : 'b2'));
      etapes.push({ type: 'parole', nom: '本番', mode: 'nouveau', slot, sujetId: trois[0].id, choix: ancien ? null : trois.map((x) => x.id), tours: F.tours, prep: F.prep, questions: F.questions,
        quoi: ancien ? `もう一度：${ancien.titre}` : Palier.ici.quoi });
      if (k === 1 || k === 5) { const p = pointPhon(rnd); oreille(p && { genre: 'phon', quoi: `発音：${p.titre}`, phonId: p.id }); }
      else if (k === 3) { const [hh] = choisir(D.hassou, (x) => x.id, rnd, 1, (x) => x.partie !== 'mot'); oreille(hh && { genre: 'hassou', quoi: `言い方の型：${hh.titre}`, hassouId: hh.id }); }
      else { const [t] = choisir(D.textes, (x) => x.id, rnd, 1); oreille(t && { genre: 'texte', quoi: `${t.titre} に重ねて言う`, texteId: t.id }); }
    } else if (k === 0) nouveau('A');
    else if (k === 1) { echange('A', 'jury'); const p = pointPhon(rnd); oreille(p && { genre: 'phon', quoi: `発音：${p.titre}`, phonId: p.id }); }
    else if (k === 2) nouveau('B');
    else if (k === 3) {
      echange('B', 'debat');
      const [hh] = choisir(D.hassou, (x) => x.id, rnd, 1, (x) => x.partie !== 'mot');
      oreille(hh && { genre: 'hassou', quoi: `言い方の型：${hh.titre}`, hassouId: hh.id });
    } else if (k === 4) {
      const [t] = choisir(D.textes, (x) => x.id, rnd, 1, (x) => NIVEAUX[x.niv] >= 2);
      oreille(t && { genre: 'texte', quoi: `${t.titre} に重ねて言う`, texteId: t.id });
      etapes.push({ type: 'parole', nom: '本番', mode: 'culture', texteId: t && t.id, tours: F.tours, prep: F.prep, questions: 0, quoi: t ? `${t.titre} について話す` : '文化の話題' });
    } else {
      const neuf = sujetPour(j, rnd, 1);
      etapes.push({ type: 'mesure', nom: '測定', quoi: '新しい話題で、準備1分、2分話す', sujetId: neuf && neuf.id });
      /* 4週ごとに、いつも同じ問いでも測る（最初の回と比べるため） */
      if (numSemaine(j) % 4 === 3 && format !== 'court') etapes.push({ type: 'mesure', nom: '定点の測定', quoi: '4週ごとに、同じ問いで2分話す', fixe: true });
      const ancien = D.sujets.find((s) => s.id === memo.sujetA);
      if (ancien && format !== 'court') etapes.push({ type: 'parole', nom: '本番', mode: 'reprise', sujetId: ancien.id, tours: [F.tours[0]], prep: 30, questions: 0, quoi: `${ancien.titre}（週の始めのお題をもう一度）` });
      const p = pointPhon(rnd); oreille(p && { genre: 'phon', quoi: `発音：${p.titre}`, phonId: p.id });
    }
    etapes.forEach((e) => { if (e.type === 'parole' || e.type === 'dialogue') e.cibles = nv.map((x) => x.id); });
    etapes.push({ type: 'bilan', nom: 'ふり返り', quoi: '直しを選んで、次回につなぐ' });
    return { iso, format, jour: j, k, semaine: sem, numSemaine: numSemaine(j), etapes, trop, bas: Palier.bas };
  }

  /** 2分だけの日：期日が来たカードを6枚 */
  function planMini(iso = jourISO()) {
    const rnd = aleaDe(`${iso}|mini`);
    const etape = aRevoir(1).length
      ? { type: 'revision', nom: '復習', quoi: '6枚だけ', max: 6 }
      : { type: 'reflexes', nom: '口ならし', quoi: '6問だけ', items: choisir(D.reflexes, (r) => 'r' + idCourt(r.ja), rnd, 6) };
    return { iso, format: 'mini', jour: Store.profil.jourParcours || 0, semaine: semaineDe(Store.profil.jourParcours || 0), etapes: [etape] };
  }

  /** 今日はじめて覚えた表現（本番で使うねらいにする）。「もう使える」で飛ばしたものは入れない。 */
  function apprisAujourdhui() {
    const auj = numJour();
    return Object.entries(Store.etat.cartes).filter(([id, c]) => c[3] === 1 && c[5] === auj && c[0] - c[5] <= 2 && id[0] !== 'x' && Donnees.expr(id)).map(([id]) => id);
  }

  /** 次の回に何をするかを一行で */
  function apercu(j) {
    const k = j % 6; const sem = semaineDe(j);
    if (Palier.bas) return `${k % 2 ? '前のお題をもう一度使い' : '新しいお題を選び'}、${Palier.ici.quoi}。今週の型は「${sem.titre}」。`;
    const avec = IA.relais() ? ['同じお題をもう一度話し、質問に答える', '同じお題をもう一度話し、反論に答える'] : ['同じお題で Claude の質問に答える', '同じお題で Claude と討論する'];
    const quoi = ['新しいお題で三回話す', avec[0], '新しいお題で三回話す', avec[1], '文化の文章に重ねて言い、その話題で話す', '新しい話題で伸びを測る'][k];
    return `${quoi}。今週の型は「${sem.titre}」。`;
  }

  /* その場かぎりの控え（前回のお題など）。profil.faits とは別に、小さく持つ */
  const CLE_MEMO = 'causerie.memo';
  function lireMemo() { try { return JSON.parse(localStorage.getItem(CLE_MEMO) || '{}'); } catch (e) { return {}; } }
  function ecrireMemo(patch) { const m = { ...lireMemo(), ...patch }; try { localStorage.setItem(CLE_MEMO, JSON.stringify(m)); } catch (e) { /* 何もしない */ } return m; }

  /* ---------- 続いている日数と週の目標 ---------- */
  const actif = (iso) => { const r = Store.jour(iso); return !!(r && (r.fin || r.mini)); };
  /** 週の目標に届いた週の数。日ごとの連続は数えない（一日あいても記録は切れない）。 */
  function semainesReussies() {
    const parSemaine = {};
    Object.keys(Store.etat.journal).forEach((iso) => { if (actif(iso)) { const l = lundiDe(iso); parSemaine[l] = (parSemaine[l] || 0) + 1; } });
    return Object.values(parSemaine).filter((n) => n >= Store.profil.objectif).length;
  }
  /** 最後に練習した日から今日までの日数（一度もなければ null） */
  function ecart() {
    const jours = Object.keys(Store.etat.journal).filter(actif).sort();
    return jours.length ? numJour() - numJour(jours[jours.length - 1]) : null;
  }
  function semaineEnCours(auj = jourISO()) {
    const lundi = lundiDe(auj);
    const jours = [];
    for (let d = 0; d < 7; d++) {
      const iso = ajouterJours(lundi, d); const r = Store.jour(iso);
      jours.push({ iso, etat: r && r.fin ? 'fait' : r && r.mini ? 'mini' : '', auj: iso === auj });
    }
    return { jours, faits: jours.filter((x) => x.etat).length, objectif: Store.profil.objectif };
  }
  function totaux() {
    const J = Object.values(Store.etat.journal);
    const cartes = Object.values(Store.etat.cartes);
    return {
      jours: J.filter((r) => r.fin || r.mini).length,
      minutes: Math.round(J.reduce((s, r) => s + (r.sec || 0), 0) / 60),
      mots: J.reduce((s, r) => s + (r.mots || 0), 0),
      appris: cartes.length,
      acquis: cartes.filter((c) => SRS.acquis(c)).length,
      semaines: semainesReussies(),
    };
  }

  return { FORMATS, planDuJour, planMini, aRevoir, semaineDe, numSemaine, ecart, semaineEnCours, totaux, lireMemo, ecrireMemo, choisir, apercu, apprisAujourdhui, NIVEAUX };
})();
