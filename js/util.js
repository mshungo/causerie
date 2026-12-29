/* 小さな道具。DOM は必ず textContent で組む（外から来た文字列を HTML として入れない）。 */
'use strict';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** h('div', {class:'x', onclick:fn}, 'text', node, [nodes]) */
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}

function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
/** 子を足す。null や false は飛ばし、配列は開く（素の append は null を「null」という文字にしてしまう）。 */
function ajouter(el, ...kids) {
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  };
  kids.forEach(add);
  return el;
}
const poser = (el, ...kids) => ajouter(vider(el), ...kids);

/* 日付。午前4時までは前の日として数える（夜ふかしの練習を同じ日に入れるため）。 */
const DECALAGE_H = 4;
function jourISO(d = new Date()) {
  const t = new Date(d.getTime() - DECALAGE_H * 3600e3);
  const p = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
}
function numJour(iso = jourISO()) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}
function isoDeNum(n) {
  const t = new Date(n * 864e5);
  const p = (x) => String(x).padStart(2, '0');
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}
function ajouterJours(iso, n) { return isoDeNum(numJour(iso) + n); }
/** 月曜を週の始まりとする */
function lundiDe(iso) {
  const n = numJour(iso);
  const dow = (new Date(n * 864e5).getUTCDay() + 6) % 7; // 0 = lundi
  return isoDeNum(n - dow);
}
const JOURS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function dateFR(iso = jourISO()) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return `${JOURS_FR[t.getUTCDay()]} ${d === 1 ? '1er' : d} ${MOIS_FR[m - 1]}`;
}
function dateCourte(iso) { const [, m, d] = iso.split('-').map(Number); return `${m}/${d}`; }

function fmtDuree(sec) {
  sec = Math.max(0, Math.round(sec));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/* 決まった種から同じ並びを出す乱数（その日の出題を、開き直しても同じにする） */
function graine(str) {
  let x = 2166136261;
  for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}
function aleaDe(seed) {
  let a = typeof seed === 'string' ? graine(seed) : seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function melanger(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function idCourt(str) { return graine(str).toString(36); }

/* フランス語の文字列を比べるための正規化（アクセント・句読点・大文字を落とす） */
function normFR(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’'`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function compterMots(s) {
  const t = String(s || '').trim();
  if (!t) return 0;
  return t.split(/\s+/).reduce((n, w) => n + w.split(/['’]/).filter(Boolean).length, 0);
}
/** 表現（「…」の穴つき）が発話に含まれるか。穴は任意の語数として扱う。 */
function contientExpr(texte, expr) {
  const t = ' ' + normFR(texte) + ' ';
  const morceaux = String(expr).split(/…|\.\.\.|\(.*?\)|\bqn\b|\bqch\b|\binf\.?/).map(normFR).filter((m) => m.length > 1);
  if (!morceaux.length) return false;
  let pos = 0;
  for (const m of morceaux) {
    const i = t.indexOf(m, pos);
    if (i < 0) return false;
    pos = i + m.length;
  }
  return true;
}

function attendre(ms) { return new Promise((r) => setTimeout(r, ms)); }
function avecDelai(p, ms, valeur = null) {
  return Promise.race([p, new Promise((r) => setTimeout(() => r(valeur), ms))]);
}
function borne(x, a, b) { return Math.min(b, Math.max(a, x)); }
