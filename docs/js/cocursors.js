/* ============================================================
   Alixo — Coco au travail (1.62, Alixo+) : js/cocursors.js
   Quand Coco modifie ou crée un document (séance, présentation, tableur, planche, quiz), un essaim de 6 à 8 curseurs de
   souris colorés (chacun sa couleur et son étiquette : « Coco », « Coco · rédaction », « Coco · mise en page »,
   « Coco · correcteur », « Coco · relecture », « Coco · idées », « Coco · sources », « Coco · plan ») apparaît dans la
   zone de travail et s'y active : les cibles réelles sont réparties entre eux (tournées larges) ; un curseur qui traite
   une cible prend l'étiquette de la nature du changement (« Coco · rédaction » : ajout ; « Coco » : texte modifié ;
   « Coco · mise en page » : type ou style seul ; « Coco · correcteur » : correction), file vers la marge gauche de
   l'élément (la pointe et l'étiquette ne couvrent pas le contenu), clique (onde) et le contenu ajouté apparaît en direct
   (balayage de gauche à droite) ; un élément modifié se teinte un instant de la couleur du curseur ; après le clic, le
   curseur se fait discret (.parked). Les curseurs sans cible se baladent (survol d'éléments, pauses, onde légère,
   sélection fictive dessinée DANS LE CALQUE) sans jamais rien modifier. Ils s'estompent ensemble à la fin.
   - Zone de travail : rectangle visible du conteneur du type (#docwrap moins les barres, #sh-grid moins ses en-têtes,
     #sl-strip + #sl-canvas, #bd-stage, #qz-list), croisé avec la fenêtre, moins #topbar / #tabbar / #toolbar et MOINS
     le panneau de Coco s'il est ouvert. Aucun curseur n'en sort (points visés bornés, calque découpé par clip-path) ;
     une cible hors de la zone y est amenée par show() (sauf défilement manuel de l'étudiant), sinon elle est révélée
     sans curseur ni onde.
   - 100 % visuel : js/cocotools.js appelle play({ kind, docId, why, added, changed, restyled, order }) juste après chaque
     commit (même tâche : le contenu ajouté est masqué avant d'être peint) ; aucune commande, consigne ni requête de plus.
   - Les éléments sont trouvés par la façade `edit` du type (el(id) → Element | null, show(id) : amener à l'écran sans
     sélection, focus ni historique) : AlixoApp.edit, AlixoSlides.edit, AlixoSheets.edit, AlixoBoard.edit, AlixoQuiz.edit.
   - Règles absolues sur le document : on ne touche jamais au texte ni au modèle ; seulement deux attributs (data-ccur =
     wait | in | hit | pop, data-ccur-c = couleur du curseur), jamais visibility / display ; un re-rendu pendant la séquence
     est rattrapé (MutationObserver sur la racine du type) ; flush() révèle tout d'un coup (frappe, clic, saisie, Échap
     y compris dans le panneau de Coco, onglet caché, autre document, arrêt, passage en mouvement réduit) ; filet : rien
     ne reste masqué plus de 4 s (les cibles ainsi révélées sont retirées des tournées) ; end() démasque aussi par
     référence d'élément et finit par un balayage de tous les [data-ccur].
   - Fluidité : une seule boucle requestAnimationFrame pour tous les curseurs, transforms seulement.
   - Plafonds : retard de plus de 2,5 s → durées divisées par deux ; plus de 12 tournées en attente → tout est révélé d'un
     coup (pulsation) ; file vide → l'essaim reste tant que Coco travaille (12 s au plus) puis s'estompe ; fin de la tâche
     de Coco (js/coco.js) → 3 s au plus, puis flush().
   - Mouvement réduit, téléphone (body.mobile), écran tactile sans survol (hover: none, pointer: coarse) : ni curseur ni
     masque, seulement la teinte « hit » pendant 1 s.
   - Réglage : Paramètres › IA › « Montrer Coco au travail » (state.settings.ai.cursors, app.js) ; décoché → stop().
   API : window.AlixoCocursors = { play, sync(docId), flush(ms?), stop() }.
   Chargé APRÈS cocotools.js et AVANT coco.js.
   ============================================================ */
'use strict';

window.AlixoCocursors = (() => {
  const LABEL = { add: 'Coco · rédaction', text: 'Coco', style: 'Coco · mise en page', fix: 'Coco · correcteur' };
  const PERSONAS = ['Coco', 'Coco · rédaction', 'Coco · mise en page', 'Coco · correcteur', 'Coco · relecture', 'Coco · idées', 'Coco · sources', 'Coco · plan'];
  const ROOTS = { doc: ['#blocks'], slides: ['#sl-canvas', '#sl-strip'], sheet: ['#sh-grid'], board: ['#bd-items'], quiz: ['#qz-list'] };
  /* conteneurs du document (zone de travail) et marges masquées par des barres collantes */
  const CLIPS = { doc: [['#docwrap', 'doc']], slides: [['#sl-strip'], ['#sl-canvas']], sheet: [['#sh-grid', 'grid']], board: [['#bd-stage']], quiz: [['#qz-list']] };
  const BARS = ['#topbar', '#tabbar', '#toolbar'];
  /* éléments survolés par les curseurs sans cible (lecture des rectangles seulement) */
  const POI = { doc: '#blocks > .block', slides: '#sl-canvas .sl-el, #sl-strip .sl-thumb', sheet: '#sh-grid td', board: '#bd-items > .bd-item', quiz: '#qz-list .qz-card' };
  const MODS = { doc: 'AlixoApp', slides: 'AlixoSlides', sheet: 'AlixoSheets', board: 'AlixoBoard', quiz: 'AlixoQuiz' };
  const MAX_ROUNDS = 12;     // tournées en attente au-delà desquelles tout est révélé d'un coup
  const LAG = 2500;          // retard (ms) au-delà duquel les durées sont divisées par deux
  const MASK_MAX = 4000;     // filet : rien ne reste masqué plus longtemps
  const HOLD = 700;          // file vide : délai avant que l'essaim s'estompe (relancé tant que Coco travaille)
  const IDLE_MAX = 12000;    // … 12 s au plus
  const HIT_MS = 1000;
  /* flèche de souris (pointe en 3,2) : SVG constant, aucune donnée */
  const ARROW = '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path d="M3 2v17.5l4.6-4.3 3 6.4 2.9-1.3-3-6.3h6.3Z"/></svg>';

  let S = null;              // séquence en cours : { docId, kind, edit, rounds, wait, revealed, userScrolled, pumping, mo, tick, rr, idleAt }
  let gen = 0;               // change à chaque flush / stop : les boucles en cours s'arrêtent
  let layer = null;
  let cursors = [];          // essaim : { i, el, tag, x, y, tone, persona, mv, busy }
  let hideTm = 0, flushTm = 0, raf = 0;
  const timers = new Set();  // minuteries de nettoyage des attributs (annulées par flush)

  /* ---------------- utilitaires ---------------- */
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const TOUCH_MQ = '(hover: none) and (pointer: coarse)';
  const mobile = () => document.body.classList.contains('mobile') || !!(window.matchMedia && matchMedia(TOUCH_MQ).matches);
  const curDocId = () => { const d = typeof doc === 'function' ? doc() : null; return d ? d.id : null; };
  const enabled = () => { const ai = typeof state !== 'undefined' && state && state.settings ? state.settings.ai : null; return !(ai && ai.cursors === false); };
  const cocoBusy = () => { const c = window.AlixoCoco && window.AlixoCoco.current; return !!(c && c.gen); };
  function facade(kind) { const m = window[MODS[kind]]; const e = m && m.edit; return e && typeof e.el === 'function' && typeof e.show === 'function' ? e : null; }
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const shown = el => { if (!el || el.hidden) return null; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null; const cs = getComputedStyle(el); return cs.visibility === 'hidden' || cs.display === 'none' ? null : r; };

  /* ---------------- zone de travail ----------------
     conteneur du type ∩ fenêtre, moins les barres du haut, moins le panneau de Coco (on garde le plus grand morceau) ;
     null si trop petite. Relevée au plus toutes les 50 ms. */
  let zc = null, zk = '', zt = -1;
  function zoneOf(kind) {
    const now = performance.now();
    if (zk === kind && now - zt < 50) return zc;
    zk = kind; zt = now; zc = computeZone(kind);
    return zc;
  }
  function computeZone(kind) {
    let z = null;
    for (const [sel, pad] of CLIPS[kind] || []) {
      const c = document.querySelector(sel); const r = shown(c); if (!r) continue;
      let top = r.top, left = r.left;
      if (pad === 'doc') top += Math.max(0, (parseFloat(getComputedStyle(c).paddingTop) || 0) - 22);   // barres du haut (editorTopInset)
      if (pad === 'grid') { top += 28; left += 40; }   // en-têtes collants de la grille
      const q = { left, top, right: r.right, bottom: r.bottom };
      z = z ? { left: Math.min(z.left, q.left), top: Math.min(z.top, q.top), right: Math.max(z.right, q.right), bottom: Math.max(z.bottom, q.bottom) } : q;
    }
    if (!z) return null;
    z = { left: Math.max(0, z.left), top: Math.max(0, z.top), right: Math.min(innerWidth, z.right), bottom: Math.min(innerHeight, z.bottom) };
    for (const sel of BARS) {
      const r = shown(document.querySelector(sel));
      if (r && r.top <= z.top + 2 && r.bottom > z.top && r.left < z.right && r.right > z.left) z.top = r.bottom;
    }
    const pr = shown(document.getElementById('cocopanel'));
    if (pr && pr.left < z.right && pr.right > z.left && pr.top < z.bottom && pr.bottom > z.top) {
      const G = 8;
      const parts = [
        { left: z.left, top: z.top, right: Math.min(z.right, pr.left - G), bottom: z.bottom },
        { left: Math.max(z.left, pr.right + G), top: z.top, right: z.right, bottom: z.bottom },
        { left: z.left, top: z.top, right: z.right, bottom: Math.min(z.bottom, pr.top - G) },
        { left: z.left, top: Math.max(z.top, pr.bottom + G), right: z.right, bottom: z.bottom }
      ];
      const area = q => Math.max(0, q.right - q.left) * Math.max(0, q.bottom - q.top);
      z = parts.reduce((a, b) => (area(b) > area(a) ? b : a));
    }
    return z.right - z.left >= 80 && z.bottom - z.top >= 60 ? z : null;
  }
  /* l'élément apparaît dans la zone (au moins 8 px dans chaque sens) */
  function inZone(el, z) {
    if (!z) return false;
    const r = el.getBoundingClientRect();
    return Math.min(r.bottom, z.bottom) - Math.max(r.top, z.top) >= 8 && Math.min(r.right, z.right) - Math.max(r.left, z.left) >= 8;
  }
  /* point borné à la zone : la flèche entière (24 px vers la droite et le bas) reste dedans */
  const inside = (p, z) => ({ x: clamp(p.x, z.left + 6, z.right - 26), y: clamp(p.y, z.top + 4, z.bottom - 26) });

  const sig = el => el.classList[0] || el.tagName;   // nature de l'élément (bloc, élément de diapositive, vignette…)
  function setMark(el, v, tone) { el.setAttribute('data-ccur', v); el.setAttribute('data-ccur-c', String(tone || 0)); }
  function clearMark(el, only) { if (only && el.getAttribute('data-ccur') !== only) return; el.removeAttribute('data-ccur'); el.removeAttribute('data-ccur-c'); }
  /* fin d'une animation (balayage, pulsation, teinte) : à animationend, sinon par minuterie */
  function endAfter(el, v, ms) {
    const done = () => { el.removeEventListener('animationend', onEnd); clearMark(el, v); };
    const onEnd = e => { if (e.target === el) done(); };
    el.addEventListener('animationend', onEnd);
    later(done, ms);
  }
  function hit(el, tone) {
    if (el.getAttribute('data-ccur') === 'in' || el.getAttribute('data-ccur') === 'pop') return;   // le balayage n'est pas interrompu
    clearMark(el); void el.offsetWidth;   // relance l'animation si l'élément était déjà teinté
    setMark(el, 'hit', tone);
    later(() => clearMark(el, 'hit'), HIT_MS + 50);   // pas d'animationend en mouvement réduit
  }

  /* ---------------- calque et curseurs ---------------- */
  function ensureLayer() {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div'); layer.id = 'ccur-layer'; layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    return layer;
  }
  /* le calque est découpé à la zone de travail : rien ne s'affiche sur le panneau de Coco ni sur les barres */
  let clipStr = '';
  function clipLayer(z) {
    if (!layer) return;
    const v = z ? `inset(${z.top.toFixed(0)}px ${(innerWidth - z.right).toFixed(0)}px ${(innerHeight - z.bottom).toFixed(0)}px ${z.left.toFixed(0)}px)` : 'inset(50%)';
    if (v !== clipStr || layer.style.clipPath !== v) { clipStr = v; layer.style.clipPath = v; }
  }
  function place(c) { c.el.style.transform = `translate3d(${(c.x - 3).toFixed(1)}px, ${(c.y - 2).toFixed(1)}px, 0)`; }
  function setLabel(c, label) { if (c.tag.textContent !== label) c.tag.textContent = label; }
  /* essaim : 6 curseurs, 8 si la zone est grande ; ils apparaissent le long du bord droit de la zone, en cascade */
  function spawn(z) {
    const n = (z.right - z.left) * (z.bottom - z.top) >= 520 * 420 ? 8 : 6;
    ensureLayer(); clipLayer(z);
    const out = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div'); el.className = 'ccur'; el.dataset.tone = String(i);
      el.style.setProperty('--ccur-d', (i * 70) + 'ms');
      el.innerHTML = ARROW;   // constante
      const tag = document.createElement('span'); tag.className = 'ccur-tag'; tag.textContent = PERSONAS[i]; el.appendChild(tag);
      const p = inside({ x: z.right - 40 - (i % 2) * 26, y: z.top + (i + 0.5) * (z.bottom - z.top) / n }, z);
      const c = { i, el, tag, x: p.x, y: p.y, tone: i, persona: PERSONAS[i], mv: null, busy: false };
      el.dataset.tag = 'l';
      place(c); layer.appendChild(el); out.push(c);
    }
    return out;
  }
  function fadeCursors() {
    for (const c of cursors) { const el = c.el; el.classList.add('out'); setTimeout(() => el.remove(), 420); if (c.mv) { const m = c.mv; c.mv = null; m.res(false); } }
    cursors = [];
  }
  function removeCursors() { for (const c of cursors) { c.el.remove(); if (c.mv) { const m = c.mv; c.mv = null; m.res(false); } } cursors = []; if (layer) layer.textContent = ''; }
  function ripple(c, soft) {
    const r = document.createElement('span'); r.className = soft ? 'ccur-ripple soft' : 'ccur-ripple'; r.dataset.tone = String(c.tone);
    r.style.left = c.x.toFixed(1) + 'px'; r.style.top = c.y.toFixed(1) + 'px';   // pas de transform : l'onde grandit par `scale`
    ensureLayer().appendChild(r);
    const rm = () => r.remove(); r.addEventListener('animationend', rm, { once: true }); setTimeout(rm, 450);
    c.el.classList.add('press'); setTimeout(() => c.el.classList.remove('press'), 150);
  }
  /* point visé : la marge gauche de l'élément, juste avant le début du contenu (la pointe ne couvre pas le texte),
     borné à la zone de travail */
  function aim(el, z) {
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return null;
    return inside({ x: r.left - 8, y: r.top + Math.min(14, r.height / 2) }, z);
  }
  /* étiquette : à gauche de la pointe s'il y a la place dans la zone, sinon au-dessus de l'élément ; en dernier recours
     (élément collé au coin haut gauche de la zone), à sa place par défaut sous la pointe */
  function placeTag(c, el, z) {
    const r = el.getBoundingClientRect(); const w = c.tag.offsetWidth || 120;
    const side = r.left - 14 - w >= z.left + 4 ? 'l' : r.top - 26 >= z.top + 4 ? 'u' : '';
    if ((c.el.dataset.tag || '') !== side) { if (side) c.el.dataset.tag = side; else delete c.el.dataset.tag; }
  }

  /* ---------------- une seule boucle d'animation ----------------
     chaque curseur a au plus un déplacement en cours (ease-out, cible relue à chaque image) ; un nouveau déplacement
     remplace le précédent (résolu à false) */
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0; let more = false;
    if (S) clipLayer(zoneOf(S.kind));
    for (const c of cursors) {
      const m = c.mv; if (!m) continue;
      if (m.token !== gen || !c.el.isConnected) { c.mv = null; m.res(false); continue; }
      const k = Math.min(1, (now - m.t0) / m.dur); const e = 1 - Math.pow(1 - k, 3);
      const p = m.target(); if (p) { m.tx = p.x; m.ty = p.y; }
      c.x = m.x0 + (m.tx - m.x0) * e; c.y = m.y0 + (m.ty - m.y0) * e; place(c);
      if (k >= 1) { c.mv = null; m.res(true); } else more = true;
    }
    if (more) kick();
  }
  function moveTo(c, target, dur, token) {
    if (c.mv) { const o = c.mv; c.mv = null; o.res(false); }
    return new Promise(res => { c.mv = { x0: c.x, y0: c.y, tx: c.x, ty: c.y, t0: performance.now(), dur, target, token, res }; kick(); });
  }

  /* ---------------- curseurs sans cible : promenade crédible ----------------
     survol d'éléments du document (lecture des rectangles seulement), pauses, parfois une onde légère ou une sélection
     fictive dessinée dans le calque ; jamais rien dans le document */
  function poi(kind, z) {
    const list = document.querySelectorAll(POI[kind] || '#__none'); if (!list.length) return null;
    for (let k = 0; k < 6; k++) { const el = list[Math.floor(Math.random() * list.length)]; if (el && el.getAttribute('data-ccur') !== 'wait' && inZone(el, z)) return el; }
    return null;
  }
  async function fakeSelect(c, el, z, token) {
    const r = el.getBoundingClientRect();
    const w = Math.min(rnd(60, 190), r.right - c.x - 6, z.right - 30 - c.x);
    if (w < 30) return;
    const s = document.createElement('span'); s.className = 'ccur-sel'; s.dataset.tone = String(c.tone);
    s.style.left = c.x.toFixed(1) + 'px'; s.style.top = (c.y - 3).toFixed(1) + 'px'; s.style.width = w.toFixed(0) + 'px';
    ensureLayer().appendChild(s);
    const rm = () => s.remove(); s.addEventListener('animationend', e => { if (e.animationName === 'ccur-sel-out') rm(); }); setTimeout(rm, 1300);
    const x0 = c.x, y0 = c.y;
    await moveTo(c, () => inside({ x: x0 + w, y: y0 }, z), 380, token);   // le curseur « glisse » sur la sélection
  }
  async function wander(s, c, token) {
    await sleep(120 + c.i * 90);
    while (S === s && token === gen && c.el.isConnected) {
      if (c.busy) { await sleep(150); continue; }
      const z = zoneOf(s.kind); if (!z) { await sleep(300); continue; }
      const el = poi(s.kind, z); let pt;
      if (el) { const r = el.getBoundingClientRect(); pt = { x: r.left + rnd(0.05, 0.7) * Math.min(r.width, 420), y: r.top + rnd(0.15, 0.85) * Math.min(r.height, 70) }; }
      else pt = { x: rnd(z.left, z.right), y: rnd(z.top, z.bottom) };
      setLabel(c, c.persona); c.el.classList.remove('parked');
      const p = inside(pt, z); const w = c.tag.offsetWidth || 120;
      const side = p.x - 8 - w >= z.left + 4 ? 'l' : '';
      if ((c.el.dataset.tag || '') !== side) { if (side) c.el.dataset.tag = side; else delete c.el.dataset.tag; }
      const dist = Math.hypot(p.x - c.x, p.y - c.y);
      const ok = await moveTo(c, () => { const zz = zoneOf(s.kind); return zz ? inside(pt, zz) : null; }, clamp(380 + dist * 0.9, 420, 1300), token);
      if (!ok || c.busy || S !== s || token !== gen) continue;
      const roll = Math.random();
      if (el && roll < 0.22) ripple(c, true);
      else if (el && roll < 0.42) await fakeSelect(c, el, z, token);
      if (c.busy || S !== s || token !== gen) continue;
      await sleep(rnd(250, 900));
    }
  }

  /* ---------------- séquence ---------------- */
  function begin(p, edit) {
    const s = { docId: p.docId, kind: p.kind, edit, rounds: [], wait: new Map(), revealed: new WeakSet(), userScrolled: false, pumping: false, mo: null, tick: 0, rr: 0, idleAt: 0 };
    if (window.MutationObserver) {
      s.mo = new MutationObserver(() => remask(s));
      for (const sel of ROOTS[p.kind] || []) { const root = document.querySelector(sel); if (root) s.mo.observe(root, { childList: true, subtree: true }); }
    }
    s.tick = setInterval(() => net(s), 400);
    const z = zoneOf(p.kind);
    if (cursors.length) removeCursors();   // essaim précédent encore en train de s'estomper
    cursors = z ? spawn(z) : [];
    return s;
  }
  function startSwarm(s) { const token = gen; for (const c of cursors) wander(s, c, token).catch(err => console.error(err)); }
  /* re-rendu pendant la séquence : le contenu pas encore révélé est masqué à nouveau (même nature d'élément seulement :
     un élément de diapositive qui n'est plus affiché et se retrouve dans sa vignette n'est pas re-masqué) */
  function remask(s) {
    if (S !== s) return;
    for (const [id, w] of s.wait) {
      const el = s.edit.el(id);
      if (!el || el.hasAttribute('data-ccur')) continue;
      if (sig(el) !== w.sig || s.revealed.has(el)) { s.wait.delete(id); continue; }
      setMark(el, 'wait', w.tone); w.el = el;
    }
  }
  /* démasque une cible en attente : l'élément affiché (el(id)) ET la référence gardée (élément remplacé entre-temps) */
  function unmask(s, id, w) {
    const el = s.edit.el(id); if (el) clearMark(el, 'wait');
    if (w && w.el && w.el !== el) clearMark(w.el, 'wait');
  }
  /* filet : rien ne reste masqué plus de 4 s ; les cibles ainsi révélées sortent des tournées (le curseur n'arrive pas
     sur du contenu déjà visible) */
  function net(s) {
    if (S !== s) return;
    const now = performance.now(); const gone = new Set();
    for (const [id, w] of s.wait) {
      if (now - w.at < MASK_MAX) continue;
      s.wait.delete(id); unmask(s, id, w); gone.add(id);
    }
    if (!gone.size) return;
    for (const r of s.rounds) r.items = r.items.filter(t => !(t.add && gone.has(t.id)));
    s.rounds = s.rounds.filter(r => r.items.length);
  }
  function enqueue(s, p) {
    const added = new Set(p.added || []); const restyled = new Set(p.restyled || []); const fix = p.why === 'corrige';
    const seen = new Set(); const targets = []; const now = performance.now();
    for (const id of p.order) {
      const el = s.edit.el(id); if (!el || seen.has(el)) continue;
      seen.add(el);
      const add = added.has(id) && !el.hasAttribute('data-ccur');
      targets.push({ id, add, label: fix ? LABEL.fix : added.has(id) ? LABEL.add : restyled.has(id) ? LABEL.style : LABEL.text });
      if (add) { setMark(el, 'wait', 0); s.wait.set(id, { at: now, sig: sig(el), tone: 0, el }); }
    }
    if (!targets.length) return;
    /* tournées : autant de cibles contiguës (dans l'ordre du document) que de curseurs, animées ensemble ; une tournée
       pas encore commencée est complétée par le lot suivant (plus de travail → plus de curseurs à l'œuvre) */
    const size = cursors.length || 6;
    let last = s.rounds[s.rounds.length - 1];
    for (const t of targets) {
      if (!last || last.fix !== fix || last.items.length >= size) { last = { fix, items: [], at: now }; s.rounds.push(last); }
      last.items.push(t);
    }
  }
  /* cible hors de la zone ou sans curseur : révélée directement, sans curseur ni onde */
  function direct(s, t, el) { reveal(s, t, el, 0); }
  async function step(s, t, c, speed, token) {
    let el = s.edit.el(t.id);
    if (!el) { const w = s.wait.get(t.id); s.wait.delete(t.id); unmask(s, t.id, w); return; }
    const z0 = zoneOf(s.kind);
    if (!c || !z0 || (s.userScrolled && !inZone(el, z0))) { direct(s, t, el); return; }
    c.busy = true;
    try {
      setLabel(c, t.label); c.el.classList.remove('parked'); c.el.classList.add('work');
      placeTag(c, el, z0);
      const p0 = aim(el, z0);
      const dist = p0 ? Math.hypot(p0.x - c.x, p0.y - c.y) : 0;
      const dur = Math.max(250, Math.min(450, 250 + dist * 0.3)) * speed + (t.scrolled ? 220 * speed : 0);
      await moveTo(c, () => { if (!el.isConnected) el = s.edit.el(t.id) || el; const z = zoneOf(s.kind); return el.isConnected && z ? aim(el, z) : null; }, dur, token);
      if (token !== gen || S !== s) return;
      if (!el.isConnected) el = s.edit.el(t.id);
      if (!el) { const w = s.wait.get(t.id); s.wait.delete(t.id); unmask(s, t.id, w); return; }
      const z = zoneOf(s.kind);
      if (!inZone(el, z)) { direct(s, t, el); return; }   // sous le panneau, défilé ailleurs : pas d'onde hors de la zone
      placeTag(c, el, z);   // l'élément a pu bouger (défilement) : l'étiquette reste hors du contenu
      ripple(c);
      await sleep(110 * speed);
      if (token !== gen || S !== s) return;
      if (!el.isConnected) el = s.edit.el(t.id);
      if (el) reveal(s, t, el, c.tone);
      c.el.classList.add('parked');   // après le clic : discret, le contenu reste lisible
      await sleep(150 * speed);
    } finally { c.busy = false; c.el.classList.remove('work'); }
  }
  function reveal(s, t, el, tone) {
    const w = s.wait.get(t.id);
    if (t.add && w && el.getAttribute('data-ccur') === 'wait') {
      s.wait.delete(t.id); s.revealed.add(el);
      if (w.el && w.el !== el) clearMark(w.el, 'wait');
      setMark(el, 'in', tone); endAfter(el, 'in', 650);
    } else {
      s.wait.delete(t.id); unmask(s, t.id, w);
      if (el.getAttribute('data-ccur') === 'wait') clearMark(el);
      hit(el, tone);
    }
  }
  /* trop de retard : tout ce qui attend apparaît d'un coup, avec une pulsation */
  function burst(s) {
    for (const r of s.rounds) {
      r.items.forEach((t, i) => {
        const w = s.wait.get(t.id); const tone = cursors.length ? i % cursors.length : 0;
        const el = s.edit.el(t.id); if (!el) { s.wait.delete(t.id); unmask(s, t.id, w); return; }
        if (t.add && w) { s.wait.delete(t.id); unmask(s, t.id, w); s.revealed.add(el); clearMark(el); setMark(el, 'pop', tone); endAfter(el, 'pop', 750); } else hit(el, tone);
      });
    }
    s.rounds = [];
  }
  async function pump() {
    const s = S; if (!s || s.pumping) return;
    s.pumping = true; clearTimeout(hideTm); s.idleAt = 0; const token = gen;
    try {
      while (S === s && token === gen && s.rounds.length) {
        if (curDocId() !== s.docId) { stop(); return; }
        if (s.rounds.length > MAX_ROUNDS) { burst(s); break; }
        const round = s.rounds.shift();
        const speed = performance.now() - round.at > LAG ? 0.5 : 1;
        /* la première cible hors de la zone de travail y est amenée (sauf si l'étudiant a fait défiler lui-même : step()
           la révèle alors directement) */
        const z = zoneOf(s.kind);
        if (!s.userScrolled && z) {
          const first = round.items.find(t => { const el = s.edit.el(t.id); return el && !inZone(el, z); });
          if (first) { try { s.edit.show(first.id); } catch (err) { console.error(err); } round.items.forEach(t => { t.scrolled = true; }); zt = -1; }
        }
        /* répartition entre les curseurs (à tour de rôle d'une tournée à l'autre) */
        const n = cursors.length;
        round.items.forEach((t, i) => { t.c = n ? cursors[(s.rr + i) % n] : null; const w = s.wait.get(t.id); if (w && t.c) w.tone = t.c.tone; });
        s.rr = n ? (s.rr + round.items.length) % n : 0;
        await Promise.all(round.items.map((t, i) => sleep(i * 70 * speed).then(() => (token === gen && S === s ? step(s, t, t.c, speed, token) : null))));
      }
    } catch (err) {
      console.error(err); s.pumping = false; flush(); return;
    } finally { s.pumping = false; }
    if (S === s && token === gen) { if (s.rounds.length) pump(); else idle(s); }
  }
  /* file vide : l'essaim reste tant que Coco travaille (12 s au plus), puis s'estompe */
  function idle(s) {
    clearTimeout(hideTm);
    if (!s.idleAt) s.idleAt = performance.now();
    hideTm = setTimeout(() => {
      if (S !== s || s.rounds.length || s.pumping) return;
      if (cocoBusy() && performance.now() - s.idleAt < IDLE_MAX) { idle(s); return; }
      end(s); fadeCursors();
    }, HOLD);
  }
  function end(s) {
    if (s.mo) s.mo.disconnect();
    clearInterval(s.tick);
    for (const [id, w] of s.wait) unmask(s, id, w);
    s.wait.clear(); s.rounds = [];
    if (S === s) S = null;
    /* balayage final : rien ne reste masqué ; les animations en cours (balayage, teinte) finissent puis sont retirées */
    document.querySelectorAll('[data-ccur]').forEach(el => {
      const v = el.getAttribute('data-ccur');
      if (v === 'wait') clearMark(el); else later(() => clearMark(el, v), HIT_MS + 100);
    });
  }
  /* mouvement réduit, téléphone, écran tactile : seulement la teinte, 1 s */
  function simple(p, edit) {
    const seen = new Set();
    for (const id of p.order) { const el = edit.el(id); if (el && !seen.has(el)) { seen.add(el); hit(el, 0); } }
  }

  /* ---------------- API ---------------- */
  function play(p) {
    try {
      if (!p || !Array.isArray(p.order) || !p.order.length || !enabled() || document.hidden) return;
      const edit = facade(p.kind); if (!edit || !p.docId || p.docId !== curDocId()) return;
      clearTimeout(flushTm); flushTm = 0;
      if (reduced() || mobile()) { simple(p, edit); return; }
      if (S && (S.docId !== p.docId || S.kind !== p.kind)) stop();
      let fresh = false;
      if (!S) { S = begin(p, edit); fresh = true; }
      clearTimeout(hideTm);
      enqueue(S, p);
      if (fresh) startSwarm(S);
      pump();   // rend la main tout de suite (la boucle avance par images et minuteries)
    } catch (err) { console.error(err); flush(); }
  }
  /* tout révéler d'un coup ; flush(ms) : laisser ms au plus aux curseurs pour finir */
  function flush(ms) {
    if (ms > 0) {
      if (!S) return;
      clearTimeout(flushTm); flushTm = setTimeout(() => { flushTm = 0; flush(); }, ms);
      return;
    }
    clearTimeout(flushTm); flushTm = 0; clearTimeout(hideTm);
    const had = !!S || cursors.length > 0;
    gen++;
    if (S) end(S);
    for (const t of timers) clearTimeout(t); timers.clear();
    document.querySelectorAll('[data-ccur]').forEach(el => clearMark(el));
    if (had) fadeCursors();
  }
  function stop() { flush(); removeCursors(); }
  /* un autre document s'affiche (js/coco.js) */
  function sync(docId) { if (S && S.docId !== docId) stop(); }
  const active = () => !!S || cursors.length > 0 || timers.size > 0;

  /* l'étudiant reprend la main : tout apparaît (hors panneau de Coco, où il peut écrire pendant que Coco travaille) */
  const inPanel = e => { const t = e.target; return t instanceof Element && !!t.closest('#cocopanel'); };
  for (const type of ['keydown', 'pointerdown', 'input', 'beforeinput']) {
    document.addEventListener(type, e => { if (e.isTrusted && active() && !inPanel(e)) flush(); }, { capture: true, passive: true });
  }
  /* Échap, y compris dans le panneau de Coco : tout apparaît */
  document.addEventListener('keydown', e => { if (e.isTrusted && e.key === 'Escape' && active() && inPanel(e)) flush(); }, { capture: true, passive: true });
  /* passage en mouvement réduit (ou en écran tactile) pendant une séquence : tout apparaît */
  if (window.matchMedia) {
    for (const q of ['(prefers-reduced-motion: reduce)', TOUCH_MQ]) {
      const mq = matchMedia(q); const onMq = () => { if (mq.matches && active()) flush(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
    }
  }
  for (const type of ['wheel', 'touchmove']) document.addEventListener(type, e => { if (S && e.isTrusted && !inPanel(e)) S.userScrolled = true; }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && active()) flush(); });
  window.addEventListener('beforeprint', () => { if (active()) flush(); });

  return { play, sync, flush, stop };
})();
