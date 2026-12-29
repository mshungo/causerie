/* Claude に頼む仕事：話した内容への短い添削、聞き返しの質問、対話の相手。
   使えない場面（許可がない、上限に達した）では null を返し、画面は手もとの材料だけで続ける。 */
'use strict';

const IA = (() => {
  let sample = null;
  let coupe = false;            // 本人が断った、または使えないと分かった
  let message = '';
  const ecouteurs = new Set();
  const prevenir = () => ecouteurs.forEach((f) => f());

  async function brancher() {
    if (!window.claude || !window.claude.use) return;
    try { sample = await window.claude.use('sample'); } catch (e) { sample = null; }
    prevenir();
  }
  const dispo = () => !!sample && !coupe;
  /** Claude の外で開いているとき。依頼文を写して AI に貼り、答えを貼り戻してもらう。 */
  const relais = () => !(window.claude && window.claude.use);

  /** 貼り戻された答えから JSON を取り出す。前後の文や ``` は読み飛ばす。読めなければ null。 */
  function lireReponse(brut) {
    const t = String(brut || ''); const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    let o; try { o = JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
    if (!o || typeof o !== 'object') return null;
    const txt = (x) => (typeof x === 'string' ? x : '');
    const liste = (x, cles) => (Array.isArray(x) ? x : []).filter((y) => y && typeof y === 'object')
      .map((y) => Object.fromEntries(cles.map((k) => [k, txt(y[k])])));
    const r = {
      point_fort: txt(o.point_fort), structure: txt(o.structure), interaction: txt(o.interaction), defi: txt(o.defi), modele: txt(o.modele),
      corrections: liste(o.corrections, ['dit', 'mieux', 'ja', 'pourquoi']).filter((c) => c.mieux).slice(0, 3),
      manques: liste(o.manques, ['ja', 'fr']).filter((c) => c.fr),
      enrichir: liste(o.enrichir, ['au_lieu_de', 'essayez', 'ja']).filter((c) => c.essayez).slice(0, 2),
    };
    return r.point_fort || r.corrections.length || r.modele ? r : null;
  }

  function traiterErreur(e) {
    const code = e && e.code;
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(code)) {
      coupe = true; message = 'この画面では Claude の添削が使えない。';
    } else if (code === 'rate_limited') {
      message = e.reason === 'usage_limit' ? 'Claude の利用上限に達している。添削なしで続ける。' : 'Claude への依頼が混んでいる。少しおいてからもう一度。';
    } else if (code === 'session_expired') message = 'サインインが切れている。ページを開き直すと戻る。';
    else if (code === 'cancelled') message = '';
    else message = 'Claude から答えが返らなかった。';
    prevenir();
  }

  async function json(prompt, opts = {}) {
    if (!dispo()) return null;
    try { message = ''; return await sample.json(prompt, { cache: false, ...opts }); }
    catch (e) { traiterErreur(e); return null; }
  }
  async function texte(input, opts = {}) {
    if (!dispo()) return null;
    try { message = ''; const r = await sample(input, { cache: false, ...opts }); return r.text; }
    catch (e) { traiterErreur(e); return (e && e.text) || null; }
  }

  const langueExpl = () => (Store.profil.retourJa ? 'en japonais (style neutre, だ・である)' : 'en français');
  const PROFIL = "L'apprenant est un adulte japonophone qui s'entraîne seul à l'oral pour passer d'un niveau B2-C1 à un niveau C1-C2. Vouvoyez-le.";
  const ASR = "Le texte vient d'une reconnaissance vocale automatique : pas de ponctuation, homophones mal transcrits, mots coupés. Ne relevez jamais ce qui peut être une erreur de la machine (accords inaudibles, homophones, noms propres). Ne corrigez que ce qui a certainement été dit.";

  /**
   * 一回話したあとの短い添削。直しは三つまで。
   * 直しには日本語の意味を付けてもらう（復習のカードで、誤った形ではなく意味を手がかりにするため）。
   * modele は、本人の話を直した短い文章で、あとで声を重ねる手本にする。
   */
  function demandeRetour({ sujet, transcription, cibles, duree, niveau, manque }) {
    return `Vous êtes un professeur de FLE, examinateur DELF-DALF. ${PROFIL}
${ASR}

Il vient de parler ${Math.round(duree)} secondes, sans notes, sur le sujet suivant. Il va reprendre le même propos juste après avoir lu vos remarques.
Sujet : ${sujet}
Niveau visé : ${niveau}
Expressions qu'il s'était proposé d'employer : ${cibles.length ? cibles.join(' | ') : '(aucune)'}
Ce qu'il n'a pas su dire (noté en japonais) : ${manque || '(rien)'}

Transcription :
"""
${transcription.slice(0, 6000)}
"""

Répondez uniquement par un objet JSON de cette forme, sans autre texte :
{"point_fort": "une phrase précise sur ce qui a bien fonctionné (structure, lexique, tournure réussie)",
 "corrections": [{"dit": "le segment tel qu'il a été dit", "mieux": "la forme correcte ou plus naturelle", "ja": "sens de la forme correcte en japonais", "pourquoi": "une courte explication ${langueExpl()}"}],
 "manques": [{"ja": "ce qu'il voulait dire, en japonais", "fr": "la formulation française naturelle, de niveau C1"}],
 "enrichir": [{"au_lieu_de": "une formulation plate qu'il a employée", "essayez": "un groupe de mots plus précis ou plus idiomatique, de niveau C1", "ja": "sens en japonais"}],
 "structure": "une phrase : le fil du propos se suit-il ? que manque-t-il (annonce, exemple, transition, conclusion) ?",
 "defi": "une consigne concrète et unique pour le tour suivant, à l'impératif",
 "modele": "son propos réécrit en 70 à 90 mots : mêmes idées, fautes corrigées, une ou deux des expressions proposées intégrées, style oral soigné"}
Règles : choisissez d'abord les erreurs qui se répètent, puis celles qui gênent la compréhension, puis le mauvais emploi des expressions proposées. 3 corrections au maximum ; [] si rien n'est sûr. "manques" reste [] s'il n'a rien noté. 2 éléments au maximum dans "enrichir". Chaque valeur tient en une phrase, sauf "modele". Rédigez en français, sauf "ja" et, selon la consigne, "pourquoi".`;
  }
  const retour = (args, opts) => json(demandeRetour(args), opts);

  /** 聞き返しの質問を一つ */
  function relance({ sujet, transcription, deja }, opts) {
    const p = `Vous êtes membre du jury d'un oral DALF. ${PROFIL}
${ASR}
Sujet : ${sujet}
Ce que le candidat vient de dire :
"""
${transcription.slice(0, 5000)}
"""
Questions déjà posées : ${deja.length ? deja.join(' | ') : '(aucune)'}
Posez UNE question de relance, courte (25 mots au plus), qui s'appuie sur un point précis de son propos : demandez une précision, un exemple, ou opposez-lui une objection. Répondez uniquement par un objet JSON : {"question": "..."}`;
    return json(p, opts);
  }

  /** 対話の決まりごと（最初の発言として毎回つける） */
  function reglesDialogue(sc) {
    const cibles = (sc.cibles || []).length ? `\n- Il s'entraîne à employer ces expressions : ${sc.cibles.join(' | ')}. Créez des occasions de les employer (objection, demande de nuance, demande de reformulation), sans jamais les citer vous-même.` : '';
    const direct = Store.profil.corrigerEnDirect !== false
      ? "- Deux fois au plus dans tout l'échange, quand une erreur se répète ou gêne la compréhension, commencez votre réplique par une courte demande de reformulation qui reprend ses mots (« Pardon : “il faut que nous faisons” ? »), sans donner la forme correcte. S'il ne se corrige pas, glissez la forme correcte dans votre réplique suivante, puis poursuivez. Le reste du temps, ne commentez pas son français."
      : "- Ne corrigez jamais ses fautes pendant l'échange et ne commentez pas son français.";
    return `Nous allons faire un exercice de conversation orale en français. ${PROFIL}
Votre rôle : ${sc.role}
Situation : ${sc.situation}
Registre attendu : ${sc.registre || 'courant'}.
Règles :
- Restez dans votre rôle et parlez comme on parle vraiment en France dans cette situation.
- Répliques courtes : une ou deux phrases, 35 mots au plus, puis rendez-lui la parole par une question ou une relance. C'est lui qui doit parler le plus.
${direct}
- Si une phrase est incompréhensible, demandez-lui de préciser, comme le ferait un interlocuteur.
- Ses messages viennent d'une reconnaissance vocale : ignorez l'absence de ponctuation et les homophones.
- Poussez-le un peu : objections, demandes d'exemples, changements d'angle. S'il vous pose une question, répondez-y brièvement.${cibles}
- Pas de listes, pas de mise en forme, pas d'astérisques : ce texte sera lu à voix haute.
Commencez maintenant par votre première réplique.`;
  }
  function repliquer(tours, sc, opts) {
    return texte([{ role: 'user', content: reglesDialogue(sc) }, ...tours], opts);
  }

  /** 対話を終えたあとのまとめ */
  function bilanDialogue({ tours, sc }, opts) {
    const fil = tours.map((t) => (t.role === 'user' ? 'LUI : ' : 'INTERLOCUTEUR : ') + t.content).join('\n').slice(-9000);
    const p = `Vous êtes un professeur de FLE. ${PROFIL}
${ASR}
Voici un échange oral (situation : ${sc.situation}). Analysez uniquement les répliques marquées « LUI ».
"""
${fil}
"""
Répondez uniquement par un objet JSON :
{"point_fort": "une phrase précise",
 "corrections": [{"dit": "...", "mieux": "...", "ja": "sens de la forme correcte en japonais", "pourquoi": "courte explication ${langueExpl()}"}],
 "enrichir": [{"au_lieu_de": "...", "essayez": "...", "ja": "sens en japonais"}],
 "interaction": "une phrase sur sa manière de tenir l'échange : relances, réactions, prises de parole",
 "defi": "une consigne pour la prochaine conversation"}
Règles : 3 corrections au maximum (erreurs répétées d'abord), 2 éléments au maximum dans "enrichir", [] si rien n'est sûr.`;
    return json(p, opts);
  }

  /** 新しいお題を一つ作る */
  function nouveauSujet({ niveau, theme, evites }, opts) {
    const p = `Rédigez un sujet d'entraînement à l'oral de niveau ${niveau}, dans le format des épreuves DELF B2 / DALF C1, sur le thème « ${theme || 'un fait de société actuel, au choix'} ».
Titres déjà traités, à éviter : ${evites.slice(0, 40).join(' ; ') || '(aucun)'}
Répondez uniquement par un objet JSON :
{"titre": "...", "theme": "un mot", "declencheur": "texte de style presse, 50 à 70 mots, sans chiffres inventés", "question": "la question à débattre", "pour": ["3 pistes brèves"], "contre": ["3 pistes brèves"], "jury": ["4 questions qu'un examinateur pourrait poser"], "lexique": [{"fr": "...", "ja": "訳"}]}
Six entrées dans "lexique". Le texte déclencheur doit présenter un fait général et vraisemblable, sans nom propre ni statistique.`;
    return json(p, opts);
  }

  return {
    brancher, dispo, relais, demandeRetour, lireReponse, reglesDialogue, retour, relance, repliquer, bilanDialogue, nouveauSujet,
    get message() { return message; },
    surChangement(f) { ecouteurs.add(f); return () => ecouteurs.delete(f); },
  };
})();
