/* ============================================================
   Fiches structurées (1.64.0) : fiche d'arrêt, cas pratique, fiches Santé / Commerce / STAPS — un seul gabarit.
   b = { id, type: 'juris' | 'fiche', fk?, fields: { ref: 'HTML', <clé>: 'HTML' }, parts?: [[clé, libellé], …] }
   - b.parts ABSENT : les parties par défaut de la fiche (ficheDef(b).fields, app.js) — une fiche enregistrée avant la 1.64
     s'affiche donc dans le nouveau gabarit sans migration ;
   - b.parts présent : la liste ordonnée complète des parties (créée au premier renommage, à la première suppression ou au
     premier ajout). Une partie ajoutée a une clé « p… » ; son contenu est dans b.fields[clé].
   - def.duo (cas pratique) : deux champs (majeure, mineure) regroupés sous une seule partie « Raisonnement » (deux cartes).
   Double-clic sur un libellé (ou F2, ou « … » › Renommer une partie) : renommer ; Retour arrière dans un contenu vide :
   supprimer la partie ; « … » › Ajouter une partie : ligne de saisie du nom. Une fiche est toujours affichée en entier
   (pas de repli : l'écran, l'impression et les exports montrent la même chose).
   Global : AlixoFicheBlock (AlixoFiche est déjà la fiche de révision IA, js/aifiche.js).
   Chargé AVANT app.js (blockHTML est appelé dès le premier rendu) : les globales d'app.js (ficheDef, getBlock, touch,
   renderBlocks…) ne sont lues qu'au moment des appels.
   ============================================================ */
'use strict';

window.AlixoFicheBlock = (() => {
  const MAX_PARTS = 40, MAX_LABEL = 40;
  const KEY_RE = /^[\w-]{1,40}$/;
  const PH_PART = 'Contenu de la partie';
  const escA = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const okKey = k => typeof k === 'string' && KEY_RE.test(k) && !(k in Object.prototype) && k !== 'ref';
  const isRO = () => typeof readOnly !== 'undefined' && !!readOnly;
  /* libellé saisi → texte nu : LE filtre de l'assainisseur (AlixoSanitize.label, js/sanitize.js, chargé après ce fichier et lu
     à l'appel) — un seul filtre pour la saisie et pour ce qui est reçu : ce que l'on voit est ce qui est enregistré et partagé
     (ni caractère de contrôle, ni marque de sens d'écriture ; l'apostrophe droite devient typographique ; 40 caractères) */
  const cleanLabel = v => AlixoSanitize.label(v == null ? '' : v);

  const ICO = {
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  /* ---------------- état local : ajout en cours ---------------- */
  try { localStorage.removeItem('alixo.ficheFold'); } catch { /* stockage indisponible : rien à retirer */ }   // état de repli des premières préversions 1.64 : plus lu ni écrit
  let adding = null;   // { id: bloc dont la ligne « ajouter une partie » est affichée, name: nom en cours de saisie }

  /* ---------------- modèle ---------------- */
  const defOf = b => (typeof ficheDef === 'function' ? ficheDef(b) : { name: 'Fiche', ico: 'clipboard', color: '#8c4351', head: '', fields: [] });
  const duoOf = def => (def && isObj(def.duo) && okKey(def.duo.k) && Array.isArray(def.duo.keys) ? def.duo : null);
  /* parties par défaut : les champs de la fiche, ceux d'un duo regroupés à la place du premier */
  function defaultParts(def) {
    const duo = duoOf(def), out = [];
    let done = false;
    for (const [k, lab] of def.fields || []) {
      if (duo && duo.keys.includes(k)) { if (!done) { done = true; out.push({ k: duo.k, lab: duo.label, base: true, duo }); } continue; }
      out.push({ k, lab, base: true });
    }
    return out;
  }
  /* parties affichées : [{ k, lab, base, duo? }] — jamais deux fois la même clé, jamais une clé héritée d'Object.prototype */
  function parts(b) {
    const def = defOf(b), defs = defaultParts(def);
    if (!b || !Array.isArray(b.parts)) return defs;
    const duo = duoOf(def), byKey = new Map(defs.map(p => [p.k, p])), seen = new Set(), out = [];
    for (const p of b.parts.slice(0, MAX_PARTS)) {
      if (!Array.isArray(p) || !okKey(p[0]) || seen.has(p[0])) continue;
      if (duo && duo.keys.includes(p[0])) continue;   // un champ du duo n'est jamais une partie à lui seul (il aurait deux zones de saisie)
      seen.add(p[0]);
      const d = byKey.get(p[0]), lab = cleanLabel(p[1]);
      out.push(d ? Object.assign({}, d, { lab: lab || d.lab }) : { k: p[0], lab: lab || 'Partie', base: false });
    }
    return out;
  }
  /* clés de champs (hors « ref ») d'une partie, puis de toute la fiche, dans l'ordre d'affichage */
  const keysOf = p => (p.duo ? p.duo.keys.slice() : [p.k]);
  const fieldKeys = b => parts(b).flatMap(keysOf);
  /* liste à plat pour les exports : [{ k, lab }] — duo développé (Majeure, Mineure), renommages et parties ajoutées compris */
  function rows(b) {
    const def = defOf(b), labs = new Map((def.fields || []).map(([k, lab]) => [k, lab]));
    return parts(b).flatMap(p => (p.duo ? p.duo.keys.map(k => ({ k, lab: labs.get(k) || k })) : [{ k: p.k, lab: p.lab }]));
  }
  /* b.parts écrit dans le bloc (avant une modification de la liste) */
  function materialize(b) { b.parts = parts(b).map(p => [p.k, p.lab]); return b.parts; }

  /* ---------------- rendu ---------------- */
  /* o.readOnly : séance partagée en lecture seule — aucun outil */
  function blockHTML(b, o = {}) {
    const ro = !!o.readOnly;
    const def = defOf(b), f = isObj(b.fields) ? b.fields : {};
    const val = k => (own(f, k) && typeof f[k] === 'string' ? f[k] : '');
    const al = k => (typeof falStyle === 'function' ? falStyle(b, k) : '');
    const phOf = k => (isObj(def.ph) && own(def.ph, k) ? def.ph[k] : '');
    const field = (cls, k, ph) => `<div class="${cls}${val(k) ? '' : ' is-blank'}" data-f="${escA(k)}"${ph ? ` data-ph="${escA(ph)}"` : ''}${al(k)}>${val(k) || '<br>'}</div>`;
    const icon = n => (window.AlixoIcons ? AlixoIcons.svg(n) : '');
    const hex = /^#[0-9a-f]{6}$/i.test(def.color || '') ? def.color : '#8c4351';
    const dark = /^#[0-9a-f]{6}$/i.test(def.dark || '') ? def.dark : (typeof lightenForDark === 'function' ? lightenForDark(hex) : hex);
    const text = window.AlixoTimeline && typeof AlixoTimeline.readable === 'function' ? (AlixoTimeline.readable(hex, 'light') || hex) : hex;   // libellés : au moins 4,5:1 sur la feuille claire
    /* recommandation : année ancienne signalée ; minuteur de la fiche (app.js › clic sur .jtimer) */
    const old = (def.fields || []).find(([k]) => k === 'annee');
    const year = old && val('annee') ? parseInt(String(val('annee')).replace(/<[^>]*>/g, ''), 10) : 0;
    const badge = year && new Date().getFullYear() - year >= 5 ? '<span class="jbadge" contenteditable="false" title="Recommandation de plus de 5 ans : vérifier qu’elle est toujours en vigueur">ancienne</span>' : '';
    const mins = def.timer ? Math.round(def.timer / 60) : 0;
    const timer = def.timer ? `<button class="jtimer" contenteditable="false" data-tstart="${escA(def.timer)}" type="button" title="Lancer un compte à rebours de ${mins} min" aria-label="Lancer un compte à rebours de ${mins} min">${icon('hourglass')}<span>${mins} min</span></button>` : '';
    const labAttr = p => (ro ? '' : ` tabindex="0" role="button" aria-label="Renommer la partie ${escA(p.lab)}" title="Double-clic ou F2 : renommer · Retour arrière dans une partie vide : la supprimer"`);
    const row = p => {
      if (p.duo) {
        const d = p.duo, labs = new Map((def.fields || []).map(([k, lab]) => [k, lab]));
        const card = k => `<div class="jcard"><div class="jcard-head" contenteditable="false"><b>${escA(labs.get(k) || k)}</b>${isObj(d.hints) && own(d.hints, k) ? `<span>${escA(d.hints[k])}</span>` : ''}</div>${field('jval', k, phOf(k))}</div>`;
        return `<div class="jrow jduo" data-k="${escA(p.k)}"><div class="jduo-head" contenteditable="false"><span class="jlabel"${labAttr(p)}>${escA(p.lab)}</span>${d.hint ? `<span class="jhint">${escA(d.hint)}</span>` : ''}</div><div class="jduo-grid">${d.keys.map(card).join('')}</div></div>`;
      }
      return `<div class="jrow" data-k="${escA(p.k)}"><div class="jlabel" contenteditable="false"${labAttr(p)}>${escA(p.lab)}</div>${field('jval', p.k, p.base ? phOf(p.k) : PH_PART)}</div>`;
    };
    const addRow = !ro && adding && adding.id === b.id
      ? `<div class="jrow jadd" contenteditable="false"><div class="jadd-nm"><input class="jadd-name" type="text" maxlength="${MAX_LABEL}" placeholder="Nom de la partie" aria-label="Nom de la partie" autocomplete="off" spellcheck="false" enterkeyhint="done" value="${escA(adding.name || '')}"></div><div class="jadd-rest"><p>Donne un nom à la partie, puis valide avec Entrée.</p><button class="jbtn" type="button" data-jact="addx" title="Annuler l’ajout" aria-label="Annuler l’ajout">${ICO.x}</button></div></div>`
      : '';
    return `<div class="block ${b.type === 'juris' ? 'juris' : 'fiche juris'}" data-id="${escA(b.id)}"${b.type === 'fiche' ? ` data-fk="${escA(b.fk || 'patho')}"` : ''} style="--fc:${hex}; --fcd:${dark}; --fct:${text}">`
      + `<div class="juris-head${ro ? ' is-ro' : ''}"><span class="jico" contenteditable="false">${icon(def.ico)}</span>`
      + `<div class="jtitles"><span class="jkind" contenteditable="false">${escA(def.name)}</span>${field('jref', 'ref', def.head)}</div>${badge}${timer}`
      + (ro ? '' : `<button class="jbtn jmore" type="button" contenteditable="false" data-jact="more" aria-haspopup="menu" aria-expanded="false" title="Actions de la fiche (Maj+F10)" aria-label="Actions de la fiche">${ICO.more}</button>`)
      + `</div><div class="juris-grid">${parts(b).map(row).join('')}${addRow}</div></div>`;
  }

  /* ---------------- écran → modèle ---------------- */
  /* relit les champs présents à l'écran (saisie en cours) */
  function pull(b, el) {
    if (!b || !el) return;
    const c = typeof cleanHTML === 'function' ? cleanHTML : (h => String(h || '').replace(/​/g, '').replace(/(<br\s*\/?>)+\s*$/i, ''));
    if (!isObj(b.fields)) b.fields = {};
    el.querySelectorAll('.jref, .jval').forEach(fl => { const k = fl.dataset.f; if (k === 'ref' || okKey(k)) b.fields[k] = c(fl.innerHTML); });
  }
  /* normalizeDom (app.js) : la fiche à l'écran a-t-elle encore exactement les champs attendus (ceux de parts(b)), chacun à sa
     place ? Sinon (opération native du navigateur : suppression à cheval sur plusieurs champs, collage…) ce qui reste lisible
     est relu, puis le bloc est redessiné d'après le modèle. Jamais de champ rajouté « à l'ancienne » : une partie supprimée
     ne revient pas à la première frappe. Renvoie true si l'écran a été modifié. */
  function repair(el, b) {
    if (!el) return false;
    const tmp = b && (b.type === 'juris' || b.type === 'fiche') ? b
      : { id: el.dataset.id || '', type: el.classList.contains('fiche') ? 'fiche' : 'juris', fk: el.dataset.fk || 'patho', fields: {} };
    const want = ['ref'].concat(fieldKeys(tmp));
    const have = [...el.querySelectorAll('.jref, .jval')];
    const head = el.querySelector(':scope > .juris-head'), grid = el.querySelector(':scope > .juris-grid');
    const ok = !!head && !!grid && have.length === want.length && have.every((fl, i) => fl.dataset.f === want[i]
      && (i === 0 ? fl.classList.contains('jref') && fl.parentElement && fl.parentElement.parentElement === head : fl.classList.contains('jval') && !!fl.closest('.jrow') && fl.closest('.juris-grid') === grid));
    if (ok) return false;
    if (typeof blockOuterHTML !== 'function') return false;
    let caret = null;
    try { const s = getSelection(); if (s.rangeCount && el.contains(s.anchorNode) && typeof caretSnapshot === 'function') caret = caretSnapshot(); } catch { caret = null; }
    /* ce qui reste lisible : chaque clé attendue une seule fois (le premier champ qui la porte) */
    const seen = new Set();
    if (!isObj(tmp.fields)) tmp.fields = {};
    const c = typeof cleanHTML === 'function' ? cleanHTML : (h => String(h || ''));
    have.forEach(fl => { const k = fl.dataset.f; if (!want.includes(k) || seen.has(k)) return; seen.add(k); tmp.fields[k] = c(fl.innerHTML); });
    const t = document.createElement('template');
    t.innerHTML = blockOuterHTML(tmp, {});
    const fresh = t.content.firstElementChild;
    if (!fresh) return false;
    el.replaceWith(fresh);
    if (caret && caret.id === tmp.id && typeof focusBlock === 'function') { try { focusBlock(caret.id, caret.off, caret.key && fresh.querySelector(`[data-f="${String(caret.key).slice(2).replace(/[^\w-]/g, '')}"]`) ? caret.key : 'f:ref'); } catch { /* curseur laissé au navigateur */ } }
    return true;
  }

  /* ---------------- actions ---------------- */
  const blockEl = bid => [...document.querySelectorAll('#blocks > .block.juris')].find(el => el.dataset.id === bid) || null;
  const rowEl = (el, k) => (el ? [...el.querySelectorAll('.juris-grid > .jrow')].find(r => r.dataset.k === k) || null : null);
  const ficheBlock = bid => { const b = typeof getBlock === 'function' ? getBlock(bid) : null; return b && (b.type === 'juris' || b.type === 'fiche') ? b : null; };
  const redraw = (bid, pos, key) => { touch(); renderBlocks(bid, pos, key); };
  function focusPart(bid, k, pos) {
    const el = blockEl(bid), r = rowEl(el, k), fl = r && r.querySelector('.jval');
    if (fl && typeof focusField === 'function') focusField(fl, pos || 'end');
  }

  /* supprime une partie (et son contenu) ; o.focus : replacer le curseur dans le champ précédent */
  function removePart(bid, k, o = {}) {
    if (isRO()) return false;
    const b = ficheBlock(bid); if (!b) return false;
    const el = blockEl(bid);
    pull(b, el);
    const list = parts(b), i = list.findIndex(p => p.k === k); if (i < 0) return false;
    const p = list[i];
    materialize(b);
    b.parts = b.parts.filter(x => x[0] !== k);
    for (const fk of keysOf(p)) { if (isObj(b.fields)) delete b.fields[fk]; if (isObj(b.fal)) delete b.fal[fk]; }
    if (isObj(b.fal) && !Object.keys(b.fal).length) delete b.fal;
    const prev = i > 0 ? keysOf(list[i - 1]).pop() : 'ref';
    if (o.focus === false) redraw('__none'); else redraw(bid, 'end', 'f:' + prev);
    toast(`Partie « ${p.lab} » supprimée`, { action: 'Annuler', onAction: () => undoEdit() });
    return true;
  }
  /* Retour arrière dans un contenu vide (app.js, clavier des fiches) : la partie est-elle entièrement vide ? */
  function partBlank(fieldEl) {
    const r = fieldEl && fieldEl.closest('.jrow'); if (!r || typeof isBlankField !== 'function') return false;
    return [...r.querySelectorAll('.jval')].every(isBlankField);
  }
  function removePartOf(fieldEl) {
    const r = fieldEl && fieldEl.closest('.jrow'), bl = fieldEl && fieldEl.closest('.block');
    return !!(r && bl) && removePart(bl.dataset.id, r.dataset.k);
  }

  function addPart(bid, name) {
    if (isRO()) return;
    const b = ficheBlock(bid); if (!b) return;
    const lab = cleanLabel(name);
    adding = null;
    if (!lab) { renderBlocks(); return; }
    pull(b, blockEl(bid));
    if (parts(b).length >= MAX_PARTS) { renderBlocks(); toast(`Une fiche contient au plus ${MAX_PARTS} parties`); return; }
    const k = 'p' + uid();
    materialize(b).push([k, lab]);
    if (!isObj(b.fields)) b.fields = {};
    b.fields[k] = '';
    redraw(bid, 'start', 'f:' + k);
  }
  function showAdd(bid) {
    if (isRO() || !ficheBlock(bid)) return;
    if (parts(ficheBlock(bid)).length >= MAX_PARTS) { toast(`Une fiche contient au plus ${MAX_PARTS} parties`); return; }
    adding = { id: bid, name: '' };
    renderBlocks('__none');
    const el = blockEl(bid), inp = el && el.querySelector('.jadd-name');
    if (inp) { inp.focus({ preventScroll: true }); if (inp.scrollIntoView) inp.scrollIntoView({ block: 'nearest' }); }
  }
  function cancelAdd(bid, refocus) {
    if (!adding) return;
    adding = null;
    if (refocus) { const b = ficheBlock(bid), ks = b ? fieldKeys(b) : []; renderBlocks(bid, 'end', 'f:' + (ks.length ? ks[ks.length - 1] : 'ref')); }
    else renderBlocks();
  }

  /* parties d'origine : b.parts retiré ; les contenus des parties d'origine sont conservés, ceux des parties ajoutées retirés
     (un contenu qui n'est plus affiché nulle part ne doit pas rester dans la recherche ni dans les exports) */
  function resetParts(bid) {
    if (isRO()) return;
    const b = ficheBlock(bid); if (!b || !Array.isArray(b.parts)) return;
    pull(b, blockEl(bid));
    const def = defOf(b), keep = new Set(['ref'].concat((def.fields || []).map(x => x[0])));
    for (const p of parts(b)) if (!p.base) { if (isObj(b.fields)) delete b.fields[p.k]; if (isObj(b.fal)) delete b.fal[p.k]; }
    if (isObj(b.fields)) for (const k of Object.keys(b.fields)) if (!keep.has(k) && /^p[a-z0-9]{6,}$/.test(k)) delete b.fields[k];
    delete b.parts;
    redraw(bid, 'end', 'f:ref');
    toast('Parties d’origine rétablies', { action: 'Annuler', onAction: () => undoEdit() });
  }

  /* ---------------- renommer un libellé ---------------- */
  function startRename(lab) {
    if (isRO() || !lab || lab.querySelector('.jlabel-in')) return;
    const bl = lab.closest('.block'), r = lab.closest('.jrow'); if (!bl || !r || !ficheBlock(bl.dataset.id)) return;
    const cur = lab.textContent;
    lab.classList.add('editing');
    lab.innerHTML = `<input class="jlabel-in" type="text" maxlength="${MAX_LABEL}" aria-label="Nom de la partie" autocomplete="off" spellcheck="false" enterkeyhint="done" value="${escA(cur)}">`;
    const inp = lab.firstChild;
    inp._orig = cur;
    try { getSelection().removeAllRanges(); } catch { /* sans sélection */ }
    inp.focus({ preventScroll: true }); inp.select();
  }
  /* valide (ou annule) la saisie ; after : 'field' → curseur dans le contenu de la partie, 'label' → focus sur le libellé */
  function endRename(inp, save, after) {
    if (!inp || inp._done) return; inp._done = true;
    const lab = inp.closest('.jlabel'), bl = inp.closest('.block'), r = inp.closest('.jrow');
    const orig = inp._orig || '';
    const name = save ? (cleanLabel(inp.value) || orig) : orig;
    if (lab) { lab.textContent = name; lab.classList.remove('editing'); if (lab.hasAttribute('aria-label')) lab.setAttribute('aria-label', 'Renommer la partie ' + name); }
    if (!bl || !r) return;
    const bid = bl.dataset.id, k = r.dataset.k;
    if (name !== orig && !isRO()) {
      const b = ficheBlock(bid);
      if (b) { const it = materialize(b).find(x => x[0] === k); if (it) { it[1] = name; touch(); } }
    }
    if (after === 'field') focusPart(bid, k);
    else if (after === 'label' && lab) lab.focus({ preventScroll: true });
  }
  function renamePart(bid, k) {
    const el = blockEl(bid); if (!el) return;
    const r = rowEl(el, k), lab = r && r.querySelector('.jlabel');
    if (lab) { if (lab.scrollIntoView) lab.scrollIntoView({ block: 'nearest' }); startRename(lab); }
  }

  /* ---------------- menu « … » ---------------- */
  function menu(bid, anchor) {
    const b = ficheBlock(bid); if (!b || isRO() || typeof showPopover !== 'function') return;
    const list = parts(b);
    const rect = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: innerWidth / 2 - 160, top: innerHeight / 3, bottom: innerHeight / 3 };
    const at = { left: rect.right - 280, top: rect.top, bottom: rect.bottom };
    const back = () => { const el = blockEl(bid), btn = el && el.querySelector('.jmore'); if (btn) btn.focus({ preventScroll: true }); };
    /* liste d'actions au clavier : ↑ ↓ entre les entrées, Échap referme et rend le focus au bouton « … » */
    const mount = (pop, onPick) => {
      const items = () => [...pop.querySelectorAll('.po-list button')];
      pop.addEventListener('keydown', e => {
        const all = items(), i = all.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; if (n) n.focus(); }
        else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const n = all[e.key === 'Home' ? 0 : all.length - 1]; if (n) n.focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hidePopover(); back(); }
        else if (e.key === 'Tab') { e.preventDefault(); hidePopover(); back(); }
      });
      pop.addEventListener('click', e => { const it = e.target.closest('[data-jm]'); if (!it) return; e.preventDefault(); onPick(it.dataset.jm, it.dataset.k || ''); });
      /* état du bouton « … » : aria-expanded="true" tant qu'un menu de la fiche est ouvert (pop._onHide : fermeture, ou
         remplacement par un autre pop-over) */
      const more = () => { const el = blockEl(bid); return el ? el.querySelector('.jmore') : null; };
      const m = more(); if (m) m.setAttribute('aria-expanded', 'true');
      pop._onHide = () => { const b2 = more(); if (b2) b2.setAttribute('aria-expanded', 'false'); };
      const first = items()[0]; if (first) first.focus({ preventScroll: true });
    };
    const pickPart = (title, verb) => {
      showPopover(`<h4>${escA(title)}</h4><div class="po-list po-jparts" role="menu" aria-label="${escA(title)}">${list.map(p => `<button type="button" role="menuitem" data-jm="${verb}" data-k="${escA(p.k)}">${escA(p.lab)}</button>`).join('')}</div>`, at, pop => mount(pop, (a, k) => {
        hidePopover();
        if (a === 'ren') renamePart(bid, k);
        else if (a === 'del') removePart(bid, k);
      }));
    };
    showPopover(`<h4>${escA(defOf(b).name)}</h4><div class="po-list po-jmenu" role="menu" aria-label="Actions de la fiche">
      <button type="button" role="menuitem" data-jm="add">Ajouter une partie</button>
      ${list.length ? '<button type="button" role="menuitem" data-jm="rename">Renommer une partie…</button><button type="button" role="menuitem" data-jm="remove">Supprimer une partie…</button>' : ''}
      ${Array.isArray(b.parts) ? '<button type="button" role="menuitem" data-jm="reset">Rétablir les parties d’origine</button>' : ''}
      <button type="button" role="menuitem" class="danger" data-jm="rm">Supprimer la fiche</button></div>`, at, pop => mount(pop, a => {
      if (a === 'rename') { pickPart('Renommer quelle partie ?', 'ren'); return; }
      if (a === 'remove') { pickPart('Supprimer quelle partie ?', 'del'); return; }
      hidePopover();
      if (a === 'add') showAdd(bid);
      else if (a === 'reset') resetParts(bid);
      else if (a === 'rm') deleteObj(bid);
    }));
  }

  function act(bid, a, anchor) {
    if (isRO()) return;
    if (a === 'more') menu(bid, anchor);
    else if (a === 'addx') cancelAdd(bid, true);
  }

  /* ---------------- écouteurs (posés une fois sur #blocks, en phase de capture) ---------------- */
  const INPUT_SEL = '.jlabel-in, .jadd-name';
  function init(root) {
    if (!root || root._ficheInit) return; root._ficheInit = true;
    const inputOf = e => (e.target && e.target.closest ? e.target.closest(INPUT_SEL) : null);
    /* les champs de saisie d'une fiche (nom d'une partie) ne sont pas du texte du cours : l'éditeur ne voit ni leurs touches,
       ni leur presse-papiers, ni leurs clics */
    for (const t of ['keyup', 'keypress', 'beforeinput', 'paste', 'cut', 'copy', 'compositionstart', 'compositionend', 'mousedown', 'pointerdown', 'mouseup', 'pointerup', 'contextmenu', 'dragstart', 'drop'])
      root.addEventListener(t, e => { if (inputOf(e)) e.stopPropagation(); }, true);
    root.addEventListener('input', e => {
      const inp = inputOf(e); if (!inp) return;
      e.stopPropagation();
      if (inp.classList.contains('jadd-name') && adding) adding.name = inp.value;
    }, true);
    root.addEventListener('focusout', e => { const inp = inputOf(e); if (inp && inp.classList.contains('jlabel-in')) endRename(inp, true); }, true);

    root.addEventListener('keydown', e => {
      const t = e.target;
      const inp = inputOf(e);
      if (inp) {
        e.stopPropagation();
        if (e.isComposing) return;
        const bl = inp.closest('.block'), bid = bl ? bl.dataset.id : '';
        if (inp.classList.contains('jlabel-in')) {
          if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); endRename(inp, true, 'field'); }
          else if (e.key === 'Escape') { e.preventDefault(); endRename(inp, false, 'label'); }
          return;
        }
        if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); if (cleanLabel(inp.value)) addPart(bid, inp.value); else cancelAdd(bid, true); }
        else if (e.key === 'Escape') { e.preventDefault(); cancelAdd(bid, true); }
        return;
      }
      if (!t || !t.closest) return;
      /* libellé ou bouton de la fiche qui a le focus (clavier) : rien ne part vers l'éditeur ; Entrée / F2 sur un libellé le renomme */
      const lab = t.closest('.block.juris .jlabel');
      if (lab && t === lab) {
        e.stopPropagation();
        if ((e.key === 'Enter' || e.key === 'F2') && !isRO()) { e.preventDefault(); startRename(lab); }
        return;
      }
      if (t.closest('.block.juris .jbtn')) { e.stopPropagation(); return; }
      /* F2 dans le contenu d'une partie : renommer son libellé */
      if (e.key === 'F2' && !e.ctrlKey && !e.metaKey && !e.altKey && !isRO()) {
        let n = null;
        try { const s = getSelection(); n = s.rangeCount ? s.anchorNode : null; } catch { n = null; }
        const el = n && (n.nodeType === 3 ? n.parentElement : n), fl = el && el.closest ? el.closest('.block.juris .jval') : null;
        const r = fl && fl.closest('.jrow'), l = r && r.querySelector('.jlabel');
        if (l) { e.preventDefault(); e.stopPropagation(); startRename(l); }
      }
    }, true);

    root.addEventListener('click', e => {
      if (!e.target.closest) return;
      if (inputOf(e)) { e.stopPropagation(); return; }
      const btn = e.target.closest('.block.juris [data-jact]');
      if (btn) { e.preventDefault(); e.stopPropagation(); act(btn.closest('.block').dataset.id, btn.dataset.jact, btn); return; }
      /* clic sur un libellé (ou l'en-tête d'une carte) : le curseur va dans son contenu, comme un <label> */
      const head = e.target.closest('.block.juris .jcard-head');
      const lab = head ? null : e.target.closest('.block.juris .jlabel, .block.juris .jduo-head');
      if ((head || lab) && !isRO() && e.detail < 2) {
        const fl = head ? head.parentElement.querySelector('.jval') : lab.closest('.jrow').querySelector('.jval');
        if (fl && typeof focusField === 'function') { e.preventDefault(); e.stopPropagation(); focusField(fl, 'end'); }
      }
    }, true);
    root.addEventListener('dblclick', e => {
      if (!e.target.closest) return;
      if (inputOf(e)) { e.stopPropagation(); return; }
      const lab = e.target.closest('.block.juris .jlabel'); if (!lab) return;
      e.preventDefault(); e.stopPropagation();
      startRename(lab);
    }, true);
    /* les boutons et les libellés ne prennent pas le curseur du texte (ni sélection native au double-clic) */
    root.addEventListener('mousedown', e => {
      if (!e.target.closest || inputOf(e)) return;
      if (e.target.closest('.block.juris .jbtn, .block.juris .jlabel, .block.juris .jcard-head, .block.juris .jduo-head')) e.preventDefault();
    }, true);

    /* ligne qui porte le curseur : teinte légère (.jcur) — le champ n'a pas le focus lui-même (la zone éditable est #blocks) */
    let cur = null;
    document.addEventListener('selectionchange', () => {
      let r = null;
      try {
        const s = getSelection(), n = s.rangeCount ? s.anchorNode : null, el = n && (n.nodeType === 3 ? n.parentElement : n);
        r = el && el.closest && root.contains(el) ? el.closest('.block.juris .jrow') : null;
      } catch { r = null; }
      if (r === cur) return;
      if (cur) cur.classList.remove('jcur');
      cur = r;
      if (cur) cur.classList.add('jcur');
    });
  }

  /* fieldKey : clé de champ acceptée dans b.fields (« ref » ou clé de partie conforme, jamais un nom hérité d'Object.prototype) */
  return { parts, rows, fieldKeys, fieldKey: k => k === 'ref' || okKey(k), blockHTML, repair, pull, init, removePart, removePartOf, partBlank, addPart, showAdd, renamePart, resetParts, act, cleanLabel };
})();
