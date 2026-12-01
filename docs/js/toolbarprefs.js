/* ============================================================
   Barre d'outils personnalisable (1.60) — Paramètres › Barre d'outils
   Réglage synchronisé : state.settings.toolbar = { v: 1, hidden: [clés d'outils masqués], extra: [ids de blocs] }.
   Absent = la barre d'origine, strictement inchangée. Chargé APRÈS app.js et blockpicker.js
   (SLASH_ITEMS, slashSpecOk, insertSlashFromToolbar, planName, planSample, planDepth, AlixoIcons).
   ============================================================ */
'use strict';

window.AlixoToolbarPrefs = (() => {
  const MAX_EXTRA = 12, MAX_HIDDEN = 60;

  /* noms lisibles des outils (clé → nom) ; à défaut, le début de l'infobulle */
  const NAMES = {
    'menu:font': 'Police', fsize: 'Taille du texte', zoom: 'Zoom',
    'cmd:bold': 'Gras', 'cmd:italic': 'Italique', 'cmd:underline': 'Souligné', 'cmd:strikeThrough': 'Barré',
    'cmd:superscript': 'Exposant', 'cmd:subscript': 'Indice', 'menu:color': 'Couleur du texte', 'menu:hilite': 'Surlignage',
    'menu:tstyle': 'Styles enregistrés', 'cmd:removeFormat': 'Effacer la mise en forme',
    'act:heading': 'Niveau de titre', 'list:ul': 'Liste à puces', 'list:ol': 'Liste numérotée', 'list:cl': 'Cases à cocher',
    'align:left': 'Aligner à gauche', 'align:center': 'Centrer', 'align:right': 'Aligner à droite', 'align:justify': 'Justifier',
    'act:link': 'Lien', 'act:refart': 'Article de loi', 'act:imgmenu': 'Image', 'act:draw': 'Dessin',
    hint: 'Aide « / blocs »', 'act:ai': 'Correction par IA', 'act:quizia': 'Alixo AI', 'act:ti': 'Calculatrices',
    'act:dict': 'Dictionnaire', 'act:timer': 'Chronomètre', 'act:viewer': 'Document à côté du cours'
  };
  /* icônes de remplacement pour les outils qui ne sont pas de simples boutons */
  const GLYPHS = { 'menu:font': 'Aa', fsize: '11', zoom: '100 %', hint: '/' };

  const tbar = () => document.getElementById('toolbar');
  const E = s => (typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));

  /* clé stable d'un enfant direct de la barre (null : non masquable) */
  function keyOf(el) {
    if (!el || !el.classList || el.classList.contains('tb-sep') || el.classList.contains('tb-extra') || el.classList.contains('tb-docacts')) return null;
    const d = el.dataset || {};
    if (d.cmd) return 'cmd:' + d.cmd;
    if (d.menu) return 'menu:' + d.menu;
    if (d.list) return 'list:' + d.list;
    if (d.align) return 'align:' + d.align;
    if (d.act) return 'act:' + d.act;
    if (el.classList.contains('fsize')) return 'fsize';
    if (d.zoomMount !== undefined) return 'zoom';
    if (el.classList.contains('tb-hint')) return 'hint';
    return null;
  }
  /* outils masquables, dans l'ordre de la barre : [{ key, el, name }] */
  function tools() {
    const tb = tbar(); if (!tb) return [];
    const out = [];
    for (const el of tb.children) {
      const key = keyOf(el); if (!key) continue;
      const t = (el.getAttribute('title') || '').split(/\s*(?:\(|—|:)/)[0].trim();
      out.push({ key, el, name: NAMES[key] || t || key });
    }
    return out;
  }

  /* blocs proposables en bouton : tous ceux du menu « / » sauf imbriqués, symboles et sections */
  function planInfo(it) { return { name: `${planName(it.plan)} (niveau ${planSample(it.plan)})`, ico: planSample(it.plan) }; }
  function catalog() {
    return SLASH_ITEMS.filter(it => it.id && !it.sect && !it.nest && !it.sym && it.spec !== 'sym' && !String(it.id).startsWith('n-') && !String(it.id).startsWith('sym-'));
  }
  const infoOf = it => it.plan ? planInfo(it) : { name: it.name, ico: it.ico };
  /* disponible ici ? (spécialités du profil, niveaux du plan, entrées réservées au PC) */
  function usable(it) {
    if (it.desk && document.body.classList.contains('mobile')) return false;
    if (it.plan && it.plan > planDepth()) return false;
    return slashSpecOk(it, '');
  }
  function iconOf(it) {
    if (it.icon && window.AlixoIcons) return AlixoIcons.svg(it.icon);
    const i = infoOf(it).ico;
    return `<span class="tb-glyph">${E(i || infoOf(it).name.slice(0, 2))}</span>`;
  }

  /* lecture validée du réglage : ids inconnus ignorés, tableaux bornés */
  function read() {
    const t = state.settings && state.settings.toolbar;
    const out = { hidden: [], extra: [] };
    if (!t || typeof t !== 'object' || Array.isArray(t)) return out;
    if (Array.isArray(t.hidden)) out.hidden = [...new Set(t.hidden.filter(k => typeof k === 'string' && k.length <= 40 && /^[A-Za-z]+(:[A-Za-z]+)?$/.test(k)))].slice(0, MAX_HIDDEN);
    if (Array.isArray(t.extra)) {
      const known = new Set(catalog().map(it => it.id));
      out.extra = [...new Set(t.extra.filter(id => typeof id === 'string' && known.has(id)))].slice(0, MAX_EXTRA);
    }
    return out;
  }
  const isCustom = () => { const c = read(); return !!(c.hidden.length || c.extra.length); };
  function write(c) {
    if (!c.hidden.length && !c.extra.length) delete state.settings.toolbar;
    else state.settings.toolbar = { v: 1, hidden: c.hidden.slice(0, MAX_HIDDEN), extra: c.extra.slice(0, MAX_EXTRA) };
    save();
    apply();
  }

  /* ---- la barre elle-même ---- */
  function apply() {
    const tb = tbar(); if (!tb) return;
    const c = read();
    const hid = new Set(c.hidden);
    for (const el of tb.children) { const k = keyOf(el); el.classList.toggle('tb-off', !!k && hid.has(k)); }
    const ex = tb.querySelector('.tb-extra');
    if (ex) {
      const byId = new Map(catalog().map(it => [it.id, it]));
      const items = c.extra.map(id => byId.get(id)).filter(it => it && usable(it));
      const sig = items.map(it => it.id + '|' + infoOf(it).name).join(';');
      if (ex.dataset.sig !== sig) {
        ex.dataset.sig = sig;
        ex.innerHTML = items.map(it => `<button type="button" data-tbblock="${E(it.id)}" title="Insérer : ${E(infoOf(it).name)}" aria-label="Insérer : ${E(infoOf(it).name)}">${iconOf(it)}</button>`).join('');
      }
    }
    fixSeparators(tb, !!(c.hidden.length || c.extra.length));
  }
  /* séparateurs orphelins (début, fin, doublons) masqués — jamais touchés tant que la barre n'est pas personnalisée */
  function fixSeparators(tb, custom) {
    const seq = [];
    for (const el of tb.children) {
      if (el.matches('input, [hidden]')) continue;
      if (el.classList.contains('tb-extra') || el.classList.contains('tb-docacts')) seq.push(...el.children); else seq.push(el);
    }
    const seps = seq.filter(el => el.classList.contains('tb-sep'));
    seps.forEach(s => s.classList.remove('tb-off'));
    if (!custom) return;
    const vis = el => getComputedStyle(el).display !== 'none';
    let content = false;
    for (const el of seq) {
      if (el.classList.contains('tb-sep')) { if (!content) el.classList.add('tb-off'); else content = false; }
      else if (vis(el)) content = true;
    }
    content = false;
    for (let i = seq.length - 1; i >= 0; i--) {
      const el = seq[i];
      if (el.classList.contains('tb-sep')) { if (el.classList.contains('tb-off')) continue; if (!content) el.classList.add('tb-off'); else content = false; }
      else if (vis(el)) content = true;
    }
  }

  /* ---- Paramètres › Barre d'outils ---- */
  function toolIcon(t) {
    if (GLYPHS[t.key]) return `<span class="tt" style="font-style:normal">${E(GLYPHS[t.key])}</span>`;
    return t.el.innerHTML.replace(/<span class="tcaret">[^<]*<\/span>/g, '').replace(/\s(id|data-[a-z-]+)="[^"]*"/g, '');
  }
  function toolsHTML() {
    const hid = new Set(read().hidden);
    return `<div class="tbp-tools" id="tbp-tools">${tools().map(t => `<label class="tbp-tool"><input type="checkbox" data-key="${E(t.key)}" ${hid.has(t.key) ? '' : 'checked'}><span class="tbp-ico" aria-hidden="true">${toolIcon(t)}</span><span class="tbp-nm">${E(t.name)}</span></label>`).join('')}</div>`;
  }
  function listHTML() {
    const c = read();
    const byId = new Map(catalog().map(it => [it.id, it]));
    const rows = c.extra.map((id, i) => {
      const it = byId.get(id); const nm = infoOf(it).name; const ok = usable(it);
      return `<li class="tbp-row" data-id="${E(id)}"><span class="tbp-ico" aria-hidden="true">${iconOf(it)}</span><span class="tbp-nm" ${ok ? '' : 'title="Indisponible avec vos spécialités : bouton masqué dans la barre"'}>${E(nm)}${ok ? '' : ' <small>(masqué)</small>'}</span>
        <button type="button" data-mv="-1" ${i === 0 ? 'disabled' : ''} title="Monter" aria-label="Monter : ${E(nm)}">▲</button>
        <button type="button" data-mv="1" ${i === c.extra.length - 1 ? 'disabled' : ''} title="Descendre" aria-label="Descendre : ${E(nm)}">▼</button>
        <button type="button" data-rm="1" title="Retirer" aria-label="Retirer : ${E(nm)}">✕</button></li>`;
    }).join('');
    const taken = new Set(c.extra);
    let opts = '', sect = '', buf = '';
    const flush = () => { if (buf) opts += `<optgroup label="${E(sect)}">${buf}</optgroup>`; buf = ''; };
    for (const it of SLASH_ITEMS) {
      if (it.nest) continue;
      if (it.sect) { flush(); sect = it.sect; continue; }
      if (!it.id || it.sym || it.spec === 'sym' || taken.has(it.id) || !usable(it)) continue;
      buf += `<option value="${E(it.id)}">${E(infoOf(it).name)}</option>`;
    }
    flush();
    const full = c.extra.length >= MAX_EXTRA;
    return `${rows ? `<ul class="tbp-list">${rows}</ul>` : '<div class="tbp-empty">Aucun bouton pour l’instant. Ajoutez par exemple « Tableau » ou « Définition » : un clic insère le bloc à l’endroit du curseur, sans passer par « / ».</div>'}
      <div class="tbp-add set-inline">${full ? `<span>Maximum atteint (${MAX_EXTRA} boutons).</span>` : `<select id="tbp-add" aria-label="Bloc à ajouter à la barre d’outils"><option value="">Ajouter un bloc…</option>${opts}</select><button type="button" id="tbp-addbtn" class="cta ghost small" disabled>Ajouter</button>`}</div>`;
  }
  function settingsHTML() {
    return `<div class="set-sect"><div class="po-label">Outils affichés</div>
        <div class="po-hint" style="margin:0 0 10px">Décochez les outils dont vous n’avez pas besoin : ils disparaissent de la barre. Les raccourcis clavier continuent de fonctionner.</div>
        ${toolsHTML()}</div>
      <div class="set-sect"><div class="po-label">Boutons d’insertion</div>
        <div class="po-hint" style="margin:0 0 10px">Ajoutez jusqu’à ${MAX_EXTRA} blocs (tableau, encadré, définition, formule…) à la barre d’outils : un clic les insère à l’endroit du curseur. Ils sont masqués en lecture seule.</div>
        <div id="tbp-extra">${listHTML()}</div></div>
      <div class="set-sect"><div class="po-row" style="align-items:center; gap:10px"><button type="button" id="tbp-reset" class="cta ghost small" ${isCustom() ? '' : 'disabled'}>Rétablir la barre par défaut</button><span class="po-hint" style="margin:0">Barre d’origine d’Alixo, sans bouton d’insertion. S’applique à tous vos appareils.</span></div></div>`;
  }
  function bindSettings(root) {
    const wrap = root.querySelector('#tbp-extra');
    const resetBtn = root.querySelector('#tbp-reset');
    const syncReset = () => { if (resetBtn) resetBtn.disabled = !isCustom(); };
    const drawList = focusSel => {
      wrap.innerHTML = listHTML(); bindList(); syncReset();
      if (focusSel) { const f = wrap.querySelector(focusSel); if (f && !f.disabled) f.focus(); else { const g = wrap.querySelector('#tbp-add, .tbp-row button:not(:disabled)'); if (g) g.focus(); } }
    };
    function bindList() {
      const sel = wrap.querySelector('#tbp-add');
      const addBtn = wrap.querySelector('#tbp-addbtn');
      if (sel && addBtn) sel.addEventListener('change', () => { addBtn.disabled = !sel.value; });
      if (sel && addBtn) addBtn.addEventListener('click', () => {
        const id = sel.value; if (!id) return;
        const c = read(); if (c.extra.length >= MAX_EXTRA || c.extra.includes(id)) return;
        c.extra.push(id); write(c);
        drawList('#tbp-add');
      });
      wrap.querySelectorAll('.tbp-row').forEach(row => {
        const id = row.dataset.id;
        row.addEventListener('click', e => {
          const b = e.target.closest('button'); if (!b || b.disabled) return;
          const c = read(); const i = c.extra.indexOf(id); if (i < 0) return;
          if (b.dataset.rm) { c.extra.splice(i, 1); write(c); drawList('.tbp-row button'); return; }
          const j = i + (+b.dataset.mv || 0); if (j < 0 || j >= c.extra.length) return;
          [c.extra[i], c.extra[j]] = [c.extra[j], c.extra[i]]; write(c);
          drawList(`.tbp-row[data-id="${CSS.escape(id)}"] button[data-mv="${b.dataset.mv}"]`);
        });
      });
    }
    bindList();
    root.querySelector('#tbp-tools').addEventListener('change', e => {
      const inp = e.target.closest('input[data-key]'); if (!inp) return;
      const c = read(); const k = inp.dataset.key;
      c.hidden = c.hidden.filter(x => x !== k);
      if (!inp.checked) c.hidden.push(k);
      write(c); syncReset();
    });
    if (resetBtn) resetBtn.addEventListener('click', () => {
      delete state.settings.toolbar; save(); apply();
      root.innerHTML = settingsHTML(); bindSettings(root);
      const first = root.querySelector('#tbp-tools input'); if (first) first.focus();
      toast('Barre d’outils d’origine rétablie');
    });
  }

  /* clic sur un bouton d'insertion */
  const tb0 = tbar();
  if (tb0) tb0.addEventListener('click', e => {
    const b = e.target.closest('[data-tbblock]'); if (!b) return;
    const it = catalog().find(x => x.id === b.dataset.tbblock);
    if (it && usable(it)) insertSlashFromToolbar(it.id);
  });

  apply();
  return { apply, settingsHTML, bindSettings };
})();
