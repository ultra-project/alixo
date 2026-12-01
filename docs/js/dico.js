/* ============================================================
   Alixo — dictionnaire complet (toutes les formes : conjugaisons, pluriels, féminins) pour la correction
   Fichiers compacts dico/fr.txt (≈ 835 000 mots) et dico/la.txt (latin, ≈ 2,1 millions de formes), construits par
   scripts/build-dico.js : mots triés, codés par préfixe commun, avec un mot « en clair » (ligne « ! ») tous les 64 mots.
   Chargement paresseux et asynchrone après le démarrage (requestIdleCallback) : l'interface n'attend jamais.
   Le français se charge d'abord ; le latin au premier besoin (mot absent du français) ou au repos, plus tard.
   Mémoire : chaque fichier reste UNE seule chaîne + l'index des têtes de blocs (quelques milliers de petites chaînes) ;
   une recherche dichotomique choisit le bloc, puis décode au plus 64 lignes. Aucun des 835 000 mots n'est créé à l'avance.
   Avant le chargement, has() / hasLatin() répondent false et ready() false : corr.js garde alors son comportement d'origine.
   ============================================================ */
'use strict';

window.AlixoDico = (() => {
  const BASE = 48;                 // code du caractère « préfixe commun = 0 » (voir scripts/build-dico.js)
  const FILES = { fr: 'dico/fr.txt', la: 'dico/la.txt' };
  const ELISION = new Set(['l', 'd', 'j', 'm', 't', 's', 'n', 'c', 'qu', 'jusqu', 'lorsqu', 'puisqu', 'quoiqu', 'presqu', 'quelqu']);

  /* un fichier chargé : texte entier + têtes de blocs (heads[i] à partir de l'offset offs[i]) */
  function parse(text) {
    const heads = [], offs = [];
    let p = text.indexOf('\n!');
    while (p >= 0) {
      const s = p + 2; let e = text.indexOf('\n', s); if (e < 0) e = text.length;
      heads.push(text.slice(s, e)); offs.push(s - 1);       // offs : début de la ligne « !… »
      p = text.indexOf('\n!', e);
    }
    if (text.charCodeAt(0) === 33) { /* fichier sans en-tête : la 1re ligne est une tête */
      let e = text.indexOf('\n'); if (e < 0) e = text.length;
      heads.unshift(text.slice(1, e)); offs.unshift(0);
    }
    const m = /^# (\d+) mots\./m.exec(text.slice(0, 1000));
    return { text, heads, offs, count: m ? +m[1] : heads.length * 64 };
  }
  /* mot (déjà normalisé) présent dans le fichier ? */
  function lookup(d, w) {
    const heads = d.heads; let lo = 0, hi = heads.length - 1;
    if (hi < 0 || w < heads[0]) return false;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (heads[mid] <= w) lo = mid; else hi = mid - 1; }
    let cur = heads[lo];
    if (cur === w) return true;
    const t = d.text; let p = t.indexOf('\n', d.offs[lo] + 1);          // fin de la tête
    const end = lo + 1 < heads.length ? d.offs[lo + 1] : t.length;
    while (p >= 0 && p < end) {
      let e = t.indexOf('\n', p + 1); if (e < 0 || e > end) e = end;
      cur = cur.slice(0, t.charCodeAt(p + 1) - BASE) + t.slice(p + 2, e);
      if (cur === w) return true;
      if (cur > w) return false;
      p = e;
    }
    return false;
  }

  const D = { fr: null, la: null };
  const P = { fr: null, la: null };            // promesses de chargement
  const norm = s => String(s == null ? '' : s).toLowerCase().replace(/’|ʼ|`/g, "'").normalize('NFC');

  async function fetchText(url) {
    try { const r = await fetch(url); if (r.ok || r.status === 0) return await r.text(); }
    catch { /* file:// : repli XMLHttpRequest ci-dessous */ }
    return new Promise((ok, ko) => {
      try {
        const x = new XMLHttpRequest(); x.open('GET', url); x.responseType = 'text';
        x.onload = () => ((x.status === 200 || x.status === 0) && x.responseText ? ok(x.responseText) : ko(new Error('HTTP ' + x.status)));
        x.onerror = () => ko(new Error('réseau')); x.send();
      } catch (e) { ko(e); }
    });
  }
  function load(kind) {
    if (D[kind]) return Promise.resolve(true);
    if (!P[kind]) {
      P[kind] = fetchText(FILES[kind]).then(t => { D[kind] = parse(t); P[kind] = null; return true; })
        .catch(() => { P[kind] = null; return false; });        // pas de dictionnaire : comportement d'origine, nouvel essai possible
    }
    return P[kind];
  }
  /* pour les tests et les environnements sans fetch : fournit directement le contenu d'un fichier */
  function use(kind, text) { D[kind] = parse(String(text)); return true; }

  function inFile(kind, w) {
    const d = D[kind]; if (!d || !w) return false;
    if (lookup(d, w)) return true;
    return false;
  }
  /* traits d'union : « porte-monnaie » absent mais chaque partie connue ; élision : « l'école » */
  function hasFr(w) {
    if (inFile('fr', w)) return true;
    const i = w.indexOf("'");
    if (i > 0 && i === w.lastIndexOf("'") && ELISION.has(w.slice(0, i)) && w.length > i + 1) return hasFr(w.slice(i + 1));
    if (w.indexOf('-') > 0) {
      const parts = w.split('-'); if (parts.length > 6) return false;
      return parts.every(x => x && (x.length > 1 || x === 'y' || x === 't' || x === 'a') && hasFr(x));
    }
    return false;
  }
  const has = word => { const w = norm(word); return !!D.fr && !!w && hasFr(w); };
  const hasLatin = word => { const w = norm(word); return !!D.la && !!w && inFile('la', w); };
  /* faut-il charger le latin ? (mot absent du français : on lance le chargement en tâche de fond) */
  function wantLatin() { if (!D.la && !P.la && D.fr) load('la'); }
  const ready = () => !!D.fr;
  const latinReady = () => !!D.la;
  const size = () => ({ fr: D.fr ? D.fr.count : 0, la: D.la ? D.la.count : 0, bytes: (D.fr ? D.fr.text.length : 0) + (D.la ? D.la.text.length : 0) });

  /* démarrage : après le chargement de la page, au repos du navigateur (jamais bloquant) */
  function start() {
    const idle = typeof requestIdleCallback === 'function' ? f => requestIdleCallback(f, { timeout: 5000 }) : f => setTimeout(f, 1500);
    idle(() => { load('fr').then(ok => { if (ok) idle(() => load('la')); }); });
  }
  if (typeof document !== 'undefined' && typeof fetch === 'function') {
    if (document.readyState === 'complete') start(); else window.addEventListener('load', () => setTimeout(start, 800), { once: true });
  }

  return { has, hasLatin, ready, latinReady, load, wantLatin, use, size, norm };
})();
