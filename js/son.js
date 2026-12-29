/* 声まわり：読み上げ、聞き取り（文字起こし）、録音と間（ま）の測定。
   どれも使えない場面があるので、ないときは静かに外れて、練習そのものは続けられるようにする。 */
'use strict';

const Son = (() => {
  let tts = null, dictee = null;
  let voixNav = null;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let refusSR = 0, refusMicro = 0, refusDictee = false;
  const ecouteurs = new Set();
  const prevenir = () => ecouteurs.forEach((f) => f());

  /* ---------- 読み上げ ---------- */
  function choisirVoixNav() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices().filter((v) => /^fr/i.test(v.lang));
    if (!vs.length) return;
    const score = (v) => (/natural|neural|online/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 4 : 0)
      + (/fr[-_]FR/i.test(v.lang) ? 2 : 0) + (/denise|henri|vivienne|remy|thomas|amelie|audrey/i.test(v.name) ? 1 : 0);
    voixNav = vs.sort((a, b) => score(b) - score(a))[0];
  }

  async function brancher() {
    choisirVoixNav();
    if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', () => { choisirVoixNav(); prevenir(); });
    if (window.claude && window.claude.use) {
      window.claude.use('tts').then((t) => { tts = t; prevenir(); }).catch(() => {});
      window.claude.use('dictation').then((d) => { dictee = d; prevenir(); }).catch(() => {});
    }
  }

  function modeVoix() {
    const pref = Store.profil.voix;
    if (pref !== 'nav' && tts) return 'claude';
    if (pref !== 'claude' && voixNav) return 'nav';
    if (tts) return 'claude';
    if (voixNav) return 'nav';
    return null;
  }

  let jeton = 0, enonce = null;
  /** フランス語を読み上げる。終わったら true、止められたり鳴らせなかったら false。クリックの流れの中で呼ぶ。 */
  async function dire(texte, { vitesse } = {}) {
    taire();
    const moi = ++jeton;
    const v = borne((vitesse || 1) * (Store.profil.vitesse || 1), 0.6, 1.5);
    const mode = modeVoix();
    if (!mode || !texte) return false;
    if (mode === 'claude') {
      try {
        await tts.speak(String(texte).slice(0, 1990), { language: 'fr', rate: borne(v, 0.7, 1.5) });
        return moi === jeton;
      } catch (e) {
        if (moi !== jeton) return false;
        const code = e && e.code;
        if (code === 'not_granted' || code === 'unavailable') { tts = null; prevenir(); }
        if (!(voixNav && (code === 'not_granted' || code === 'unavailable' || code === 'upstream_error' || code === 'rate_limited'))) return false;
        if (code === 'not_granted') return false;   // 本人が読み上げを切ったときは、別の声でも鳴らさない
      }
    }
    if (!voixNav) return false;
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(texte);
      u.lang = 'fr-FR'; u.voice = voixNav; u.rate = v;
      u.onend = () => res(moi === jeton);
      u.onerror = () => res(false);
      enonce = u;
      speechSynthesis.speak(u);
    });
  }
  function taire() {
    jeton++;
    try { if (tts && tts.active && tts.active()) tts.stop().catch(() => {}); } catch (e) { /* 何もしない */ }
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) { /* 何もしない */ }
    enonce = null;
  }

  /* ---------- 聞き取りと録音 ---------- */
  function modeEcoute() {
    if (SR && refusSR < 2) return 'speech';
    if (dictee && !refusDictee) return 'dictee';
    return null;
  }
  const peutEnregistrer = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) && refusMicro < 2;

  /** 50ミリ秒ごとの音の大きさから、話していた割合と間の数を出す */
  function mesurer(niveaux, pas = 0.05) {
    if (niveaux.length < 40) return null;
    const tri = niveaux.slice().sort((a, b) => a - b);
    const bas = tri[Math.floor(tri.length * 0.1)], haut = tri[Math.floor(tri.length * 0.95)];
    if (haut < 0.01) return null;                       // ほとんど無音：マイクが入っていない
    const seuil = Math.max(0.008, bas + (haut - bas) * 0.15);
    let voix = 0, pauses = 0, longues = 0, silence = 0, run = 0, debut = false;
    const fermer = () => {
      if (debut && run * pas >= 0.25) { pauses++; silence += run * pas; if (run * pas >= 1) longues++; }
      run = 0;
    };
    for (const n of niveaux) {
      if (n > seuil) { fermer(); voix++; debut = true; } else run++;
    }
    const total = niveaux.length;
    return { phonation: +(voix / total).toFixed(2), pauses, longues, silenceMoy: pauses ? +(silence / pauses).toFixed(2) : 0 };
  }

  /**
   * 話すのをとり始める。必ずクリックの中から、何も待たずに呼ぶ。
   * 返すもの：{ mode, arreter(): Promise<結果>, surNiveau }。
   * 結果：{ texte, mots, duree, dpm, phonation, pauses, longues, mlr, url, mode, erreur }
   */
  function capter({ surTexte, surNiveau, surErreur } = {}) {
    taire();
    const mode = modeEcoute();
    const e = { finals: [], interim: '', t0: performance.now(), actif: true, erreur: null, fini: null };
    const texte = () => (e.finals.join(' ') + ' ' + e.interim).replace(/\s+/g, ' ').trim();
    const dire_ = () => { if (surTexte) surTexte(texte()); };
    let rec = null; const desabos = [];

    if (mode === 'speech') {
      try {
        rec = new SR();
        rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
        rec.onresult = (ev) => {
          let it = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) e.finals.push(r[0].transcript.trim()); else it += r[0].transcript;
          }
          e.interim = it; dire_();
        };
        rec.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { refusSR++; e.erreur = 'refus'; }
          else if (ev.error === 'audio-capture') e.erreur = 'micro';
          else if (ev.error === 'network') e.erreur = 'reseau';
          else return;                                   // no-speech, aborted は続ける
          if (surErreur) surErreur(e.erreur);
          prevenir();
        };
        rec.onend = () => {
          if (e.interim) { e.finals.push(e.interim.trim()); e.interim = ''; }
          if (e.actif && !e.erreur) { try { rec.start(); } catch (x) { /* すでに動いている */ } }
          else if (e.fini) e.fini();
        };
        rec.start();
      } catch (x) { e.erreur = 'refus'; refusSR++; rec = null; }
    } else if (mode === 'dictee') {
      desabos.push(dictee.onPartial(({ text }) => { e.interim = text; dire_(); }));
      desabos.push(dictee.onFinal(({ text }) => { e.finals.push(text.trim()); e.interim = ''; dire_(); }));
      dictee.start({ language: 'fr' }).catch((x) => {
        const code = x && x.code;
        if (code === 'stopped') return;
        if (code === 'not_granted' || code === 'unavailable') refusDictee = true;
        e.erreur = code === 'not_granted' ? 'refus' : 'dictee';
        if (surErreur) surErreur(e.erreur);
        prevenir();
      });
    }

    /* 録音と音量 */
    let flux = null, mr = null, ctx = null, horloge = null; const morceaux = []; const niveaux = [];
    const micro = (Store.profil.enregistrer && peutEnregistrer() && mode !== 'dictee')
      ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then((st) => {
        if (!e.actif) { st.getTracks().forEach((t) => t.stop()); return; }
        flux = st;
        try { mr = new MediaRecorder(st); mr.ondataavailable = (d) => { if (d.data.size) morceaux.push(d.data); }; mr.start(); } catch (x) { mr = null; }
        try {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
          const an = ctx.createAnalyser(); an.fftSize = 1024;
          ctx.createMediaStreamSource(st).connect(an);
          const buf = new Float32Array(an.fftSize);
          horloge = setInterval(() => {
            an.getFloatTimeDomainData(buf);
            let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
            const n = Math.sqrt(s / buf.length);
            niveaux.push(n);
            if (surNiveau) surNiveau(n);
          }, 50);
        } catch (x) { ctx = null; }
      }).catch((x) => { if (x && x.name === 'NotAllowedError') refusMicro++; })
      : Promise.resolve();

    async function arreter() {
      if (!e.actif) return null;
      e.actif = false;
      const duree = (performance.now() - e.t0) / 1000;
      if (rec) await new Promise((r) => { e.fini = r; try { rec.stop(); } catch (x) { r(); } setTimeout(r, 1500); });
      if (mode === 'dictee') { try { await avecDelai(dictee.stop(), 4000); } catch (x) { /* 何もしない */ } }
      desabos.forEach((f) => { try { f(); } catch (x) { /* 何もしない */ } });
      await avecDelai(micro, 500);
      let url = null;
      if (mr && mr.state !== 'inactive') {
        await new Promise((r) => { mr.onstop = r; try { mr.stop(); } catch (x) { r(); } setTimeout(r, 1500); });
        if (morceaux.length) url = URL.createObjectURL(new Blob(morceaux, { type: mr.mimeType || 'audio/webm' }));
      }
      clearInterval(horloge);
      if (flux) flux.getTracks().forEach((t) => t.stop());
      if (ctx) ctx.close().catch(() => {});
      const t = texte(); const mots = compterMots(t);
      const m = mesurer(niveaux) || {};
      return {
        texte: t, mots, duree, mode, erreur: e.erreur, url,
        dpm: mots >= 8 && duree >= 10 ? Math.round(mots / duree * 60) : 0,
        phonation: m.phonation || 0, pauses: m.pauses || 0, longues: m.longues || 0, silenceMoy: m.silenceMoy || 0,
        mlr: mots >= 8 && m.pauses != null && m.phonation ? +(mots / (m.pauses + 1)).toFixed(1) : 0,
      };
    }
    return { mode, arreter, texte };
  }

  return {
    brancher, dire, taire, capter, modeVoix, modeEcoute, peutEnregistrer,
    get voixNav() { return voixNav ? voixNav.name : ''; },
    get claudeTTS() { return !!tts; },
    surChangement(f) { ecouteurs.add(f); return () => ecouteurs.delete(f); },
  };
})();
