/* ============================================================
   Icône en ligne (1.64.0) — commande « /icon » : une petite icône de la banque (js/icons.js) dans le texte, devant ou
   derrière un mot. Clic gauche sur l'icône : couleur, fond (avec arrondi), changement d'icône, retrait. Au clavier : icône
   sélectionnée (Maj+flèche) puis Entrée ou Espace ouvre les mêmes réglages, focus dans le pop-over ; Échap y revient.
   Format enregistré dans le HTML d'un champ (un « atome », comme un rang ou un lien) :
     <span class="aico" contenteditable="false" data-ic="star" [data-auto-ink="1"] [style="color: …; background-color: …; border-radius: …"]><svg …>…</svg></span>
   - data-ic (clé de AlixoIcons.ICONS) est la seule source de vérité : le <svg> n'est jamais repris d'un contenu reçu,
     l'assainisseur (js/sanitize.js) le redessine depuis la banque ;
   - sans style : icône de la couleur du texte par défaut (var(--ink)) — claire en thème sombre, noire en thème clair et
     dans le PDF ; couleur choisie : conservée partout ;
   - fond sans couleur choisie : encre calculée pour rester lisible sur le fond (data-auto-ink="1"), retirée avec le fond —
     sinon l'icône claire du thème sombre sortirait noire sur un fond foncé dans le PDF ;
   - forme canonique unique : toute création ou modification passe par AlixoSanitize.atoms, et l'élément est REMPLACÉ
     (jamais « el.style.x = … » : le navigateur réécrirait l'attribut autrement, la co-édition n'aurait plus de point fixe).
   1.65.0 — sélection : une icône comprise dans une sélection de texte (glisser, Maj+clic, Ctrl+A, double ou triple clic) est
   surlignée comme le texte (classe « in-sel », posée sur selectionchange et jamais enregistrée : unmark() avant toute lecture
   du HTML, cleanHTML la retire aussi) ; Maj+clic sur une icône étend la sélection ; les réglages ne s'ouvrent que sur un clic
   simple, sans glisser.
   Chargé APRÈS app.js (showPopover, insertHTMLAtCtx, syncAllFromDom, touch, TEXT_COLORS, HILITE_COLORS, contrastInk…).
   ============================================================ */
'use strict';

window.AlixoInlineIcon = (() => {
  const escA = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const HEX6 = /^#[0-9a-f]{6}$/i;
  const SHAPES = [['', 'Carré'], ['6px', 'Arrondi'], ['50%', 'Rond']];
  const isRO = () => typeof readOnly !== 'undefined' && !!readOnly;
  const known = ic => typeof ic === 'string' && window.AlixoIcons && Object.prototype.hasOwnProperty.call(AlixoIcons.ICONS, ic);
  /* noms des pastilles (lecteur d'écran, infobulle) : ceux déjà donnés aux couleurs de TEXT_COLORS par app.js (LBTN_COLOR_NAMES,
     même ordre), le blanc, et les fonds clairs de HILITE_COLORS ; à défaut le code de la couleur */
  const HILITE_NAMES = ['Jaune clair', 'Orange clair', 'Rouge clair', 'Rose clair', 'Vert clair', 'Turquoise clair', 'Bleu clair', 'Violet clair', 'Gris clair'];   // dans l'ordre de HILITE_COLORS
  function colorName(c) {
    const v = String(c).toLowerCase();
    if (v === '#ffffff') return 'Blanc';
    const i = TEXT_COLORS.indexOf(v), j = HILITE_COLORS.indexOf(v);
    if (i >= 0 && typeof LBTN_COLOR_NAMES !== 'undefined' && LBTN_COLOR_NAMES[i]) return LBTN_COLOR_NAMES[i];
    return j >= 0 && HILITE_NAMES[j] ? HILITE_NAMES[j] : c;
  }
  /* aide affichée après une insertion : les trois premières fois seulement (compteur local, jamais synchronisé) */
  const TIP_KEY = 'alixo.iconTip', TIP_MAX = 3;
  function insertTip() {
    let n = 0;
    try { n = parseInt(localStorage.getItem(TIP_KEY), 10) || 0; } catch { n = 0; }
    if (n >= TIP_MAX) return;
    try { localStorage.setItem(TIP_KEY, String(n + 1)); } catch { /* stockage indisponible : l'aide reste affichée */ }
    toast('Icône insérée. Touche-la ou clique dessus pour changer sa couleur ou son fond.', { duration: 5000 });
  }
  const label = ic => { const kw = (window.AlixoIcons && AlixoIcons.KEYWORDS && AlixoIcons.KEYWORDS[ic]) || ''; return (kw.split(' ')[0] || ic); };

  /* HTML canonique d'une icône : s = { ic, color?, bg?, radius? } ; '' si l'icône est inconnue */
  function html(s) {
    if (!s || !known(s.ic) || !window.AlixoSanitize) return '';
    const st = [];
    let auto = false, ink = s.color || '';
    if (s.bg && !ink) { ink = typeof contrastInk === 'function' ? contrastInk(s.bg) : ''; auto = !!ink; }
    if (ink) st.push('color: ' + ink);
    if (s.bg) { st.push('background-color: ' + s.bg); if (s.radius) st.push('border-radius: ' + s.radius); }
    return AlixoSanitize.atoms(`<span class="aico" data-ic="${escA(s.ic)}"${auto ? ' data-auto-ink="1"' : ''}${st.length ? ` style="${escA(st.join('; '))}"` : ''}>x</span>`);
  }
  /* état d'une icône à l'écran (lu dans son attribut style, écrit sous forme canonique par l'assainisseur) */
  function stateOf(el) {
    const st = el.getAttribute('style') || '';
    const get = p => { const m = st.match(new RegExp('(?:^|;\\s*)' + p + ':\\s*([^;]+)')); return m ? m[1].trim() : ''; };
    const auto = el.getAttribute('data-auto-ink') === '1';
    return { ic: el.getAttribute('data-ic') || '', color: auto ? '' : get('color'), bg: get('background-color'), radius: get('border-radius') };
  }
  /* remplace l'icône par sa nouvelle forme ; renvoie le nouvel élément (ou null) */
  function apply(el, s) {
    if (isRO() || !el || !el.isConnected) return null;
    const h = html(s); if (!h) return null;
    const t = document.createElement('template'); t.innerHTML = h;
    const fresh = t.content.firstElementChild; if (!fresh) return null;
    el.replaceWith(fresh);
    syncAllFromDom(); touch();
    select(fresh);
    return fresh;
  }
  function select(el) {
    try { const r = document.createRange(); r.selectNode(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch { /* nœud disparu */ }
  }
  function remove(el) {
    if (isRO() || !el || !el.isConnected) return;
    const f = el.closest('[data-ph], ' + (typeof FIELD_SEL === 'string' ? FIELD_SEL : '.btxt, .jval, .jref, .tcell, .qcite'));   // 1.65.0 : tous les champs de texte
    const r = document.createRange(); r.setStartBefore(el); r.collapse(true);
    /* l'espace insécable posée avec l'icône à l'insertion part avec elle */
    const nx = el.nextSibling;
    if (nx && nx.nodeType === 3 && nx.data.charAt(0) === ' ') { if (nx.length > 1) nx.deleteData(0, 1); else nx.remove(); }
    el.remove();
    if (f && !f.childNodes.length) { f.appendChild(document.createElement('br')); r.setStart(f, 0); r.collapse(true); }   // champ vidé : le saut de ligne qui porte le curseur
    try { const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch { /* sans sélection */ }
    syncAllFromDom(); touch();
    if (f && typeof syncBlank === 'function') syncBlank(f.closest('.block') || f);
  }
  const hexOf = c => {
    if (HEX6.test(c || '')) return c.toLowerCase();
    const m = String(c || '').match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
    return m ? '#' + [m[1], m[2], m[3]].map(v => Math.min(255, +v).toString(16).padStart(2, '0')).join('') : '';
  };

  /* ---------------- choix d'une icône (insertion, ou « Changer d'icône… ») ---------------- */
  function grid(q, current) {
    const nq = typeof norm === 'function' ? norm(q || '').trim() : String(q || '').toLowerCase().trim();
    const match = k => !nq || (typeof norm === 'function' ? norm(k + ' ' + ((AlixoIcons.KEYWORDS || {})[k] || '')) : k).includes(nq);
    let out = '';
    for (const [cat, names] of Object.entries(AlixoIcons.CATEGORIES)) {
      const list = names.filter(k => known(k) && match(k));
      if (!list.length) continue;
      out += `<div class="po-icons-sect">${escA(cat)}</div>` + list.map(k => `<button type="button" data-aic="${escA(k)}" class="${k === current ? 'sel' : ''}" title="${escA(label(k))}" aria-label="Icône ${escA(label(k))}">${AlixoIcons.svg(k)}</button>`).join('');
    }
    return out || '<div class="po-icons-sect">Aucune icône pour cette recherche</div>';
  }
  function pick(rect, title, current, onPick) {
    showPopover(`<h4>${escA(title)}</h4>
      <div class="po-row"><input id="po-aic-q" type="search" placeholder="Rechercher une icône…" aria-label="Rechercher une icône" autocomplete="off"></div>
      <div class="po-icons po-aic" id="po-aic-grid" style="margin-top:8px">${grid('', current)}</div>`, rect, pop => {
      const q = pop.querySelector('#po-aic-q'), g = pop.querySelector('#po-aic-grid');
      q.addEventListener('input', () => { g.innerHTML = grid(q.value, current); });
      q.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); const first = g.querySelector('[data-aic]'); if (first) first.click(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); const first = g.querySelector('[data-aic]'); if (first) first.focus(); }
      });
      g.addEventListener('keydown', e => {
        const all = [...g.querySelectorAll('[data-aic]')], i = all.indexOf(document.activeElement); if (i < 0) return;
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key]; if (!step) return;
        e.preventDefault();
        let n = all[i + step];
        /* haut / bas : la rangée voisine telle qu'elle est affichée (le nombre de colonnes dépend de la largeur, et les
           rangées sont coupées par les titres de catégories) — l'icône la plus proche à l'horizontale */
        if (Math.abs(step) === 2) {
          const cur = all[i], top = cur.offsetTop, dir = step > 0 ? 1 : -1;
          const other = all.filter(b => (b.offsetTop - top) * dir > 1);
          const rowTop = other.length ? (dir > 0 ? Math.min : Math.max)(...other.map(b => b.offsetTop)) : null;
          n = rowTop === null ? null : other.filter(b => Math.abs(b.offsetTop - rowTop) <= 1).reduce((a, b) => (!a || Math.abs(b.offsetLeft - cur.offsetLeft) < Math.abs(a.offsetLeft - cur.offsetLeft) ? b : a), null);
        }
        if (n) n.focus(); else if (step < 0) q.focus();
      });
      g.addEventListener('click', e => { const b = e.target.closest('[data-aic]'); if (!b) return; e.preventDefault(); hidePopover(); onPick(b.dataset.aic); });
      q.focus({ preventScroll: true });
    });
  }
  /* « /icon » : ctx = { field, range } (position du curseur mémorisée par app.js), bid = bloc courant */
  function openPicker(ctx, bid) {
    if (isRO() || !window.AlixoIcons) return;
    const f = ctx && ctx.field && ctx.field.isConnected ? ctx.field : null;
    let rect = null;
    try { rect = f ? (caretRect(f) || f.getBoundingClientRect()) : anchorForBlock(bid || currentBlockId()); } catch { rect = null; }
    if (!rect) rect = { left: innerWidth / 2 - 160, top: innerHeight / 3, bottom: innerHeight / 3 };
    pick(rect, 'Insérer une icône', '', ic => {
      const h = html({ ic }); if (!h) return;
      insertHTMLAtCtx(ctx, h + '&nbsp;', bid);
      syncAllFromDom();
      insertTip();
    });
  }

  /* ---------------- réglages d'une icône (clic gauche, ou Entrée / Espace sur l'icône sélectionnée) ----------------
     o.kbd : ouverts au clavier — le focus entre dans le pop-over (pastille active, sinon premier bouton) et Échap rend la main à
     l'éditeur, icône de nouveau sélectionnée */
  function openEditor(el, o = {}) {
    if (isRO() || !el || !el.isConnected || typeof showPopover !== 'function') return;
    const s = stateOf(el);
    const rect = el.getBoundingClientRect();
    const colHex = hexOf(s.color), bgHex = hexOf(s.bg);
    const sw = (attr, c, cur) => `<button type="button" ${attr}="${c}" class="${c === cur ? 'sel' : ''}" style="background:${c}" title="${escA(colorName(c))}" aria-label="${escA(colorName(c))}" aria-pressed="${c === cur}"></button>`;
    const strong = TEXT_COLORS.slice(0, 9);
    showPopover(`<h4>Icône</h4>
      <div class="po-label" id="po-aic-lc" style="margin-top:0">Couleur</div>
      <div class="pal-quick" role="group" aria-labelledby="po-aic-lc"><button type="button" data-acol="" class="none${s.color ? '' : ' sel'}" aria-pressed="${!s.color}" title="Couleur du texte : noire sur feuille claire, blanche sur feuille sombre">Auto</button>${TEXT_COLORS.map(c => sw('data-acol', c, colHex)).join('')}${sw('data-acol', '#ffffff', colHex)}</div>
      <div class="pal-custom" style="margin-top:0"><label>Personnalisée<input type="color" class="pal-input" id="po-aic-col" value="${colHex || '#33658a'}"></label></div>
      <div class="po-label" id="po-aic-lb">Fond</div>
      <div class="pal-quick" role="group" aria-labelledby="po-aic-lb"><button type="button" data-abg="" class="none${s.bg ? '' : ' sel'}" aria-pressed="${!s.bg}" title="Sans fond">Aucun</button>${HILITE_COLORS.map(c => sw('data-abg', c, bgHex)).join('')}${strong.map(c => sw('data-abg', c, bgHex)).join('')}</div>
      <div class="pal-custom" style="margin-top:0"><label>Personnalisé<input type="color" class="pal-input" id="po-aic-bg" value="${bgHex || '#fff3bf'}"></label></div>
      ${s.bg ? `<div class="po-label" id="po-aic-ls">Forme du fond</div><div class="po-aic-shapes" role="group" aria-labelledby="po-aic-ls">${SHAPES.map(([v, n]) => `<button type="button" data-arad="${v}" class="${(s.radius || '') === v ? 'on' : ''}" aria-pressed="${(s.radius || '') === v}">${n}</button>`).join('')}</div>` : ''}
      <div class="po-list" style="margin-top:10px"><button type="button" data-aact="change">Changer d’icône…</button><button type="button" data-aact="rm" class="danger">Retirer l’icône</button></div>`,
    rect, pop => {
      pop.addEventListener('pointerdown', ev => { if (!ev.target.closest('input')) ev.preventDefault(); });   // la sélection (l'icône) reste en place
      const set = patch => { const n = apply(el, Object.assign({}, s, patch)); if (n) openEditor(n, o); else hidePopover(); };
      /* retour à l'éditeur : l'icône est de nouveau sélectionnée (Suppr la retire, Entrée rouvre les réglages) */
      const back = () => { if (!el.isConnected) return; const host = el.closest('[contenteditable="true"]'); if (host && o.kbd) host.focus({ preventScroll: true }); select(el); };
      pop.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); hidePopover(); back(); } });
      const withBg = bg => set({ bg, radius: bg ? (s.bg ? s.radius : '6px') : '' });
      pop.addEventListener('click', ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.hasAttribute('data-acol')) set({ color: t.dataset.acol });
        else if (t.hasAttribute('data-abg')) withBg(t.dataset.abg);
        else if (t.hasAttribute('data-arad')) set({ radius: t.dataset.arad });
        else if (t.dataset.aact === 'rm') { hidePopover(); if (o.kbd) { const host = el.closest('[contenteditable="true"]'); if (host) host.focus({ preventScroll: true }); } remove(el); toast('Icône retirée', { action: 'Annuler', onAction: () => undoEdit() }); }
        else if (t.dataset.aact === 'change') pick(rect, 'Changer d’icône', s.ic, ic => { const n = apply(el, Object.assign({}, s, { ic })); if (n) openEditor(n, o); });
      });
      pop.querySelector('#po-aic-col').addEventListener('change', ev => set({ color: ev.target.value }));
      pop.querySelector('#po-aic-bg').addEventListener('change', ev => withBg(ev.target.value));
      if (o.kbd) { const first = pop.querySelector('.pal-quick .sel, button'); if (first) first.focus({ preventScroll: true }); }
    });
  }

  /* l'icône que la sélection recouvre exactement (Maj+flèche, ou clic), sinon null */
  function selectedIcon(root) {
    try {
      const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null;
      const r = s.getRangeAt(0); if (!root.contains(r.commonAncestorContainer)) return null;
      const frag = r.cloneContents();
      if ((frag.textContent || '') !== '' || frag.querySelectorAll('.aico').length !== 1 || frag.querySelector('img, br')) return null;
      return [...root.querySelectorAll('.aico')].find(el => s.containsNode(el, false)) || null;
    } catch { return null; }
  }
  /* ---------------- 1.65.0 : icônes comprises dans la sélection ----------------
     Le navigateur ne surligne pas le dessin d'un atome non éditable : la classe in-sel le fait (fond de la couleur de sélection ;
     contour pour une icône qui a son propre fond). Seules les icônes du champ (ou des blocs) que la sélection recouvre sont
     examinées, une fois par image (requestAnimationFrame). */
  let marked = [], raf = 0;
  function unmark() {
    if (!marked.length) return;
    for (const el of marked) el.classList.remove('in-sel');
    marked = [];
    if (!raf) raf = requestAnimationFrame(paint);   // remis à la prochaine image (lecture du HTML faite entre-temps)
  }
  function paint() {
    raf = 0;
    const keep = [];
    const root = typeof blocksEl !== 'undefined' ? blocksEl : null;
    const s = getSelection();
    if (root && s && s.rangeCount && !s.isCollapsed && !document.body.classList.contains('printing')) {
      const r = s.getRangeAt(0);
      let scope = r.commonAncestorContainer; if (scope && scope.nodeType !== 1) scope = scope.parentElement;
      if (scope && (scope === root || root.contains(scope))) {
        const host = scope.closest('.aico') ? scope.closest('.aico').parentElement : (typeof FIELD_SEL === 'string' && scope.closest(FIELD_SEL)) || scope;
        for (const el of host.querySelectorAll('.aico')) if (s.containsNode(el, false)) keep.push(el);
      }
    }
    for (const el of marked) if (!keep.includes(el)) el.classList.remove('in-sel');
    for (const el of keep) if (!el.classList.contains('in-sel')) el.classList.add('in-sel');
    marked = keep;
  }
  document.addEventListener('selectionchange', () => { if (!raf) raf = requestAnimationFrame(paint); });
  /* Maj+clic : la sélection s'étend jusqu'à l'icône, de l'autre côté de l'ancre (l'icône est donc comprise) */
  function extendTo(el) {
    const s = getSelection(), p = el.parentNode; if (!p) return;
    const i = [...p.childNodes].indexOf(el);
    if (!s.rangeCount || !s.anchorNode) { select(el); return; }
    const r = document.createRange(); r.selectNode(el);
    let before = true;
    try { before = r.comparePoint(s.anchorNode, s.anchorOffset) <= 0; } catch { before = true; }
    try { s.extend(p, before ? i + 1 : i); } catch { select(el); }
  }

  /* clic gauche sur une icône du cours : elle est sélectionnée (Suppr la retire) et ses réglages s'ouvrent ; au clavier, Entrée
     ou Espace sur l'icône sélectionnée les ouvre aussi (en capture : avant l'éditeur, qui couperait le paragraphe) */
  function init(root) {
    if (!root || root._aicoInit) return; root._aicoInit = true;
    root.addEventListener('keydown', e => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || isRO()) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
      const el = selectedIcon(root); if (!el) return;
      e.preventDefault(); e.stopPropagation();
      openEditor(el, { kbd: true });
    }, true);
    /* 1.65.0 : appui sur une icône — Maj : la sélection s'étend ; suivi d'un glisser (plus de 4 px) : pas de réglages au relâcher
       (glisser depuis le texte à travers l'icône, puis relâcher dessus) ; sinon un clic simple ouvre toujours les réglages */
    let down = null;
    root.addEventListener('mousedown', e => {
      down = null;
      const el = e.target.closest && e.target.closest('.aico'); if (!el || !root.contains(el) || e.button !== 0) return;
      down = { el, x: e.clientX, y: e.clientY, ext: e.shiftKey };
      if (e.shiftKey && !isRO()) { e.preventDefault(); extendTo(el); }
    }, true);
    root.addEventListener('click', e => {
      const el = e.target.closest && e.target.closest('.aico'); if (!el || !root.contains(el)) return;
      e.preventDefault();
      const d = down; down = null;
      if (isRO()) return;
      if (e.shiftKey || (d && (d.ext || d.el !== el || Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 4))) return;
      select(el);
      openEditor(el);
    });
  }
  if (typeof blocksEl !== 'undefined' && blocksEl) init(blocksEl);

  return { html, openPicker, openEditor, init, stateOf, unmark };
})();
