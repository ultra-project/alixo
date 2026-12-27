/* ============================================================
   AlixoAI — l'intelligence artificielle d'Alixo (1.37 ; 1.43 : en ligne ; 1.44 : sur l'ordinateur ; 1.49 : Coco)
   ------------------------------------------------------------
   Couche unique entre les fonctions de l'application (correction approfondie F7, mise en forme, quiz, fiche de
   révision, conversation avec Coco dans le panneau Alixo AI) et le moteur d'IA, choisi à chaque demande par L() :
   - en ligne (js/aicloud.js → Worker alixo-ai, dossier ai/ → Claude) quand l'administrateur a publié le mode
     « claude » (config/public.aiMode), qu'un compte est connecté et que l'utilisateur a donné son accord : le texte
     du cours et les questions partent alors en ligne, avec un quota quotidien par compte. Le Worker construit
     lui-même la consigne : chaque demande porte `data` ({ params, user | chat }), les consignes ci-dessous ne
     servent qu'au moteur local ;
   - sinon le moteur local (js/aiengine.js → alixoDesktop.llm → engine/llm-host.js, llama.cpp dans un processus
     séparé, version PC) : rien ne part en ligne, aucune limite d'usage ; le modèle est téléchargé une fois. Sans
     IA en ligne, le web et le téléphone n'ont pas d'IA générative (état « web »).
   Quota utilisé, budget du service atteint ou service arrêté : la demande repart sur le moteur local s'il est déjà
   installé (message non bloquant), sinon AlixoAI est « indisponible » — jamais de téléchargement d'office.
   La correction pendant la frappe reste partout, sans IA (js/grammaire.js, js/corr.js).
   Chaque demande reste optimisée pour que la réponse arrive vite :
   - consignes courtes, écrites pour un petit modèle, avec un exemple plutôt qu'une liste de règles ;
   - formats de réponse en lignes (pas de JSON bavard) : deux à trois fois moins de texte à produire ;
   - lecture progressive : chaque question de quiz, chaque partie de fiche est livrée dès qu'elle est complète
     (le quiz commence après la première question, le reste s'écrit pendant que l'étudiant répond) ;
   - extraits ciblés : le document est découpé en passages, chaque question part d'un passage précis, courts lots ;
   - conversation suivie : les lots d'un même quiz s'enchaînent dans la même conversation — le moteur réutilise ce
     qu'il a déjà lu (consigne, lots précédents) sans le relire ;
   - budgets (taille des extraits, questions par lot, longueur de réponse) selon le moteur : carte graphique ('gpu')
     ou processeur ('cpu', plus lent : lots et extraits plus courts) ; 'cloud' en ligne.
   API (window.AlixoAI) :
     available()                 { ok, reason } — AlixoAI peut-elle répondre (modèle installé, moteur en marche) ?
     enabled() / setEnabled(b)   AlixoAI est actif (réglage « Désactiver » des Paramètres)
     ready()                     prête à répondre
     state()                     'off' | 'web' | 'nomodel' | 'downloading' | 'loading' | 'ready' | 'busy' | 'unavailable'
     tier()                      'gpu' | 'cpu' | 'cloud'
     run(task, payload, opts)    → Promise<résultat> ; tâches : 'ping', 'correct', 'style', 'quiz', 'sheet', 'chat'
                                  opts : { onItem(item, i), onProgress(k, n), onText(text), background, token }
                                  1.49 : 'chat' = { title, text, history: [{ role: 'user' | 'assistant', content }], question }
                                  → { text, tokIn, tokOut, model }, onText(texte cumulé) pendant la réponse ;
                                  'sheet' renvoie { title, resume, probleme, sections typées, truncated } — voir parse.sheet ;
                                  opts.onHead({ title, resume, probleme }) dès que la tête est écrite.
     cancel(token)               annule les requêtes portant ce jeton
     passages(text, n, size)     découpe un texte en n passages répartis (exposé pour les tests)
     run('route' | 'edit', …)    1.52 : Coco décide de répondre ou d'agir, puis modifie le document par commandes (js/cocotools.js)
     run('create', …)            1.55 : Coco crée un document (séance, présentation, tableur, planche, quiz, fiche) par
                                  commandes du même registre fermé (js/cocotools.js, js/cococreate.js) ; onToken(texte cumulé)
     parse.*                     analyseurs des formats de réponse (exposés pour les tests)
   Événement document « alixo-ai » (detail = { state, busy, waiting, task }) à chaque changement visible.
   ============================================================ */
'use strict';

window.AlixoAI = (() => {
  /* moteur de la demande : AlixoAI en ligne (js/aicloud.js) si elle est active, sinon le moteur local. Refus durable de
     l'IA en ligne (quota du jour, limite de demandes, budget, arrêt) : le moteur local prend le relais s'il est déjà installé. */
  const cloud = () => window.AlixoCloudAI || null;
  const localInstalled = () => { const e = window.AlixoEngine; if (!e || !e.local || !e.local()) return false; return Object.values(e.status().profiles || {}).some(p => p && p.installed); };
  const L = () => { const c = cloud(); return c && c.active() && !(c.blocked() && localInstalled()) ? c : (window.AlixoEngine || null); };
  const OFF_LS = 'alixo.ai.off';   // '1' : AlixoAI désactivée sur cet appareil

  /* ---------------- budgets (1.44 : selon le moteur local) ----------------
     chunk = caractères par passage (quiz) ; batch = questions par lot ; first = questions du premier lot (la première
     question doit arriver vite) ; sheet = caractères du document pour une fiche ; full = caractères par lot de
     correction (F7, corr.js) ; style = paragraphes par lot de mise en forme ; sheetTokens = longueur de la fiche ;
     chat = jetons d'une réponse de Coco ; chatDoc = caractères du cours confiés à Coco (1.49).
     Processeur : environ 6 à 10 jetons par seconde (modèle 4B) — lots et extraits plus courts. */
  const BUDGETS = {
    gpu: { chunk: 900, batch: 5, first: 2, sheet: 14000, live: 2000, full: 5000, style: 15, sheetTokens: 2200, chat: 360, chatDoc: 12000, agent: 3200, agentOut: 700, route: 24, create: 1500, createDoc: 9000 },
    cloud: { chunk: 900, batch: 5, first: 2, sheet: 14000, live: 2000, full: 5000, style: 15, sheetTokens: 2200, chat: 500, chatDoc: 12000, agent: 3200, agentOut: 700, route: 24, create: 1500, createDoc: 9000 },
    cpu: { chunk: 700, batch: 3, first: 1, sheet: 6000, live: 1500, full: 2500, style: 8, sheetTokens: 1300, chat: 240, chatDoc: 5000, agent: 1600, agentOut: 450, route: 24, create: 900, createDoc: 4000 }
  };
  /* 1.52 : agent = caractères du document confiés à Coco par lot quand il modifie le document (js/cocotools.js) ;
     agentOut = jetons d'une réponse en commandes ; route = jetons de la décision « répondre ou agir » ;
     1.55 : create = jetons d'une création de document (commandes) ; createDoc = caractères du cours source confiés à Coco */
  function tier() { const l = L(); const t = l ? l.status().tier : ''; return t === 'gpu' || t === 'cloud' ? t : 'cpu'; }
  const isCloud = () => { const c = cloud(); return !!c && L() === c; };
  const budget = () => BUDGETS[tier()];
  /* conversation d'un quiz plafonnée à la taille du contexte du moteur (≈ 2,2 caractères par jeton, marge comprise) */
  const ctxChars = () => { const l = L(); return Math.round(((l && l.status().ctx) || 4096) * 2.2); };

  /* ---------------- état ---------------- */
  let off = false; try { off = localStorage.getItem(OFF_LS) === '1'; } catch { /* stockage indisponible */ }
  function enabled() { return !off; }
  function setEnabled(b) { off = !b; try { if (b) localStorage.removeItem(OFF_LS); else localStorage.setItem(OFF_LS, '1'); } catch { /* */ } emit(); }
  /* textes : une seule source, AlixoEngine.MSG (js/aiengine.js) */
  const M = k => { const l = L(); return (l && l.MSG && l.MSG[k]) || 'AlixoAI ne répond pas pour le moment. Réessayez.'; };
  const REASONS = {
    get web() { return M('web'); },
    get nomodel() { return M('nomodel'); },
    get downloading() { return M('downloading'); },
    get unavailable() { const l = L(); const e = l && l.status().error; return e || M('unavailable'); }
  };
  /* accord pas encore demandé pour l'IA en ligne : AlixoAI se dit prête, la fenêtre de consentement s'ouvre au premier usage (run) */
  function engine() { const c = cloud(); if (c && c.pending()) return Object.assign(c.status(), { state: 'ready', error: '' }); const l = L(); return l ? l.status() : { state: 'web', busy: false, waiting: 0 }; }
  /* le moteur se charge à la demande : « idle » (modèle installé, moteur au repos) et « loading » acceptent les demandes */
  const ACCEPTS = new Set(['ready', 'idle', 'loading', 'busy', 'starting']);
  function available() {
    const s = engine();
    if (ACCEPTS.has(s.state)) return { ok: true, reason: '' };
    return { ok: false, reason: REASONS[s.state] || REASONS.unavailable };
  }
  function ready() { return enabled() && available().ok; }
  function state() {
    if (off) return 'off';
    const s = engine().state;
    if (s === 'ready' || s === 'idle') return 'ready';
    if (s === 'starting') return 'loading';
    return ['web', 'nomodel', 'downloading', 'loading', 'busy', 'unavailable'].includes(s) ? s : 'unavailable';
  }
  function emit() { try { const s = engine(); document.dispatchEvent(new CustomEvent('alixo-ai', { detail: { state: state(), busy: !!s.busy, waiting: s.waiting || 0, task: s.task || '' } })); } catch { /* */ } }
  document.addEventListener('alixo-ai-engine', emit);

  /* ---------------- texte : passages ---------------- */
  const norm = t => String(t || '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  /* découpe en passages de `size` caractères environ (paragraphes entiers quand c'est possible, titres rattachés au
     paragraphe suivant), puis en garde `n` répartis sur tout le document — pour que les questions couvrent le cours
     entier, pas seulement son début. n = 0 : tous les passages. */
  function passages(text, n, size) {
    size = size || budget().chunk;
    const paras = norm(text).split(/\n+/).map(x => x.trim()).filter(Boolean);
    const chunks = []; let cur = '', head = '';
    const flush = () => { if (cur.trim()) chunks.push((head ? head + '\n' : '') + cur.trim()); cur = ''; head = ''; };
    for (const p of paras) {
      if (/^#{1,4} /.test(p)) { flush(); head = p.replace(/^#+ /, ''); continue; }
      if (p.length > size * 1.6) {   // long paragraphe : coupé aux phrases
        flush();
        let acc = '';
        for (const sn of p.split(/(?<=[.!?…])\s+(?=[A-ZÀ-ÝŒ«"(])/)) { if (acc && acc.length + sn.length > size) { chunks.push(acc.trim()); acc = ''; } acc += (acc ? ' ' : '') + sn; }
        if (acc.trim()) chunks.push(acc.trim());
        continue;
      }
      if (cur && cur.length + p.length > size) flush();
      cur += (cur ? '\n' : '') + p;
    }
    flush();
    const good = chunks.filter(c => c.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 40);
    const list = good.length ? good : chunks;
    if (!n || list.length <= n) return list;
    const out = []; const step = list.length / n;
    for (let i = 0; i < n; i++) out.push(list[Math.min(list.length - 1, Math.floor(i * step + step / 2))]);
    return out;
  }
  const shortenTo = (text, max) => { const t = norm(text); return t.length <= max ? t : passages(t, 0, Math.max(200, Math.floor(max / 8))).join('\n\n').slice(0, max); };

  /* ---------------- formats de réponse (lignes) et analyseurs ---------------- */
  const clean = t => String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^```[a-z]*\s*/i, '').replace(/\s*```\s*$/, '');
  const unq = t => String(t || '').trim().replace(/^[«"“]\s*|\s*[»"”]$/g, '').trim();
  const parse = {};

  /* Quiz — une question = un bloc :
       #1 qcm
       Q: question
       A: … / B: … / C: … / D: …
       R: B            (vf : R: vrai|faux ; courte : R: réponse | variante)
       E: explication courte
     complete = false : le dernier bloc, encore en cours d'écriture, n'est pas livré (lecture progressive). */
  parse.quiz = (text, complete) => {
    const lines = clean(text).split('\n');
    const blocks = []; let cur = null;
    const push = () => { if (cur && cur.q) blocks.push(cur); cur = null; };
    for (const raw of lines) {
      const line = raw.trim(); if (!line) continue;
      let m;
      if ((m = /^#+\s*(\d+)?\s*[.)]?\s*(qcm|vf|courte|vrai\s*\/?\s*faux|texte?)?\s*:?\s*(.*)$/i.exec(line)) && !/^#+\s*[A-ZÀ-Ý]/.test(line)) { push(); cur = { type: (m[2] || '').toLowerCase(), q: '', choices: [], r: '', e: '', title: '' }; if (m[3] && !/^(qcm|vf|courte)$/i.test(m[3])) cur.q = unq(m[3].replace(/^Q\s*:\s*/i, '')); continue; }
      if ((m = /^(?:Q|Question)\s*\d*\s*[:.)-]\s*(.*)$/i.exec(line))) { if (!cur || cur.q) { push(); cur = { type: '', q: '', choices: [], r: '', e: '', title: '' }; } cur.q = unq(m[1]); continue; }
      if (!cur) { if ((m = /^(?:T|Titre)\s*:\s*(.+)$/i.exec(line))) blocks.title = unq(m[1]); continue; }
      if ((m = /^([A-Da-d])\s*[:.)-]\s*(.+)$/.exec(line))) { cur.choices.push(unq(m[2])); continue; }
      if ((m = /^(?:R|Réponse|Reponse|Bonne réponse)\s*[:.)-]\s*(.+)$/i.exec(line))) { cur.r = unq(m[1]); continue; }
      if ((m = /^(?:E|Explication|Pourquoi)\s*[:.)-]\s*(.+)$/i.exec(line))) { cur.e = unq(m[1]); continue; }
      if (cur.e) cur.e += ' ' + line; else if (!cur.choices.length && cur.q && !cur.r) cur.q += ' ' + line;
    }
    const done = cur && cur.q && cur.r && (complete || false);
    if (done) push();
    const out = blocks.map(toQuestion).filter(Boolean);
    out.title = blocks.title || '';
    return out;
  };
  function toQuestion(b) {
    const q = unq(b.q); if (!q) return null;
    let type = b.type;
    const r = b.r;
    if (!type) type = b.choices.length >= 2 ? 'qcm' : /^(vrai|faux|v|f|true|false)\b/i.test(r) ? 'vf' : 'courte';
    if (/vrai|vf/.test(type) && !b.choices.length) return { type: 'vf', question: q, reponse: /^(vrai|v|true|oui)\b/i.test(r), explication: unq(b.e) };
    if (type === 'qcm' || b.choices.length >= 2) {
      if (b.choices.length < 2) return null;
      let idx = -1;
      const mm = /^([A-Da-d])\b/.exec(r); if (mm) idx = mm[1].toUpperCase().charCodeAt(0) - 65;
      if (idx < 0 || idx >= b.choices.length) { const n = b.choices.findIndex(c => c.toLowerCase() === r.toLowerCase()); idx = n >= 0 ? n : 0; }
      return { type: 'qcm', question: q, choix: b.choices.slice(0, 4), reponse: idx, explication: unq(b.e) };
    }
    const answers = r.split(/\s*[|;]\s*/).map(unq).filter(Boolean);
    if (!answers.length) return null;
    return { type: 'courte', question: q, reponses: answers.slice(0, 6), explication: unq(b.e) };
  }

  /* Fiche — deux grammaires lues par le même analyseur : l'ancienne (1.49 : À retenir, Les grandes idées, Mots-clés…) et la
     nouvelle (problématique, parties numérotées, tableaux, étapes, questions). Résultat :
       { title, resume, probleme, sections: [{ type, title, items, head? }], truncated, open }
     Chaque « ## » ouvre une section dont le type vient du titre (sheetHead) ; un chiffre romain donne TOUJOURS une partie
     (« I. L'essentiel… » n'est pas « À retenir ») et disparaît du titre : le numéro est recalculé au rendu. Lignes :
       - texte                     → { text }               (retenir, partie, etapes, astuce, et anciens idees, mots, exemples)
       > exemple                   → { ex }                 (dans une partie)
       = terme : définition        → { term, def }          (definitions, chiffres, references)
       - clé : valeur              → { date, text } (dates, formules) ou { term, def } (chiffres, references, definitions)
       | a | b | c                 → head puis { cells }    (comparer ; « | » final facultatif, ligne |---| ignorée)
       1. texte                    → { text }
       - erreur → vrai             → { faux, vrai }         (pieges ; sans flèche : { text })
       ? question | réponse        → { q, r }               (tester)
     Anciens marqueurs gardés : « + … » → section retenir, « ! … » → section pieges.
     partie, comparer et etapes se répètent ; les autres types fusionnent. « R: » et « Q: » ne sont lus qu'avant la première
     section. complete = false : la dernière section, en cours d'écriture, est aussi dans open (lecture progressive). */
  const SHEET_MAX = Object.freeze({ title: 200, resume: 600, probleme: 300, term: 120, text: 600, sections: 20, items: 16, cols: 4, rows: 10 });
  const SECTION_TYPES = [
    ['retenir', /retenir|absolument|essentiel/i], ['idees', /id[ée]es?|notions?|plan/i], ['definitions', /d[ée]fini/i],
    ['dates', /dates?|chronolog|rep[èe]res?/i], ['formules', /formule|chiffres?/i], ['mots', /mots?[- ]?cl[ée]s?|vocabulaire|lexique/i],
    ['astuce', /astuce|mn[ée]mo|m[ée]thode|conseil|souvenir/i], ['pieges', /pi[èe]ge|erreur|confusion/i], ['exemples', /exemple/i]
  ];
  const SHEET_REPEAT = new Set(['partie', 'comparer', 'etapes']);      // sections répétables, avec un titre propre
  const SHEET_PARTS = new Set(['partie', 'idees', 'exemples']);        // lignes { text } | { ex }
  const SHEET_KEYED = { dates: ['date', 'text'], formules: ['date', 'text'], chiffres: ['term', 'def'], references: ['term', 'def'], definitions: ['term', 'def'] };
  const SHEET_TYPES = new Set(['retenir', 'mots', 'astuce', 'pieges', 'tester', ...SHEET_REPEAT, ...SHEET_PARTS, ...Object.keys(SHEET_KEYED)]);
  /* guillemets retirés seulement s'ils entourent tout le texte (« A » et « B » reste entier) */
  const uq = t => { t = String(t || '').trim(); const m = /^(?:«\s*([^«»]*?)\s*»|"([^"]*)"|“([^“”]*)”)$/.exec(t); return m ? String(m[1] || m[2] || m[3] || '').trim() : t; };
  const bare = t => String(t || '').replace(/\*\*/g, '');
  /* une ligne, n unités UTF-16 au plus, sans paire de substitution tranchée ni « ** » orphelin (espaces insécables gardées) */
  function clip(t, n) {
    t = String(t === undefined || t === null ? '' : t).replace(/[ \t\r\n]+/g, ' ').trim();
    if (t.length > n) { t = t.slice(0, n - 1); if (/[\uD800-\uDBFF]$/.test(t)) t = t.slice(0, -1); t = t.trimEnd().replace(/([^*])\*$/, '$1') + '…'; }
    if ((t.match(/\*\*/g) || []).length % 2) { const i = t.lastIndexOf('**'); t = (t.slice(0, i) + t.slice(i + 2)).trim(); }
    return t;
  }
  /* « ## … » → { type, title } ; le chiffre romain se teste en premier */
  function sheetHead(raw) {
    const t = bare(uq(raw)).trim().replace(/^\d+\s*[.)]\s+/, ''); let m;
    if ((m = /^[IVX]+(?:\s*[.)]|\s+[-–—:](?=\s|$))\s*(.*)$/.exec(t))) return { type: 'partie', title: m[1].trim() };
    const after = re => { const x = /[:—–]\s*(.+)$/.exec(t); return (x ? x[1] : t.replace(re, '')).replace(/^\s*[:—–]\s*/, '').trim().replace(/^[a-zà-ÿ](?=[a-zà-ÿ’])/, c => c.toUpperCase()); };
    if (/^compar/i.test(t)) return { type: 'comparer', title: after(/^compar\S*\s*/i), label: t };
    if (/^[ée]tapes?(?![a-zà-ÿ])/i.test(t)) return { type: 'etapes', title: after(/^[ée]tapes?\s*/i) };
    if (/^se tester|^teste[rz]?(?![a-zà-ÿ])|auto-?[ée]valuation|^questions? (?:de|pour)/i.test(t)) return { type: 'tester', title: '' };
    if (/^chiffres?(?![a-zà-ÿ])/i.test(t)) return { type: 'chiffres', title: '' };   // avant « formules », dont l'ancien motif contient « chiffres »
    if (/^r[ée]f[ée]rences?|^jurisprudence/i.test(t)) return { type: 'references', title: '' };
    const f = SECTION_TYPES.find(([, re]) => re.test(t));
    return f ? { type: f[0], title: '' } : { type: 'partie', title: t };
  }
  /* « clé : valeur » : clé de 100 caractères au plus, gras éventuel autour de la clé retiré ; un tiret suivi d'un chiffre
     (« 1914 – 1918 : … ») appartient à la clé. null si la ligne n'a pas cette forme. */
  const KEY_RE1 = /^(.{1,100}?)\s*(?::|[—–](?!\s*\d))\s+(.+)$/, KEY_RE2 = /^(.{1,100}?)(?:\s*[—–]|\s-)\s+(.+)$/;
  function keyValue(v) {
    const t = v.replace(/^\*\*([^*]+?)\s*:\s*\*\*\s*/, '$1 : ');
    const m = KEY_RE1.exec(t) || KEY_RE2.exec(t); if (!m) return null;
    const k = uq(bare(m[1])), x = uq(m[2]); return k && x ? [k, x] : null;
  }
  /* un point mis à la forme de son type, champs bornés ; null s'il est vide */
  function boundItem(type, x, cols) {
    if (!x || typeof x !== 'object') return null;
    const T = v => clip(v, SHEET_MAX.text), K = v => clip(bare(v), SHEET_MAX.term);
    if (type === 'comparer') {
      const c = (Array.isArray(x.cells) ? x.cells : [x.text || '']).slice(0, cols).map(T); while (c.length < cols) c.push('');
      return c.some(Boolean) ? { cells: c } : null;
    }
    if (type === 'tester') { const q = T(x.q), r = T(x.r); return q && r ? { q, r } : null; }
    if (type === 'pieges' && T(x.faux) && T(x.vrai)) return { faux: T(x.faux), vrai: T(x.vrai) };
    if (SHEET_PARTS.has(type) && T(x.ex)) return { ex: T(x.ex) };
    const key = x.term || x.date || '', val = x.term ? x.def : x.date ? x.text : '';
    const kd = Object.prototype.hasOwnProperty.call(SHEET_KEYED, type) ? SHEET_KEYED[type] : null;
    if (kd && K(key) && T(val)) return { [kd[0]]: K(key), [kd[1]]: T(val) };
    const t = T(key ? '**' + bare(key) + '**' + (val ? ' : ' + val : '') : x.text || x.ex || [x.faux, x.vrai].filter(Boolean).join(' → '));
    return t ? { text: t } : null;
  }
  /* bornes communes à la réponse du modèle et à la relecture d'une séance (js/aifiche.js) ; open = section à garder même vide */
  function boundSheet(f, open) {
    const out = { title: clip(bare(f.title), SHEET_MAX.title), resume: clip(f.resume, SHEET_MAX.resume), probleme: clip(f.probleme, SHEET_MAX.probleme), sections: [], truncated: !!f.truncated, open: null };
    for (const s of f.sections || []) {
      if (out.sections.length >= SHEET_MAX.sections) break;
      if (!s || typeof s !== 'object') continue;
      let type = SHEET_TYPES.has(s.type) ? s.type : 'partie', title = s.title;
      const head = type === 'comparer' ? (Array.isArray(s.head) ? s.head : []).slice(0, SHEET_MAX.cols).map(c => clip(c, SHEET_MAX.term)) : null;
      if (head && head.length < 2 && s !== open) { type = 'partie'; title = s.label || 'Comparer' + (title ? ' : ' + title : ''); }   // « Comparer » sans tableau : une partie
      const items = (Array.isArray(s.items) ? s.items : []).map(x => boundItem(type, x, head ? head.length : 0)).filter(Boolean).slice(0, type === 'comparer' ? SHEET_MAX.rows : SHEET_MAX.items);
      if (!items.length && s !== open) continue;
      const sec = { type, title: SHEET_REPEAT.has(type) ? clip(bare(title), SHEET_MAX.title) || (type === 'partie' ? 'Partie' : '') : '', items };
      if (type === 'comparer') sec.head = head;
      out.sections.push(sec);
      if (s === open) out.open = sec;
    }
    return out;
  }
  const cellsOf = line => line.replace(/^\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map(c => uq(c.replace(/\\\|/g, '|')));
  function trapOf(v) {   // « erreur → vrai » : la flèche qui suit une fin de phrase l'emporte sur une flèche du texte
    const m = /^(.*?[.!?»…])\s*(?:→|⇒|=>|->)\s*(.+)$/.exec(v) || /^(.+?)\s*(?:→|⇒|=>|->)\s*(.+)$/.exec(v);
    return m ? { faux: uq(m[1]), vrai: uq(m[2]) } : { text: uq(v) };
  }
  function questionOf(v) {
    const m = /^(.+?)\s*\|\s*(.*)$/.exec(v) || /^(.+?)\s*(?:→|⇒|=>)\s*(.+)$/.exec(v) || /^(.+?\?)\s+(.+)$/.exec(v);
    return m ? { q: uq(m[1]), r: uq(m[2].replace(/\|\s*$/, '')) } : { q: uq(v.replace(/\|\s*$/, '')), r: '' };
  }
  parse.sheet = (text, complete) => {
    const f = { title: '', resume: '', probleme: '', sections: [] };
    let sec = null, host = null;   // host : section où un tableau s'est glissé, reprise à la ligne suivante
    const open = (type, title, label) => { sec = SHEET_REPEAT.has(type) ? null : f.sections.find(x => x.type === type) || null; if (!sec) { sec = { type, title: title || '', label: label || '', items: [] }; f.sections.push(sec); } host = null; return sec; };
    const lines = clean(text).split('\n');
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i].trim().replace(/[^\S\u00a0\u202f]{2,}/g, ' ').replace(/[\u00a0\u202f]{3,}/g, '\u00a0'); if (!line) continue;
      const last = !complete && i === lines.length - 1;   // ligne encore en cours d'écriture
      let m;
      if (!sec) {
        line = line.replace(/^\*\*([^*:]{1,14}?)\s*:\s*\*\*\s*/, '$1: ');
        if ((m = /^#\s+(.+)$/.exec(line)) && !f.title) { f.title = uq(bare(m[1])); continue; }
        if ((m = /^(?:R|Résumé|Resume)\s*:\s*(.+)$/i.exec(line))) { f.resume = uq(m[1]); continue; }
        if ((m = /^(?:Q|Question|Probl[ée]matique)\s*:\s*(.+)$/i.exec(line))) { f.probleme = uq(m[1]); continue; }
      }
      if ((m = /^##+\s*([^#\s].*)$/.exec(line))) { const h = sheetHead(m[1]); open(h.type, h.title, h.label); continue; }
      if (last || /^[-*_]{3,}$/.test(line)) continue;
      if (/^\|/.test(line) || (sec && sec.type === 'comparer' && line.includes('|') && !/^[-•*]\s/.test(line))) {
        if (/^[\s:|-]*-[\s:|-]*$/.test(line)) continue;   // |---|---|
        if (!sec || sec.type !== 'comparer') { const from = sec; open('comparer'); host = from; }
        const cells = cellsOf(line);
        if (!sec.head) sec.head = cells; else sec.items.push({ cells });
        continue;
      }
      if (host) { sec = host; host = null; }
      if ((m = /^=\s*(.+)$/.exec(line))) { const x = keyValue(m[1]); (sec || open('definitions')).items.push(x ? { term: x[0], def: x[1] } : { text: uq(m[1]) }); continue; }
      if ((m = /^\+\s*(.+)$/.exec(line))) { open('retenir').items.push({ text: uq(m[1]) }); continue; }
      if ((m = /^!\s*(.+)$/.exec(line))) { open('pieges').items.push(trapOf(m[1])); continue; }
      if ((m = /^\?\s*(.+)$/.exec(line))) { (sec && sec.type === 'tester' ? sec : open('tester')).items.push(questionOf(m[1])); continue; }
      if ((m = /^>\s*(.+)$/.exec(line))) { (sec || open('exemples')).items.push(sec && SHEET_PARTS.has(sec.type) ? { ex: uq(m[1]) } : { text: uq(m[1]) }); continue; }
      if (sec && sec.type === 'tester' && (m = /^(?:R|R[ée]ponse)\s*:\s*(.+)$/i.exec(line))) { const q = sec.items[sec.items.length - 1]; if (q && !q.r) q.r = uq(m[1]); continue; }
      if ((m = /^(?:[-•*](?!\*)|\d+[.)](?=\s)|(?=\*\*))\s*(.+)$/.exec(line))) {
        const s2 = sec || open('retenir'), v = uq(m[1]), x = Object.prototype.hasOwnProperty.call(SHEET_KEYED, s2.type) ? keyValue(v) : null;
        if (x) s2.items.push({ [SHEET_KEYED[s2.type][0]]: x[0], [SHEET_KEYED[s2.type][1]]: x[1] });
        else if (s2.type === 'mots' && v.includes(',')) v.split(/\s*,\s*/).map(uq).filter(Boolean).forEach(w => s2.items.push({ text: w }));
        else s2.items.push(s2.type === 'pieges' ? trapOf(v) : s2.type === 'tester' ? questionOf(v) : { text: v });
        continue;
      }
      if (sec && !sec.items.length && !/^[A-Z#=+!-]/.test(line)) sec.items.push({ text: uq(line) });
    }
    return boundSheet(f, complete ? null : sec);
  };
  parse.boundSheet = boundSheet;

  /* Correction — une ligne par faute : n | avant → apres | type | règle ; paragraphes : § A | type | terme ; OK = rien */
  parse.correct = text => {
    const c = {}, m = {};
    for (const raw of clean(text).split('\n')) {
      const line = raw.trim(); if (!line) continue;
      let x;
      if ((x = /^§\s*([A-Z])\s*\|\s*([a-z0-9]+)\s*(?:\|\s*(.*?))?\s*(?:\|\s*(.*))?$/i.exec(line))) { m[x[1].toUpperCase()] = { t: x[2].toLowerCase(), terme: unq(x[3] || ''), raison: unq(x[4] || '') }; continue; }
      if ((x = /^(\d+)\s*\|\s*(.+?)\s*(?:→|->|=>|⇒)\s*(.+?)\s*(?:\|\s*([a-z])\b)?\s*(?:\|\s*(.*))?$/.exec(line))) { (c[x[1]] || (c[x[1]] = [])).push([unq(x[2]), unq(x[3]), (x[4] || 'o').toLowerCase(), unq(x[5] || '')]); }
    }
    return { c, m };
  };

  /* Mise en forme — une ligne par paragraphe retenu : id | type | terme | raison */
  parse.style = text => {
    const out = [];
    for (const raw of clean(text).split('\n')) {
      const x = /^\[?([A-Za-z0-9_-]+)\]?\s*\|\s*([a-z0-9]+)\s*(?:\|\s*(.*?))?\s*(?:\|\s*(.*))?$/i.exec(raw.trim());
      if (x && !/^(id|identifiant)$/i.test(x[1])) out.push({ id: x[1], type: x[2].toLowerCase(), terme: unq(x[3] || ''), raison: unq(x[4] || '') });
    }
    return out;
  };

  /* 1.52 — Routage de Coco : « REPONDRE » ou « AGIR | corriger | embellir | modifier » (une ligne) */
  parse.route = (text, intents) => {
    const t = clean(text).trim().toLowerCase();
    const list = (intents && intents.length ? intents : ['corriger', 'embellir', 'modifier']).map(x => String(x).toLowerCase());
    if (!/\bagir\b/.test(t)) return { action: 'repondre' };
    const found = list.find(k => new RegExp('\\b' + k.replace(/[^a-zà-ÿ]/g, '') + '\\b').test(t.normalize('NFC')));
    return { action: found || list[list.length - 1] };
  };
  /* 1.52 — Édition par commandes : une commande par ligne ; « - », « • », numérotation et guillemets de bloc tolérés ;
     « RIEN » → aucune ligne. L'analyse fine (mot, arguments, identifiants) est faite par js/cocotools.js. */
  parse.edit = text => {
    const out = [];
    for (const raw of clean(text).split('\n')) {
      let line = raw.trim().replace(/^(?:[-•*]|\d+[.)])\s+/, '').replace(/^`+|`+$/g, '').trim();
      if (!line) continue;
      if (/^rien\.?$/i.test(line)) continue;
      out.push(line);
    }
    return out;
  };

  /* ---------------- consignes (courtes, un exemple) ---------------- */
  const STYLE_TYPES = 'definition (notion suivie de sa définition), arret (décision de justice), exemple, retenir (règle essentielle), controverse (débat), bilan (synthèse), drapeau (santé : signes de gravité), reflexe (santé : réflexe clinique), mnemo (moyen mnémotechnique), h1/h2/h3/h4 (titre de plan), li (élément de liste), quote (citation)';
  const LANG_NAMES = { fr: 'français', en: 'anglais', es: 'espagnol', de: 'allemand', it: 'italien', pt: 'portugais' };
  function correctSystem(mode, ctx, withStyle) {
    const level = ctx.level === 'leger' ? 'Seulement les fautes indiscutables (orthographe, accords, conjugaison) ; ignore ponctuation et majuscules.'
      : ctx.level === 'strict' ? 'Aussi la ponctuation, la typographie française (espace avant ; : ? !, guillemets « ») et les majuscules.'
        : 'Orthographe, accords, conjugaison, homophones (a/à, et/est, ce/se…), ponctuation courante.';
    return `Tu es AlixoAI, le correcteur d’Alixo. Tu relis des notes de cours d’un étudiant (droit, économie, commerce, médecine, STAPS)${ctx.lang && ctx.lang !== 'fr' && LANG_NAMES[ctx.lang] ? `, écrites en ${LANG_NAMES[ctx.lang]} : corrige dans cette langue, ne traduis rien` : ''}.
Entrée : des phrases numérotées « n| texte »${mode === 'live' ? ' ; certaines sont en cours de frappe (une phrase inachevée ou sans point n’est pas une faute)' : ''}.
${level}${ctx.rephrase ? ' Au plus une fois par paragraphe, tu peux proposer une phrase plus claire (type r, règle « Reformulation : … »).' : ''}
Ne touche jamais : abréviations (art., Cass., C. civ., al., n°), sigles, noms propres, mots latins ou étrangers, nombres, notes télégraphiques.
Réponds avec une ligne par faute, rien d’autre :
n | extrait fautif → extrait corrigé | type | règle en dix mots
« extrait fautif » est copié exactement du texte, le plus court possible. type : f faute de frappe, o orthographe, g grammaire ou accord, t ponctuation${ctx.rephrase ? ', r reformulation' : ''}.
Aucune faute : réponds OK.${withStyle ? `
Les lignes « § A : 1, 2 » désignent des paragraphes (phrases 1 et 2). Si un paragraphe est CLAIREMENT un type parmi ${STYLE_TYPES}, ajoute une ligne « § A | type | terme (definition seulement) ». Dans le doute, rien.` : ''}
Exemple d’entrée :
1| Le contrat et formé quand les partie sont d’accord.
2| L’arrêt Cass. civ. 1re du 3 mai 2000 est célèbre.
Exemple de réponse :
1 | et formé → est formé | g | Verbe être : on peut dire « était formé »
1 | les partie → les parties | g | Pluriel après « les »`;
  }
  const STYLE_SYSTEM = `Tu es AlixoAI. Tu aides un étudiant à structurer ses notes de cours (droit, économie, médecine, sciences humaines).
Entrée : des paragraphes, chacun précédé de son identifiant entre crochets.
Pour chaque paragraphe qui relève CLAIREMENT, en entier, d’un type parmi ${STYLE_TYPES}, écris une ligne :
identifiant | type | terme défini (definition seulement, sinon vide) | raison en trois mots
Un paragraphe ordinaire n’apparaît pas. Rien à proposer : réponds RIEN.
Exemple d’entrée :
[b12]
La prescription extinctive est l’extinction d’un droit par l’écoulement d’un délai pendant lequel son titulaire ne l’a pas exercé.
[b13]
On verra ensuite quelques illustrations tirées de la jurisprudence récente.
Exemple de réponse :
b12 | definition | La prescription extinctive | notion puis définition`;
  const kindLine = k => k === 'qcm' ? 'Toutes les questions sont des QCM.' : k === 'vf' ? 'Toutes les questions sont des affirmations vrai / faux.' : k === 'courte' ? 'Toutes les questions sont à réponse courte (un mot, un nom, une date, un chiffre, trois mots au plus).' : 'Mélange : surtout des QCM, quelques vrai / faux et réponses courtes.';
  const levelLine = l => l === 'facile' ? 'Niveau facile : les notions principales, formulées comme dans le cours.' : l === 'difficile' ? 'Niveau difficile : détails, exceptions, cas limites ; distracteurs plausibles.' : 'Niveau moyen : comprendre et distinguer les notions.';
  function quizSystem(ctx) {
    return `Tu es AlixoAI, un enseignant qui prépare un quiz de révision à partir des notes de cours d’un étudiant.
Entrée : des extraits du cours numérotés [1], [2]… Écris UNE question par extrait, dans l’ordre, uniquement sur ce que dit l’extrait.
${kindLine(ctx.kind)} ${levelLine(ctx.level)} Français soigné.
Format, exactement, une question = un bloc :
#1 qcm
Q: la question
A: proposition
B: proposition
C: proposition
D: proposition
R: B
E: explication en une phrase, tirée du cours

Vrai / faux : « #2 vf », Q: l’affirmation, R: vrai ou faux, E: … — sans propositions.
Réponse courte : « #3 courte », Q: la question, R: réponse attendue | variante acceptée, E: …
Exemple (extrait : « La prescription extinctive de droit commun est de cinq ans depuis la loi du 17 juin 2008. ») :
#1 qcm
Q: Quelle est la durée de la prescription extinctive de droit commun ?
A: Deux ans
B: Cinq ans
C: Dix ans
D: Trente ans
R: B
E: Depuis la loi du 17 juin 2008, le délai de droit commun est de cinq ans.`;
  }
  /* fiche de révision : version courte de la grammaire du Worker (ai/src/prompts.js, SHEET_SYSTEM_2), pour un petit modèle */
  const SHEET_SYSTEM = `Tu es AlixoAI, un enseignant qui rédige une fiche de révision à partir des notes de cours d’un étudiant.
Tout vient du cours : n’invente aucune notion, aucun chiffre, aucune date. Une idée courte par ligne. Français soigné.
Mets le mot important de chaque ligne en **gras**. Saute une section si le cours ne donne rien pour elle ; « Comparer » seulement si le cours oppose deux notions. Format, exactement, dans cet ordre :
# titre court
R: l’idée directrice du cours en une phrase
Q: la question à laquelle le cours répond
## À retenir
- 3 ou 4 lignes : l’essentiel
## I. titre de la première partie
- **notion** : explication en une phrase
> exemple donné par le cours
## II. titre de la partie suivante
- 2 à 5 lignes par partie
## Comparer : A et B
| Critère | A | B
| critère | pour A | pour B
## Définitions
= terme : définition du cours (2 à 6)
## Pièges
- l’erreur que l’on fait → ce qui est exact
## Se tester
? question précise | réponse courte
Exemple (cours sur la prescription) :
# La prescription extinctive
R: Un droit s’éteint quand son titulaire ne l’exerce pas pendant un certain délai.
Q: Quand est-il trop tard pour agir en justice ?
## À retenir
- Délai de **droit commun** : 5 ans depuis la loi du 17 juin 2008.
## I. Le cours du délai
- **Interruption** : un acte efface le temps écoulé.
> Une reconnaissance de dette.
## Définitions
= Délai butoir : limite maximale au-delà de laquelle l’action est fermée.
## Pièges
- La suspension remet le délai à zéro. → C’est l’**interruption** ; la suspension est une pause.
## Se tester
? Quel est le délai de droit commun ? | Cinq ans.`;
  /* 1.49 : Coco, la mascotte, répond aux questions de l'étudiant sur SON cours (panneau Alixo AI, js/coco.js) */
  const CHAT_SYSTEM = `Tu es Coco, la mascotte d’Alixo : tu aides un étudiant à comprendre SON cours, donné ci-dessous.
Réponds en français, court (3 à 8 lignes), avec des phrases simples, en le tutoyant. Appuie-toi d’abord sur le cours ; si le cours n’en parle pas, dis-le en une phrase puis réponds brièvement avec tes connaissances.
Mise en forme : **gras** pour les mots importants, listes avec « - ». Pas de titres, pas de tableaux.`;
  /* 1.52 : Coco décide s'il répond ou s'il modifie le document (js/cocotools.js) — sans le document, une ligne */
  function routeSystem(kindWord, intents) {
    const names = (intents && intents.length ? intents : ['corriger', 'embellir', 'modifier']);
    return `Tu es Coco, l’assistant d’Alixo. L’étudiant t’écrit à propos de son document ouvert (${kindWord || 'le document'}).
Décide s’il te demande de MODIFIER le document ou seulement de RÉPONDRE.
Réponds par UNE ligne, rien d’autre : REPONDRE — ou — AGIR | ${names.join(' | ')}
corriger : fautes d’orthographe ou de grammaire. embellir : encadrés, titres, mise en forme, « plus beau », « plus clair ». modifier : tout autre changement du contenu (ajouter, réécrire, supprimer, résumer, traduire, renommer).
Exemples : « c’est quoi la prescription ? » → REPONDRE · « corrige les fautes » → AGIR | corriger · « mets les définitions en encadré » → AGIR | embellir · « ajoute une conclusion » → AGIR | modifier`;
  }
  /* 1.52 : Coco modifie le document par commandes (registre fermé, js/cocotools.js) ; `commands` = liste des commandes et des
     types autorisés, générée depuis le registre ; `example` = entrée / réponse d'exemple propres au type de document */
  const EDIT_INTRO = {
    doc: ['les notes de cours d’un étudiant', 'les paragraphes du document, un par ligne : « id | type | texte ». « (long) » : paragraphe coupé, à ne pas réécrire.'],
    slides: ['la présentation d’un étudiant', 'les diapositives puis leurs éléments, un par ligne : « d2 | Titre | … » puis « d2.e1 | text | … ».'],
    sheet: ['le tableur d’un étudiant', 'les cases non vides, une par ligne : « A1 | contenu ». Une valeur qui commence par « = » est une formule.'],
    board: ['la planche (tableau blanc) d’un étudiant', 'les notes et textes de la planche, un par ligne : « n3 | note | texte ».'],
    quiz: ['le quiz d’un étudiant', 'les questions, une par ligne : « q2 | qcm | question | A ; B ; C ; D ».']
  };
  function editSystem(kind, commands, example) {
    const [what, input] = EDIT_INTRO[kind] || EDIT_INTRO.doc;
    return `Tu es Coco, l’assistant d’Alixo. Tu modifies ${what} selon sa demande, sans rien inventer.
Entrée : la demande, puis ${input}
${commands}
Rien à changer : RIEN
Règles : garde les termes du cours ; **gras** autorisé pour un mot important, aucune autre mise en forme ; pas de commentaire ; ne supprime que si on te le demande.
${example || ''}`.trim();
  }

  /* 1.55 : Coco crée un document à partir d'une demande (et, au besoin, d'un cours source) — mêmes commandes que l'édition,
     limitées à celles qui AJOUTENT (registre fermé, js/cocotools.js : describeCreate) ; `as` = doc | fiche | slides | sheet | board | quiz */
  const CREATE_WHAT = {
    doc: ['une séance (notes de cours structurées)', 'Une séance complète : titres de parties (h1, h2), paragraphes clairs, listes, encadrés (définitions, à retenir, exemples). 12 à 25 commandes.'],
    fiche: ['une fiche de révision', 'Une fiche de révision courte et visuelle, l’essentiel seulement : encadrés « À retenir » et « Définition », listes de points clés, pièges à éviter. 10 à 20 commandes.'],
    slides: ['une présentation (diaporama)', 'Une couverture, puis 5 à 9 diapositives à puces (3 à 5 lignes courtes chacune), une diapositive de section si le sujet a des parties, une conclusion.'],
    sheet: ['un tableur', 'Un tableau utile : en-têtes en ligne 1, 4 à 12 lignes de données, des formules quand c’est pertinent (=SOMME(B2:B8), =MOYENNE(…)).'],
    board: ['une planche (tableau blanc de notes)', 'Une carte mentale en notes courtes : 6 à 12 notes d’une ou deux lignes (notion : explication), un texte d’introduction si utile.'],
    quiz: ['un quiz de révision', '8 à 12 questions, surtout des QCM à quatre propositions avec une seule bonne réponse, quelques vrai / faux. Distracteurs plausibles.']
  };
  function createSystem(as, commands, example, withSource) {
    const [what, how] = CREATE_WHAT[as] || CREATE_WHAT.doc;
    return `Tu es Coco, l’assistant d’Alixo. Tu crées ${what} pour un étudiant, à partir de sa demande${withSource ? ' et du cours fourni : appuie-toi sur le cours, n’invente rien qui le contredise' : ''}.
${commands}
${how}
Règles : français soigné, contenu exact et utile pour réviser ; commence par TITRE ; une commande par ligne, dans l’ordre du document ; **gras** autorisé pour un mot important, aucune autre mise en forme ; pas de commentaire.
${example || ''}`.trim();
  }

  /* ---------------- exécution ---------------- */
  let seq = 0;
  async function engineChat(o) {
    const l = L(); if (!l) return { ok: false, status: 0, error: REASONS.unavailable };
    if (off) return { ok: false, status: 0, error: M('off') };
    return l.chat(o);   // ne lève jamais : { ok: false, status, error } en cas d'échec (modèle absent, moteur arrêté…)
  }
  /* `data` de chaque demande : ce que reçoit le Worker alixo-ai (ai/src/prompts.js) — le moteur local l'ignore */
  const oneLine = (t, max) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);
  const utf8 = t => new TextEncoder().encode(String(t || '')).length;
  async function run(task, payload, opts) {
    opts = opts || {}; payload = payload || {};
    const token = opts.token || ('ai' + (++seq));
    /* premier usage de l'IA en ligne : accord explicite (fenêtre de app.js) ; sans accord, le moteur local reste utilisé */
    const c = cloud();
    if (c && !off && c.pending()) await c.askConsent();
    return attempt(task, payload, opts, token, { waited: false, asked: false });
  }
  /* une demande, avec ses replis ; `st` borne les nouvelles tentatives (une attente après l'accord, une question) */
  async function attempt(task, payload, opts, token, st) {
    const c = cloud();
    try { return await dispatch(task, payload, opts, token); }
    catch (e) {
      const code = e && e.code;
      if (!c || !code || !c.isFallback(code)) throw e;
      if (code === 'consent_required' && c.consentFresh()) {
        /* l'accord vient d'être donné : le Worker peut encore l'ignorer pendant une minute. La fenêtre ne se rouvre
           pas : une nouvelle tentative après quelques secondes, puis le moteur local, sans message d'erreur. */
        if (!st.waited) {
          st.waited = true;
          await new Promise(r => setTimeout(r, c.CONSENT_RETRY_MS));
          if (opts.cancelled && opts.cancelled()) throw e;
          if (c.active() && L() === c) return attempt(task, payload, opts, token, st);
        }
        c.holdConsent();
        if (L() === c || !localInstalled()) { const w = new Error(c.MSG.overloaded); w.status = e.status || 0; w.code = 'overloaded'; throw w; }
        return dispatch(task, payload, opts, token);
      }
      /* accord absent côté serveur : la fenêtre de consentement se rouvre ; accepté → la demande repart en ligne */
      if (code === 'consent_required' && !st.asked && c.pending()) { st.asked = true; if (await c.askConsent() && c.active()) return attempt(task, payload, opts, token, st); }
      /* quota utilisé, budget atteint, service arrêté, accord, âge, compte écarté : la demande repart sur le moteur local
         s'il est déjà installé (budgets recalculés pour lui), avec un message non bloquant ; sinon l'erreur dit pourquoi */
      if (L() === c || !localInstalled()) throw e;
      /* refus explicite dans la fenêtre d'accord : son propre message vient d'être affiché, rien à ajouter */
      const msg = c.blocked() ? c.tellOnce() : code === 'consent_required' && st.asked ? '' : (e.message ? e.message + ' ' + c.TEXTS.fallback : '');
      if (msg && typeof toast === 'function') { try { toast(msg, { duration: 9000 }); } catch { /* interface */ } }
      return dispatch(task, payload, opts, token);
    }
  }
  async function dispatch(task, payload, opts, token) {
    const b = budget();
    if (task === 'ping') {
      /* en ligne : état du service et du quota (GET /v1/status), sans appel au modèle */
      if (isCloud()) { const r = await cloud().check(); return r.ok ? { ok: true } : { ok: false, error: r.error }; }
      /* 1.44 : essai local d'un jeton (charge le modèle si besoin : jusqu'à quelques dizaines de secondes) */
      const r = await engineChat({ task: 'ping', messages: [{ role: 'user', content: 'ok' }], maxTokens: 1, timeoutMs: 180000, token });
      return r.ok ? { ok: true } : { ok: false, error: r.error };
    }
    if (task === 'correct') return runCorrect(payload, opts, token, b);
    if (task === 'style') return runStyle(payload, opts, token, b);
    if (task === 'quiz') return runQuiz(payload, opts, token, b);
    if (task === 'sheet') return runSheet(payload, opts, token, b);
    if (task === 'chat') return runChat(payload, opts, token, b);
    if (task === 'route') return runRoute(payload, opts, token, b);
    if (task === 'edit') return runEdit(payload, opts, token, b);
    if (task === 'create') return runCreate(payload, opts, token, b);
    throw new Error('AlixoAI : tâche inconnue « ' + task + ' »');
  }
  /* délai de garde : processeur nettement plus lent que la carte graphique (et premier chargement du modèle compris) */
  const slow = ms => (tier() === 'cpu' ? ms * 2.5 : ms);
  const fail = r => { const e = new Error(r.error || 'AlixoAI n’a pas répondu'); e.status = r.status || 0; e.code = r.code || ''; return e; };

  /* correction : items [{ text }] (phrases), ctx { level, rephrase, lang, already }, styleBlocks { A: [indices] } */
  async function runCorrect(p, opts, token, b) {
    const items = p.items || [];
    const lines = items.map((it, i) => `${i + 1}| ${it.text}`);
    const withStyle = !!(p.styleBlocks && Object.keys(p.styleBlocks).length);
    if (withStyle) for (const [tag, idx] of Object.entries(p.styleBlocks)) lines.push(`§ ${tag} : ${idx.map(i => i + 1).join(', ')}`);
    let user = lines.join('\n');
    const ctx = p.ctx || {};
    if (ctx.already && ctx.already.length) user = `Déjà relevé (ne le répète pas) :\n${ctx.already.map(a => `« ${a.avant} » → « ${a.apres} »`).join('\n')}\n\nRelis chaque phrase une seconde fois, plus attentivement.\n\n${user}`;
    const maxTokens = Math.max(96, Math.min(p.mode === 'live' ? 700 : 1600, 60 + Math.round(user.length / 3)));
    const params = { level: ['leger', 'standard', 'strict'].includes(ctx.level) ? ctx.level : 'standard', lang: LANG_NAMES[ctx.lang] ? ctx.lang : 'fr', rephrase: !!ctx.rephrase, withStyle };
    const r = await engineChat({ task: 'correct', system: correctSystem(p.mode || 'full', ctx, withStyle), user, maxTokens, temperature: 0, timeoutMs: slow(p.mode === 'live' ? 60000 : 120000), token, data: { params, user } });
    if (!r.ok) throw fail(r);
    return Object.assign(parse.correct(r.raw), { tokIn: r.tokIn, tokOut: r.tokOut, model: r.model });
  }
  /* mise en forme : blocks [{ id, text }] → [{ id, type, terme, raison }] (par lots, progressif) */
  async function runStyle(p, opts, token, b) {
    const blocks = p.blocks || []; const out = [];
    for (let i = 0; i < blocks.length; i += b.style) {
      const lot = blocks.slice(i, i + b.style);
      const user = lot.map(x => `[${x.id}]\n${shortenTo(x.text, 900)}`).join('\n\n');
      const r = await engineChat({ task: 'style', system: STYLE_SYSTEM, user, maxTokens: 40 + lot.length * 30, temperature: 0, timeoutMs: slow(120000), token, data: { params: {}, user } });
      if (!r.ok) { if (out.length) break; throw fail(r); }
      const ids = new Set(lot.map(x => String(x.id)));
      for (const it of parse.style(r.raw)) if (ids.has(it.id)) { out.push(it); if (opts.onItem) opts.onItem(it, out.length - 1); }
      if (opts.onProgress) opts.onProgress(Math.min(blocks.length, i + b.style), blocks.length);
    }
    return out;
  }
  /* quiz : { title, text, n, kind, level } → { title, questions, tokIn, tokOut, partial } ; onItem(question, index) dès
     qu'une question est complète. Lots courts (le premier plus court encore), un extrait par question, lots enchaînés
     dans la même conversation. Pas de plafond d'usage : seul le contexte du moteur borne la conversation. */
  async function runQuiz(p, opts, token, b) {
    const n = Math.max(1, Math.min(30, +p.n || 10));
    const chunks = passages(p.text, n, b.chunk);
    if (!chunks.length) throw new Error('Le document est presque vide.');
    const ctx = { kind: p.kind || 'mix', level: p.level || 'moyen' };
    const system = quizSystem(ctx);
    const messages = [{ role: 'system', content: system }];
    const all = []; let title = '', tokIn = 0, tokOut = 0, model = '', lastErr = '', ci = 0, qn = 0;
    const seen = new Set();
    const normQ = t => String(t || '').toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, ' ').trim();
    while (all.length < n) {
      const k = Math.min(all.length ? b.batch : b.first, n - all.length);
      const lot = []; for (let i = 0; i < k; i++) lot.push(chunks[(ci++) % chunks.length]);
      const types = ctx.kind === 'mix' ? lot.map((_, i) => ((qn + i) % 4 === 1 ? 'vf' : (qn + i) % 4 === 3 ? 'courte' : 'qcm')) : lot.map(() => ctx.kind);
      const user = (all.length ? `Extraits suivants. Questions ${qn + 1} à ${qn + k}, différentes des précédentes.\n` : `Titre du cours : ${p.title || 'Sans titre'}\n`) +
        lot.map((c, i) => `[${i + 1}]${ctx.kind === 'mix' ? ` (${types[i]})` : ''}\n${c}`).join('\n\n') + `\n\nÉcris ${k} question${k > 1 ? 's' : ''}, numérotées #${qn + 1}${k > 1 ? ` à #${qn + k}` : ''}.`;
      const msgs = messages.concat([{ role: 'user', content: user }]);
      /* en ligne : un seul message par lot (pas de conversation suivie) ; les questions déjà posées sont rappelées pour ne pas
         être refaites — 30 intitulés de 120 caractères au plus */
      const asked = all.slice(-30).map(q => '- ' + oneLine(q.question, 120));
      const data = { params: { kind: ['qcm', 'vf', 'courte', 'mix'].includes(ctx.kind) ? ctx.kind : 'mix', level: ['facile', 'moyen', 'difficile'].includes(ctx.level) ? ctx.level : 'moyen' }, user: asked.length ? `${user}\n\nDéjà posées (ne les repose pas) :\n${asked.join('\n')}` : user };
      let delivered = 0;
      const deliver = (text, complete) => {
        const qs = parse.quiz(text, complete);
        if (qs.title && !title) title = qs.title;
        for (let i = delivered; i < qs.length; i++) {
          const q = qs[i]; const key = normQ(q.question);
          delivered = i + 1;
          if (!key || seen.has(key) || all.length >= n) continue;
          seen.add(key); all.push(q);
          if (opts.onItem) { try { opts.onItem(q, all.length - 1); } catch { /* interface */ } }
          if (opts.onProgress) { try { opts.onProgress(all.length, n); } catch { /* */ } }
        }
      };
      const r = await engineChat({ task: 'quiz', messages: msgs, maxTokens: 40 + k * (ctx.kind === 'qcm' || ctx.kind === 'mix' ? 150 : 90), temperature: 0.3, timeoutMs: slow(180000), token, quiet: true, onToken: t => deliver(t, false), data });
      if (!r.ok) { lastErr = r.error; if (r.status === 499) throw fail(r); if (all.length) break; throw fail(r); }
      const before = all.length;
      deliver(r.raw, true);
      tokIn += r.tokIn || 0; tokOut += r.tokOut || 0; model = r.model || model;
      if (all.length === before) { if (all.length) break; throw new Error('AlixoAI n’a pas renvoyé de question lisible — réessayez.'); }
      qn += k;
      // conversation suivie : la consigne et les lots précédents accompagnent le lot suivant (questions différentes)
      if (r.finish === 'stop' && !isCloud()) messages.push({ role: 'user', content: user }, { role: 'assistant', content: r.raw });
      else { messages.length = 1; }
      /* 1.44 : conversation plafonnée à la taille du contexte du moteur local (le lot suivant doit encore y tenir) */
      if (messages.reduce((n, m) => n + m.content.length, 0) > ctxChars() * 0.7 || messages.length > 9) messages.length = 1;
      if (opts.cancelled && opts.cancelled()) break;
    }
    if (!all.length) throw new Error(lastErr || 'AlixoAI n’a pas renvoyé de question — réessayez.');
    return { title: title || p.title || 'Quiz', questions: all, tokIn, tokOut, model, partial: all.length < n ? lastErr : '' };
  }
  /* fiche : { title, text } → { title, resume, probleme, sections, truncated, tokIn, tokOut, model } ; onHead({ title, resume,
     probleme }) dès que ces lignes sont écrites, onItem(section, index) dès qu'une section est close (la fiche se dessine
     section par section). En ligne, params.format = 2 demande la nouvelle grammaire ; un Worker plus ancien refuse ce
     paramètre (400 « bad_request ») : une seule relance sans lui, retenue jusqu'au rechargement de la page. */
  const SHEET_BYTES = 16500;      // tour user : octets UTF-8 au plus (plafond du Worker, consigne comprise : 20 000 puis 22 000)
  let sheetOldWorker = false;
  const cutBytes = (t, max) => { const u = new TextEncoder().encode(t); return u.length <= max ? t : new TextDecoder().decode(u.subarray(0, max)).replace(/\uFFFD+$/, '').trimEnd(); };
  async function runSheet(p, opts, token, b) {
    const text = shortenTo(p.text, b.sheet);
    const user = cutBytes(`Titre du cours : ${oneLine(p.title, 200) || 'Sans titre'}\n\n${text}`, SHEET_BYTES);
    let delivered = 0, headKey = '';
    const deliver = (f, all) => {
      const head = { title: f.title, resume: f.resume, probleme: f.probleme }, key = JSON.stringify(head);
      if (opts.onHead && f.title && key !== headKey) { headKey = key; try { opts.onHead(head); } catch { /* interface */ } }
      if (!opts.onItem) return;
      const done = all ? f.sections : f.sections.filter(x => x !== f.open);
      for (let i = delivered; i < done.length; i++) { delivered = i + 1; try { opts.onItem(done[i], i); } catch { /* interface */ } }
    };
    /* lignes entières seulement : ni titre ni résumé à moitié écrit */
    const onToken = t => { const i = t.lastIndexOf('\n'); if (i > 0) deliver(parse.sheet(t.slice(0, i + 1), false), false); };
    const ask = format => engineChat({ task: 'sheet', system: SHEET_SYSTEM, user, maxTokens: b.sheetTokens, temperature: 0.2, timeoutMs: slow(240000), token, quiet: true, onToken, data: { params: format ? { format } : {}, user } });
    const v2 = isCloud() && !sheetOldWorker;
    let r = await ask(v2 ? 2 : 0);
    if (!r.ok && v2 && r.status === 400 && r.code === 'bad_request') {
      r = await ask(0);
      if (r.ok) sheetOldWorker = true;   // le même refus sans format : la cause est ailleurs
    }
    if (!r.ok) throw fail(r);
    /* réponse coupée par la limite de longueur : la dernière ligne, inachevée, est retirée */
    const truncated = r.finish === 'length', raw = truncated ? r.raw.slice(0, r.raw.lastIndexOf('\n') + 1) : r.raw;
    const f = parse.sheet(raw, true);
    if (!f.sections.length) throw new Error('AlixoAI n’a pas renvoyé de fiche lisible — réessayez.');
    deliver(f, true);
    return { title: f.title || ('Fiche de révision — ' + (p.title || '')), resume: f.resume, probleme: f.probleme, sections: f.sections, truncated, tokIn: r.tokIn, tokOut: r.tokOut, model: r.model };
  }
  /* 1.49 — conversation avec Coco : { title, text, history, question } → { text, tokIn, tokOut, model } ; onText(texte cumulé)
     pendant la réponse. Le cours (coupé au budget) ouvre la conversation ; les échanges précédents suivent, les plus
     anciens oubliés d'abord quand le contexte du moteur ne suffit plus. */
  async function runChat(p, opts, token, b) {
    const docText = shortenTo(p.text, Math.min(b.chatDoc, Math.floor(ctxChars() * 0.5)));
    const question = String(p.question || '').trim();
    const messages = [{ role: 'system', content: CHAT_SYSTEM },
      { role: 'user', content: `Cours « ${p.title || 'Sans titre'} » :\n${docText}` },
      { role: 'assistant', content: 'J’ai lu le cours. Pose-moi tes questions.' }];
    const hist = (p.history || []).filter(m => m && m.content && (m.role === 'user' || m.role === 'assistant')).map(m => ({ role: m.role, content: String(m.content) }));
    const size = list => list.reduce((n, m) => n + m.content.length, 0);
    while (hist.length && size(messages) + size(hist) + question.length > ctxChars() * 0.8) hist.shift();   // on oublie les plus anciens
    messages.push(...hist, { role: 'user', content: question });
    /* en ligne : 12 échanges au plus, et l'ensemble sous le plafond d'entrée du Worker (octets UTF-8, consigne comprise) */
    const past = hist.filter(m => m.content.trim()).slice(-12);
    while (past.length && utf8(docText) + utf8(question) + past.reduce((n, m) => n + utf8(m.content), 0) > 17000) past.shift();
    const data = { params: {}, chat: { title: oneLine(p.title, 120) || 'Sans titre', doc: docText, history: past, question } };
    const r = await engineChat({ task: 'chat', messages, data, maxTokens: b.chat, temperature: 0.4, timeoutMs: slow(120000), token, quiet: true, onToken: t => { if (opts.onText) { try { opts.onText(clean(t)); } catch { /* interface */ } } } });
    if (!r.ok) throw fail(r);
    return { text: clean(r.raw).trim(), tokIn: r.tokIn, tokOut: r.tokOut, model: r.model };
  }
  /* 1.52 — routage : { question, kind (mot : « la séance »…), intents } → { action: 'repondre' | intention, raw } ; sans le document */
  const KINDS = ['doc', 'slides', 'sheet', 'board', 'quiz'];
  async function runRoute(p, opts, token, b) {
    const question = String(p.question || '').trim().slice(0, 600);
    /* le Worker attend le type du document (doc, slides…), pas le mot affiché (« la séance »…) */
    const words = (window.AlixoCocoTools && AlixoCocoTools.KIND_WORDS) || {};
    const kind = KINDS.includes(p.kind) ? p.kind : (KINDS.find(k => words[k] === p.kind) || 'doc');
    const intents = (p.intents || []).map(x => String(x).toLowerCase()).filter(x => ['corriger', 'embellir', 'modifier'].includes(x));
    const r = await engineChat({ task: 'route', system: routeSystem(p.kind, p.intents), user: question, maxTokens: b.route || 24, temperature: 0, timeoutMs: slow(60000), token, quiet: true, data: { params: intents.length ? { kind, intents } : { kind }, user: question } });
    if (!r.ok) throw fail(r);
    return Object.assign(parse.route(r.raw, p.intents), { raw: clean(r.raw).trim(), tokIn: r.tokIn, tokOut: r.tokOut });
  }
  /* 1.52 — édition : { instruction, kind, lines[], commands, example, part } → { lines[] (commandes brutes), raw } ;
     onToken(texte cumulé) pendant la réponse. part = { k, n } : lot k sur n (le modèle sait s'il voit la fin du document) */
  async function runEdit(p, opts, token, b) {
    const lines = (p.lines || []).map(String);
    const instruction = String(p.instruction || '').trim().slice(0, 600);
    const part = p.part && p.part.n > 1 ? `Partie ${p.part.k} / ${p.part.n} du document${p.part.k < p.part.n ? ' (la suite vient après : n’ajoute rien à la fin ici)' : ' (fin du document)'}${p.part.k > 1 ? ' ; les parties précédentes ont déjà été traitées, ne refais pas ce qui l’est déjà' : ''}.\n` : '';
    const user = `Demande : « ${instruction} »\n${part}${lines.join('\n')}`;
    const maxTokens = Math.max(60, Math.min(b.agentOut || 450, 60 + 40 * lines.length));
    /* Worker : première ligne = la demande (brute, sur une ligne), lignes suivantes = le plan du document ; il ajoute
       lui-même « Demande : « … » », la mention de partie, la liste des commandes et l'exemple */
    const pk = p.part && Number.isInteger(p.part.k) && Number.isInteger(p.part.n) && p.part.k >= 1 && p.part.k <= p.part.n && p.part.n <= 500 ? { k: p.part.k, n: p.part.n } : null;
    const data = { params: Object.assign({ kind: KINDS.includes(p.kind) ? p.kind : 'doc' }, pk ? { part: pk } : {}), user: `${oneLine(instruction, 600)}\n${lines.join('\n')}` };
    const r = await engineChat({ task: 'edit', data, system: editSystem(p.kind, p.commands || '', p.example || ''), user, maxTokens, temperature: 0, timeoutMs: slow(120000), token, quiet: true, onToken: t => { if (opts.onToken) { try { opts.onToken(clean(t)); } catch { /* interface */ } } } });
    if (!r.ok) throw fail(r);
    return { lines: parse.edit(r.raw), raw: clean(r.raw).trim(), tokIn: r.tokIn, tokOut: r.tokOut, model: r.model };
  }
  /* 1.55 — création : { as, prompt, commands, example, source?: { title, text } } → { lines[] (commandes brutes), raw } ;
     onToken(texte cumulé) pendant la réponse : js/cocotools.js applique les commandes au fur et à mesure */
  async function runCreate(p, opts, token, b) {
    const prompt = String(p.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 600);
    const src = p.source && String(p.source.text || '').trim() ? p.source : null;
    const srcText = src ? shortenTo(src.text, Math.min(b.createDoc || 4000, Math.floor(ctxChars() * 0.45))) : '';
    const user = `Demande : « ${prompt || 'un document de révision'} »${src ? `\n\nCours « ${String(src.title || 'Sans titre').slice(0, 120)} » :\n${srcText}` : ''}`;
    /* le processus du moteur (engine/llm-host.js) n'accepte que des tâches connues : la création voyage sous l'étiquette « edit »
       (même nature : des commandes du registre fermé) — l'étiquette ne sert qu'à cette liste blanche */
    /* Worker : première ligne = la demande ; avec un cours source, la suite = « Cours « titre » : » puis le cours */
    const srcOk = !!(src && srcText.trim());
    const data = { params: { as: ['doc', 'fiche', 'slides', 'sheet', 'board', 'quiz'].includes(p.as) ? p.as : 'doc', withSource: srcOk }, user: (prompt || 'un document de révision') + (srcOk ? `\nCours « ${oneLine(src.title, 120) || 'Sans titre'} » :\n${srcText}` : '') };
    const r = await engineChat({ task: 'create', data, system: createSystem(p.as, p.commands || '', p.example || '', !!src), user, maxTokens: b.create || 900, temperature: 0.4, timeoutMs: slow(300000), token, quiet: true, onToken: t => { if (opts.onToken) { try { opts.onToken(clean(t)); } catch { /* interface */ } } } });
    if (!r.ok) throw fail(r);
    return { lines: parse.edit(r.raw), raw: clean(r.raw).trim(), tokIn: r.tokIn, tokOut: r.tokOut, model: r.model, finish: r.finish };
  }
  /* les deux moteurs : une demande peut être passée de l'un à l'autre (repli) */
  function cancel(token) { for (const l of [cloud(), window.AlixoEngine]) if (l && l.cancel) l.cancel(token); }
  const newToken = () => 'ai' + (++seq);

  /* online() : les demandes partent en ligne (js/aicloud.js) — pour les mentions affichées par l'application */
  return { available, enabled, setEnabled, ready, state, tier, online: isCloud, budget, run, cancel, newToken, passages, parse, BUDGETS, ctxChars };
})();
