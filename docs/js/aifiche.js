/* ============================================================
   Alixo — Fiche de révision (Alixo+) : la carte « Fiche de révision » du panneau Alixo AI (js/coco.js) ouvre une fenêtre
   (#cocofiche, openDialog). AlixoAI (js/alixoai.js, tâche 'sheet') lit le document et rédige une fiche en sections typées,
   dessinées en « plan de métro » (app/aifiche.css) : panneau de tête d'abord, puis les sections une à une pendant la génération.
   - headHTML : le panneau (lignes, titre, question) ; secHTML / rawSec : gabarit de chaque type (classes fi-*), une ligne de
     couleur et un numéro romain par partie (data-l, calculés au rendu), un arrêt par point ; forkHTML : la comparaison, où la
     ligne se dédouble. NAMES : nom affiché de chaque type. Les anciens types idees, mots et exemples restent rendus.
   - Génération interrompue : les sections reçues restent, avec le message et « Réessayer » collés en bas (showError) ; « Copier le texte » copie ces sections (f.partial). À la fin, la
     fiche est redessinée sans perdre les réponses ouvertes, le focus ni la position (showFiche). say() : avancée annoncée.
   - « Se tester » : chaque question est un bouton qui révèle sa réponse (aria-expanded, aria-controls) ; un clic sur le
     terme d'une définition demande à Coco de l'expliquer.
   - LES BLOCS SONT LE SEUL STOCKAGE : la fiche terminée devient une séance (aiFrom.kind = 'fiche', rangée dans Artéfacts) ;
     sheetBlocks(f) l'écrit en blocs, fromBlocks(d) la relit. openDoc(d) rouvre la fenêtre sur une fiche enregistrée, sans
     génération — aussi pour les fiches d'avant et celles de la barre Coco (aiFrom.as = 'fiche').
   - insertion à la fin de la séance, copie du texte, impression couleur (#coco-print, aifiche.css).
   Sécurité : tout texte du modèle ou d'une séance passe par md() (esc() puis **gras** / `code`) ou esc() ; une séance est
   relue dans un document inerte (DOMParser), en texte seulement.
   Chargé APRÈS app.js, aiquiz.js (docText) et AVANT coco.js : utilise les globales (findDoc, folderPath, state, save, openDoc,
   openDialog, renderBlocks, specAllowed, todayKey, toast, esc, uid, AlixoAI).
   ============================================================ */
'use strict';

window.AlixoFiche = (() => {
  const S = s => String(s ?? '').trim();
  const DLG = 'cocofiche';
  const NAMES = { retenir: 'À retenir', idees: 'Les grandes idées', definitions: 'Définitions', comparer: 'Comparer', etapes: 'Étapes', dates: 'Dates clés', chiffres: 'Chiffres clés', formules: 'Formules', references: 'Références', mots: 'Mots-clés', pieges: 'Pièges à éviter', astuce: 'Pour s’en souvenir', exemples: 'Exemples', tester: 'Se tester' };
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
  const PARTS = ['partie', 'idees', 'exemples'];   // lignes { text } | { ex }
  /* types en deux colonnes : [clé, valeur], puis en-tête du tableau dans la séance */
  const KEYED = {
    dates: ['date', 'text', 'Date', 'Événement'], formules: ['date', 'text', 'Nom', 'Formule'],
    chiffres: ['term', 'def', 'Valeur', 'Ce qu’elle mesure'], references: ['term', 'def', 'Référence', 'Apport'],
    pieges: ['faux', 'vrai', 'On croit', 'En réalité']
  };
  const ICON = window.AlixoAIQuiz ? AlixoAIQuiz.ICON : '';
  const I = {
    doc: '<svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/></svg>',
    print: '<svg viewBox="0 0 24 24"><path d="M7 8V3h10v5M7 17H4v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6h-3"/><rect x="7" y="14" width="10" height="7"/></svg>',
    replay: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3L20 8M20 4v4h-4"/><path d="M20 12a8 8 0 0 1-14 5.3L4 16M4 20v-4h4"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>'
  };
  /* un astérisque isolé (« a * b ») n'est pas de l'italique */
  const md = t => { t = String(t ?? '').replace(/(^|\s)\*(?=\s)/g, '$1\uE000'); return (window.AlixoCoco ? AlixoCoco.md.inline(t) : esc(t)).replace(/\uE000/g, '*'); };
  /* formule : ni italique ni code, seulement le gras (« _ » et « * » sont des signes de calcul) */
  const mdF = t => esc(String(t ?? '').replace(/`/g, '')).replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>');
  const secTitle = sec => (sec.type === 'partie' ? S(sec.title) || 'Partie' : (NAMES[sec.type] || 'Partie') + (S(sec.title) ? ' : ' + S(sec.title) : ''));
  const full = f => ((f && f.sections) || []).filter(x => x && x.items && x.items.length);
  const srcReadOnly = d => !!(typeof isSharedDoc === 'function' && isSharedDoc(d.id) && !(window.AlixoShare && AlixoShare.canWrite(d.id)));
  const isDoc = d => !d.kind || d.kind === 'doc';
  /* texte brut d'un bloc : analyse inerte (DOMParser), jamais d'innerHTML */
  const strip = h => { try { return (new DOMParser().parseFromString(String(h ?? ''), 'text/html').body.textContent || '').trim(); } catch { return ''; } };
  const confirmNew = () => (typeof confirmDialog === 'function' ? confirmDialog({ title: 'Remplacer cette fiche par une nouvelle ?', text: 'La fiche actuelle reste dans Artéfacts.', ok: 'Nouvelle fiche', danger: false }) : Promise.resolve(window.confirm('Remplacer cette fiche par une nouvelle ? La fiche actuelle reste dans Artéfacts.')));

  /* l'état de la fiche d'une session de coco.js */
  function ficheState(session) {
    if (session.fiche) return session.fiche;
    const f = { result: null, partial: null, gen: null, done: false, error: '', root: null, card: null, close: null, session };
    session.fiche = f;
    return f;
  }

  /* ---------------- la fenêtre ---------------- */
  function openWin(session) {
    if (!session || !window.openDialog) return;
    const f = ficheState(session);
    if (f.root && document.getElementById(DLG)) return;
    const d = session.d; const canInsert = isDoc(d) && !srcReadOnly(d);
    openDialog({ id: DLG, cls: 'wide coco-dlg coco-fiche-dlg', eyebrow: 'Alixo AI · ' + esc(session.title), title: 'Fiche de révision',
      body: `<div class="fiche-wrap"><p class="fi-sr" role="status"></p><div class="aq-scope fiche-gen" hidden></div><article class="fiche" hidden></article></div>`,
      foot: `${canInsert ? `<button class="cta" type="button" data-fi="insert" title="Ajouter la fiche à la fin de cette séance (titres, encadrés, tableaux, listes) — Ctrl+Z pour annuler">${I.doc}Insérer à la fin de la séance</button>` : ''}
        <button class="cta ${canInsert ? 'ghost' : ''}" type="button" data-fi="newdoc" title="Créer une séance « Fiche de révision » dans le même dossier">${I.doc}Nouvelle séance</button>
        <button class="cta ghost" type="button" data-fi="copy">${I.copy}Copier le texte</button>
        <button class="cta ghost" type="button" data-fi="print" title="Imprimer ou enregistrer en PDF, en couleur">${I.print}Imprimer / PDF</button>
        <button class="cta ghost" type="button" data-fi="regen" title="Demander une nouvelle fiche à Alixo AI">${I.replay}Nouvelle fiche</button>
        <span class="dlg-spacer"></span><button class="cta ghost" type="button" data-dlg-close>Fermer</button>`,
      onMount(card, close) {
        f.root = card.querySelector('.fiche'); f.card = card; f.close = close;
        card.addEventListener('click', e => onClick(e, f));
        if (f.result && f.done) { showFiche(f); syncNewdocBtn(f); } else generate(f);
      },
      onClose() { if (f.gen) cancel(f); f.root = null; f.card = null; f.close = null; } });
  }
  /* fiche enregistrée (séance aiFrom) : même fenêtre, relue depuis ses blocs, sans génération */
  function openSaved(d) {
    d = d && (findDoc(d.id) || d); if (!d || !window.openDialog) return;
    const from = d.aiFrom && typeof d.aiFrom === 'object' ? d.aiFrom : {}, src = from.docId ? findDoc(from.docId) : null;
    const f = { result: fromBlocks(d), gen: null, done: true, error: '', root: null, card: null, close: null, saved: d, session: { d, title: S(from.title) || (src ? S(src.titre) : '') } };
    openDialog({ id: DLG, cls: 'wide coco-dlg coco-fiche-dlg', eyebrow: 'Alixo AI' + (f.session.title ? ' · ' + esc(f.session.title) : ''), title: 'Fiche de révision',
      body: '<div class="fiche-wrap"><article class="fiche" hidden></article></div>',
      foot: `<button class="cta" type="button" data-fi="edit" title="Ouvrir la séance qui contient cette fiche">${I.doc}${srcReadOnly(d) ? 'Ouvrir la séance' : 'Modifier la fiche'}</button>
        <button class="cta ghost" type="button" data-fi="copy">${I.copy}Copier le texte</button>
        <button class="cta ghost" type="button" data-fi="print" title="Imprimer ou enregistrer en PDF, en couleur">${I.print}Imprimer / PDF</button>
        <span class="dlg-spacer"></span><button class="cta ghost" type="button" data-dlg-close>Fermer</button>`,
      onMount(card, close) {
        f.root = card.querySelector('.fiche'); f.card = card; f.close = close;
        card.addEventListener('click', e => onClick(e, f));
        showFiche(f);
        const body = card.querySelector('.dlg-body'); if (body) { body.tabIndex = -1; body.focus({ preventScroll: true }); }   // les flèches font défiler la fiche
      },
      onClose() { f.root = null; f.card = null; f.close = null; } });
  }
  function onClick(e, f) {
    const inFiche = el => !!(el && f.root && f.root.contains(el));
    const q = e.target.closest('.fi-q'); if (inFiche(q)) { toggleAnswer(q); return; }
    const term = e.target.closest('[data-term]'); if (inFiche(term)) { askWord(f, term); return; }
    const b = e.target.closest('[data-fi]'); if (!b) return;
    const a = b.dataset.fi;
    if (a === 'cancel') { cancel(f); if (f.close) f.close(); return; }
    if (a === 'retry') { generate(f); return; }
    if (a === 'regen') { if (f.done && f.result) confirmNew().then(y => { if (y && f.card) generate(f); }); else generate(f); return; }
    if (a === 'copy' && f.partial) { copy(f, b); return; }
    if (!f.done || !f.result) return;
    if (a === 'insert') { insert(f.session, 'append'); return; }
    if (a === 'newdoc') { insert(f.session, 'new'); return; }
    if (a === 'copy') { copy(f, b); return; }
    if (a === 'print') { printFiche(f); return; }
    if (a === 'edit') goSaved(f);
  }
  function goSaved(f) {
    const id = f.saved && f.saved.id; if (!id) return;
    if (f.close) f.close();
    if (!(typeof doc === 'function' && doc() && doc().id === id)) openDoc(id);
  }
  function toggleAnswer(q) {
    const a = document.getElementById(q.getAttribute('aria-controls')); if (!a) return;
    const on = q.getAttribute('aria-expanded') !== 'true';
    q.setAttribute('aria-expanded', on ? 'true' : 'false'); a.hidden = !on;
  }
  /* un terme → question à Coco dans le fil. Pendant ou après une génération, la fenêtre reste ouverte (le message dit où lire
     la réponse) ; depuis une fiche enregistrée, la séance s'ouvre avec le panneau de Coco. */
  function askWord(f, el) {
    const w = S(el.textContent); if (!w || !window.AlixoCoco) return;
    let s = f.session;
    if (f.saved) {
      goSaved(f); AlixoCoco.open(f.saved);
      s = AlixoCoco.current; if (!s || s.d.id !== f.saved.id) return;   // Alixo+ requis
    }
    if (!f.saved && s.gen) { toast('Coco répond déjà à une question. Fermez la fiche pour lire.', { duration: 5000 }); return; }   // send() arrêterait la réponse en cours
    AlixoCoco.send(`Explique-moi « ${w} »`, s);
    if (!f.saved) toast('Coco répond dans la conversation. Fermez la fiche pour lire.', { duration: 5000 });
  }
  const setButtons = (f, on) => { if (!f.card) return; f.card.querySelectorAll('.dlg-foot [data-fi]').forEach(b => { b.disabled = b.dataset.fi === 'regen' ? !!f.gen : !on && !(b.dataset.fi === 'copy' && f.partial); }); };

  /* ---------------- génération progressive ---------------- */
  /* zone role="status" permanente de la fenêtre ; léger différé : elle doit exister avant de changer pour être lue */
  function say(f, t) {
    clearTimeout(f.sayTimer);
    f.sayTimer = setTimeout(() => { const el = f.card && f.card.querySelector('.fiche-wrap > [role="status"]'); if (el) el.textContent = t; }, 120);
  }
  const genFocused = f => { const g = f.card && f.card.querySelector('.fiche-gen'); return !!(g && g.contains(document.activeElement)); };   // « Annuler », focus d'origine de la fenêtre
  const focusCancel = f => { const b = f.card && f.card.querySelector('.fiche-gen [data-fi="cancel"]'); if (b) b.focus({ preventScroll: true }); };
  function showGen(f, partial) {
    const g = f.card && f.card.querySelector('.fiche-gen'); if (!g) return;
    const had = genFocused(f);
    g.hidden = false; g.classList.toggle('partial', !!partial);
    g.innerHTML = `<div class="aq-gen"><div class="aq-orb"><span></span><span></span><span></span><em>${ICON}</em></div>
      <div class="aq-gtxt"><b class="aq-gstep">${partial ? 'La suite arrive…' : 'Lecture du cours…'}</b><p class="aq-gsub">Alixo AI rédige la fiche ${window.AlixoAI && AlixoAI.online && AlixoAI.online() ? 'en ligne (le texte du cours est envoyé à Claude, Anthropic)' : 'sur cet ordinateur'} : l’essentiel, les parties du cours, les définitions, les pièges et de quoi se tester. Les sections apparaissent une à une.</p></div>
      <div class="aq-gbar"><i style="width:${partial ? 60 : 8}%"></i></div>
      <button type="button" class="aq-btn ghost" data-fi="cancel">Annuler</button></div>`;
    if (had) focusCancel(f);
  }
  function hideGen(f) { const g = f.card && f.card.querySelector('.fiche-gen'); if (g) { g.hidden = true; g.innerHTML = ''; } }
  async function generate(f) {
    const s = f.session;
    if (f.gen) return;
    if (!window.AlixoAI) return;
    const gen = { token: AlixoAI.newToken(), sections: [] }; f.gen = gen; f.done = false; f.error = ''; f.partial = null; f.savedId = null;   // 1.55 : une nouvelle fiche = un nouvel artéfact
    f.result = { title: s.title ? 'Fiche de révision — ' + s.title : 'Fiche de révision', resume: '', probleme: '', sections: [] };
    const got = f.result;   // rempli au fil de la réponse
    const had = !!(f.root && f.root.contains(document.activeElement));   // « Réessayer »
    if (f.root) { f.root.hidden = true; f.root.innerHTML = ''; }
    showGen(f, false); setButtons(f, false); if (had) focusCancel(f);
    say(f, 'Alixo AI lit le cours et rédige la fiche.');
    try {
      const res = await AlixoAI.run('sheet', { title: s.title, text: s.text }, { token: gen.token, onHead: h => {
        if (f.gen !== gen) return;
        Object.assign(f.result, { title: S(h.title) || f.result.title, resume: S(h.resume), probleme: S(h.probleme) });
        showHead(f);
      }, onItem: (sec, i) => {
        if (f.gen !== gen) return;
        f.result.sections[i] = sec;
        appendSection(f, sec);
        const el = f.card && f.card.querySelector('.aq-gstep'); if (el) el.textContent = `« ${secTitle(sec)} » rédigée — la suite arrive…`;
        say(f, `Section ${i + 1} rédigée : ${secTitle(sec).replace(/\*\*|`/g, '')}.`);
        const bar = f.card && f.card.querySelector('.aq-gbar i'); if (bar) bar.style.width = Math.min(90, 20 + 12 * (i + 1)) + '%';
      } });
      if (f.gen !== gen) return;
      f.gen = null;
      f.result = { title: S(res.title) || f.result.title, resume: S(res.resume), probleme: S(res.probleme), sections: full(res), truncated: !!res.truncated, tokIn: res.tokIn, tokOut: res.tokOut, model: res.model };
      if (!f.result.sections.length) throw new Error('Fiche vide — réessayez.');
      f.done = true;
      showFiche(f);
      say(f, `Fiche prête : ${f.result.sections.length} section${f.result.sections.length > 1 ? 's' : ''}.`);
      autoSave(f);   // 1.55 : rangée dans Artéfacts
      if (window.AlixoCoco) AlixoCoco.post({ role: 'note', text: `Fiche prête : « ${f.result.title} » (${f.result.sections.length} section${f.result.sections.length > 1 ? 's' : ''})`, actions: [{ name: 'fiche-open' }].concat(isDoc(s.d) && !srcReadOnly(s.d) ? [{ name: 'fiche-insert' }] : []) }, s);
    } catch (err) {
      if (f.gen !== gen) return;
      f.gen = null; f.error = err && err.message || String(err);
      f.done = false; f.result = null; f.partial = full(got).length ? got : null;   // à lire et à copier seulement
      showError(f);
    }
  }
  function cancel(f) { if (f.gen) { AlixoAI.cancel(f.gen.token); f.gen = null; } f.result = f.done ? f.result : null; f.partial = null; hideGen(f); setButtons(f, f.done); }
  /* sans section affichée : écran d'erreur ; sinon les sections restent et la lecture n'est pas
     déplacée : le message est collé en bas de la fenêtre (.fi-stopped, coco.css) */
  function showError(f) {
    const had = genFocused(f), partial = !!(f.root && !f.root.hidden && f.root.querySelector('.fi-sec'));
    const body = f.card && f.card.querySelector('.dlg-body'), top = () => f.root.getBoundingClientRect().top, y = partial ? top() : 0;
    hideGen(f); setButtons(f, false); say(f, '');   // role="alert" parle à sa place
    if (!f.root) return;
    f.root.hidden = false;
    const text = partial ? `<div><b>La fiche s’est interrompue.</b><p>${esc(f.error || '')}</p><p>Les sections reçues restent lisibles. Réessayer recommence la fiche depuis le début.</p></div>` : `<div class="aq-eico ko">✕</div><b>Ça n’a pas marché.</b><p>${esc(f.error || '')}</p>`;
    const html = `<div class="aq-scope${partial ? ' fi-stopped' : ''}" role="alert"><div class="aq-empty aq-err">${text}<div class="aq-actions"><button type="button" class="aq-btn primary" data-fi="retry">${I.replay}<span>Réessayer</span></button></div></div></div>`;
    if (partial) f.root.insertAdjacentHTML('beforeend', html); else f.root.innerHTML = html;
    if (partial && body && body.scrollTop > 0) body.scrollTop += top() - y;   // le bandeau d'avancée a disparu au-dessus
    if (!had) return;
    const b = partial ? body : f.root.querySelector('[data-fi="retry"]'); if (!b) return;
    if (partial) b.tabIndex = -1;   // les flèches font défiler les sections reçues
    b.focus({ preventScroll: true });
  }
  /* la fiche complète (tête et sections définitives). Déjà dessinée section par section : pas de seconde apparition, et le
     lecteur garde ses réponses ouvertes, son focus (terme ou question) et sa position. */
  function showFiche(f) {
    const drawn = !!(f.root && !f.root.hidden), had = genFocused(f), top = () => (f.root.querySelector('.fi-sec') || f.root).getBoundingClientRect().top, y = drawn ? top() : 0;
    const marks = () => { const seen = {}; return [...f.root.querySelectorAll('.fi-q, [data-term]')].map(el => { const k = (el.matches('.fi-q') ? 'q ' : 't ') + el.textContent; seen[k] = (seen[k] || 0) + 1; return { el, k: k + ' ' + seen[k] }; }); };
    const before = drawn ? marks() : [], open = before.filter(m => m.el.getAttribute('aria-expanded') === 'true').map(m => m.k), focus = before.find(m => m.el === document.activeElement);
    hideGen(f); setButtons(f, true);
    if (!f.root) return;
    f.root.outerHTML = ficheHTML(f.result, { source: f.session.title, still: drawn });
    f.root = f.card.querySelector('.fiche');
    const body = f.card.querySelector('.dlg-body');
    let target = null;
    if (drawn) for (const m of marks()) { if (open.includes(m.k)) toggleAnswer(m.el); if (focus && focus.k === m.k) target = m.el; }
    if (drawn && body && body.scrollTop > 0) body.scrollTop += top() - y;   // au-dessus : le bandeau d'avancée a disparu, le panneau a gagné ses lignes
    if (!target && (had || focus) && body) { body.tabIndex = -1; target = body; }   // « Annuler » n'existe plus : les flèches font défiler la fiche
    if (target) target.focus({ preventScroll: true });
  }
  /* pendant la génération : la fiche devient visible dès que sa tête est écrite */
  function showHead(f) {
    if (!f.root) return;
    if (f.root.hidden) {
      f.root.hidden = false; f.parts = 0;
      f.root.innerHTML = headHTML(f.result, f.session.title); showGen(f, true);
      return;
    }
    const h = f.root.querySelector('.fi-head'); if (h) h.outerHTML = headHTML(f.result, f.session.title);
  }
  function appendSection(f, sec) {
    if (!f.root) return;
    if (f.root.hidden) showHead(f);
    const html = secHTML(sec, sec.type === 'partie' ? f.parts++ : 0), head = f.root.querySelector('.fi-head');
    if (sec.type === 'retenir' && head) head.insertAdjacentHTML('afterend', html); else f.root.insertAdjacentHTML('beforeend', html);
  }

  /* ---------------- rendu (app/aifiche.css) ---------------- */
  let seq = 0;   // identifiants des réponses (aria-controls), uniques dans la page
  const LINES = 6;   // couleurs de ligne (data-l, aifiche.css), reprises en boucle au-delà
  const sv = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ARROW = sv('<path d="M3 12h17M13 5l7 7-7 7"/>');
  /* pastille des sections qui ne sont pas des parties : un signe, ou un dessin quand aucun signe ne convient */
  const BADGES = {
    definitions: '=', references: '§', chiffres: '%', formules: 'Σ', tester: '?', exemples: '+', etapes: ARROW,
    comparer: sv('<path d="M6 21V3M6 14c0-5 12-3 12-11"/>'), dates: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
    astuce: sv('<path d="M9 20h6M12 3a6 6 0 0 0-3.5 11V16h7v-2A6 6 0 0 0 12 3Z"/>'), idees: sv('<path d="M5 7h14M5 12h14M5 17h9"/>'), mots: sv('<path d="M5 7h14M5 12h14M5 17h9"/>')
  };
  /* espaces insécables devant la ponctuation double et « % » (à l'affichage seulement : les blocs gardent le texte reçu) */
  const typo = h => h.replace(/ (?=[?!:;%»](?:[\s<.,)]|$))/g, '\u00a0').replace(/« /g, '«\u00a0');
  function headHTML(f, source) {
    const lines = full(f).filter(x => x.type === 'partie').map((x, i) => `<i data-l="${i % LINES}">${ROM[i] || i + 1}</i>`).join('');
    return typo(`<header class="fi-head"><div class="fi-sign"><div class="fi-run">${lines ? `<div aria-hidden="true" style="display:contents">${lines}</div>` : ''}<span>${source ? esc(source) : 'Fiche de révision'}</span></div>
      <h2>${esc(f.title)}</h2>${f.resume ? `<p class="fi-resume">${md(f.resume)}</p>` : ''}</div>${f.probleme ? `<p class="fi-prob">${ARROW}<span><span class="fi-sr">La question : </span>${md(f.probleme)}</span></p>` : ''}</header>`);
  }
  /* o : { source, still (sans animation), print } */
  function ficheHTML(f, o = {}) {
    let n = 0; const all = full(f), secs = all.filter(x => x.type === 'retenir').concat(all.filter(x => x.type !== 'retenir'));   // « À retenir » toujours en tête
    const notes = (f.truncated ? '<p class="fi-note">Cette fiche s’arrête avant la fin : la réponse a atteint la longueur maximale.</p>' : '')
      + (f.hiddenBlocks && !o.print ? `<p class="fi-note">${f.hiddenBlocks > 1 ? `${f.hiddenBlocks} éléments de la séance ne figurent` : '1 élément de la séance ne figure'} pas ici (image, graphique…).</p>` : '');
    return `<article class="fiche${o.still ? ' fi-still' : ''}">${headHTML(f, o.source)}${secs.map(x => secHTML(x, x.type === 'partie' ? n++ : 0)).join('')}${notes}
      <footer class="fi-foot">Fiche préparée par Alixo AI${o.source ? ` à partir de « ${esc(o.source)} »` : ''}, à relire avec le cours.</footer>
    </article>`;
  }
  const up = t => String(t ?? '').replace(/^((?:\*\*)?)([a-zà-ÿœæ])(?=[a-zà-ÿœæ’'\s])/, (m, b, c) => b + c.toUpperCase());   // « extinction d’un droit » → majuscule ; « eR », « pH » intacts
  const exText = t => String(t ?? '').replace(/^(?:\*\*exemple\s*:\s*\*\*|exemple\s*:)\s*(?=\S)/i, '');   // « Exemple : » est écrit devant : jamais deux fois
  const pointHTML = x => (x.ex ? `<li class="fi-ex"><b>Exemple : </b>${md(up(exText(x.ex)))}</li>` : `<li>${md(up(x.text))}</li>`);
  const termHTML = t => `<button type="button" data-term title="Demander à Coco d’expliquer ce terme">${md(t)}</button>`;
  /* comparaison : la première colonne donne le critère, chaque autre est une voie ; la première voie reste sur la ligne, les
     suivantes (k ≥ 1) s'en écartent (.fi-way, aifiche.css). Étroit : une étape par critère, les voies l'une sous l'autre. */
  function forkHTML(sec) {
    const heads = (sec.head || []).slice(1), way = k => (k ? '<i class="fi-way" aria-hidden="true"></i>' : ''), st = k => ` style="--k:${k};--v:${['var(--c)', 'var(--alt)', '#0a8196'][k] || 'var(--alt)'}"`;
    return `<div class="fi-fork"><table role="table"><thead role="rowgroup"><tr role="row">${heads.map((h, k) => `<th scope="col" role="columnheader"${st(k)}>${way(k)}${md(up(h))}</th>`).join('')}</tr></thead>
      <tbody role="rowgroup">${sec.items.map(r => `<tr role="row">${heads.map((h, k) => { const c = r.cells[k + 1]; return `<td role="cell"${st(k)}${c ? ' class="fi-at"' : ''}>${way(k)}<small class="fi-crit">${md(up(r.cells[0]))}</small><small class="fi-col">${md(up(h))}</small>${c ? md(up(c)) : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody>
      <tfoot aria-hidden="true"><tr>${heads.map((h, k) => `<td${st(k)}>${way(k)}</td>`).join('')}</tr></tfoot></table></div>`;
  }
  /* une section ; n = rang de la partie (0 pour « I ») */
  const secHTML = (sec, n) => typo(rawSec(sec, n));
  function rawSec(sec, n) {
    const L = sec.items || [], type = sec.type;
    if (type === 'retenir') return `<section class="fi-sec fi-key" data-k="retenir"><h3>${esc(NAMES.retenir)}</h3><ol role="list" style="--n:${L.length > 4 ? 3 : L.length}">${L.map(x => `<li>${md(up(x.text))}</li>`).join('')}</ol></section>`;
    const wrap = (cls, body) => {
      const part = type === 'partie', title = part ? S(sec.title) || 'Partie' : (type === 'etapes' || type === 'comparer') && S(sec.title) ? up(S(sec.title)) : NAMES[type] || 'Partie';
      return `<section class="fi-sec fi-line${cls ? ' ' + cls : ''}" data-k="${esc(type)}"${part ? ` data-l="${n % LINES}"` : ''}><div class="fi-num" aria-hidden="true"><i>${part ? ROM[n] || n + 1 : BADGES[type] || '•'}</i></div><div class="fi-body"><h3>${esc(title)}</h3>${body}</div></section>`;
    };
    switch (type) {
      case 'partie': return wrap('fi-part', `<ul role="list" class="fi-stops">${L.map(pointHTML).join('')}</ul>`);
      case 'definitions': return wrap('', `<dl class="fi-defs">${L.map(x => (x.term ? `<div><dt>${termHTML(x.term)}</dt><dd>${md(up(x.def))}</dd></div>` : `<div><dd>${md(x.text)}</dd></div>`)).join('')}</dl>`);
      case 'mots': return wrap('', `<div class="fi-words">${L.map(x => termHTML(x.text)).join('')}</div>`);
      case 'comparer': return wrap('', forkHTML(sec));
      case 'etapes': return wrap('', `<ol role="list" class="fi-stops fi-steps">${L.map(x => `<li>${md(up(x.text))}</li>`).join('')}</ol>`);
      case 'dates': return wrap('', `<ul role="list" class="fi-stops fi-dates">${L.map(x => (x.date ? `<li${x.date.length > 24 ? ' class="long"' : ''}><b class="fi-k">${md(x.date)}</b><span>${md(up(x.text))}</span></li>` : `<li>${md(x.text)}</li>`)).join('')}</ul>`);
      case 'references': return wrap('', `<ul role="list" class="fi-refs">${L.map(x => (x.term ? `<li${x.term.length > 28 ? ' class="long"' : ''}><b>${md(x.term)}</b><span>${md(up(x.def))}</span></li>` : `<li><span class="fi-wide">${md(x.text)}</span></li>`)).join('')}</ul>`);
      case 'chiffres': return wrap('', `<div class="fi-stats">${L.map(x => (x.term ? `<div><b${x.term.length > 8 ? ' class="long"' : ''}>${md(x.term)}</b>${md(up(x.def))}</div>` : `<div>${md(x.text)}</div>`)).join('')}</div>`);
      case 'formules': return wrap('', `<div class="fi-forms">${L.map(x => `<div>${x.date ? `<b>${md(up(x.date))}</b>` : ''}<code>${mdF(x.text)}</code></div>`).join('')}</div>`);
      case 'pieges': return wrap('fi-trap', `<ul role="list">${L.map(x => (x.faux ? `<li><s><span class="fi-sr">On croit : </span>${md(up(x.faux))}</s>${ARROW}<b><span class="fi-sr">En réalité : </span>${md(up(x.vrai)).replace(/<\/?b>/g, '')}</b></li>` : `<li class="fi-one"><span>${md(up(x.text))}</span></li>`)).join('')}</ul>`);
      case 'astuce': return wrap('fi-tip', L.map(x => `<p>${md(up(x.text))}</p>`).join(''));
      case 'tester': {
        const id = 'fi-a' + (++seq) + '-';   // <span> : le bouton est en flex, le gras de la question n'y devient pas une colonne
        return wrap('fi-end', `<ol role="list" class="fi-quiz">${L.map((x, i) => `<li><button type="button" class="fi-q" aria-expanded="false" aria-controls="${id}${i}"><span>${md(up(x.q))}</span></button><p class="fi-a" id="${id}${i}" hidden>${md(up(x.r))}</p></li>`).join('')}</ol><p class="fi-answers"><b>Réponses</b> ${L.map((x, i) => `${i + 1}. ${md(up(x.r))}`).join(' ')}</p>`);
      }
      default: return wrap('', `<ul role="list" class="fi-stops">${L.map(pointHTML).join('')}</ul>`);   // idees, exemples
    }
  }

  /* ---------------- la fiche → blocs de séance ----------------
     o.numbered : « I. » écrit dans le titre des parties (séance-fiche, dont le plan automatique est coupé) ; sans lui, c'est le
     plan de la séance qui numérote les titres. */
  function sheetBlocks(f, o = {}) {
    const out = []; let part = 0;
    const add = b => out.push(Object.assign({ id: uid() }, b, typeof todayKey === 'function' ? { day: todayKey() } : {}));
    const h2 = t => add({ type: 'h', level: 2, text: esc(t) }), li = (t, lt) => add({ type: 'li', lt: lt || 'ul', text: t }), box = (ct, t) => add({ type: 'callout', ct, text: t });
    const lines = items => items.map(x => '- ' + md(x.text)).join('<br>');
    add({ type: 'h', level: 1, text: esc(f.title) });
    if (f.resume) add({ type: 'p', text: `<i>${md(f.resume)}</i>` });
    if (f.probleme) add({ type: 'p', text: `<b>La question :</b> ${md(f.probleme)}` });
    for (const sec of full(f)) {
      const type = sec.type, items = sec.items;
      if (type === 'retenir') { box('retenir', lines(items)); continue; }
      if (type === 'definitions') { items.forEach(x => box('definition', x.term ? `<b>${md(x.term)}</b> : ${md(x.def)}` : md(x.text))); continue; }
      if (type === 'astuce' && typeof specAllowed === 'function' && specAllowed('sante')) { box('mnemo', lines(items)); continue; }
      h2(type === 'partie' && o.numbered ? `${ROM[part] || part + 1}. ${secTitle(sec)}` : secTitle(sec));
      if (type === 'partie') part++;
      if (type === 'comparer') { add({ type: 'table', head: true, rows: [sec.head.map(md)].concat(items.map(r => r.cells.map(md))) }); continue; }
      if (type === 'tester') { add({ type: 'cards', cards: items.map(x => ({ t: md(x.q), x: md(x.r) })) }); continue; }
      if (type === 'mots') { add({ type: 'p', text: items.map(x => `<b>${md(x.text)}</b>`).join(' · ') }); continue; }
      const k = Object.prototype.hasOwnProperty.call(KEYED, type) ? KEYED[type] : null; let rows = null;
      for (const x of items) {   // les points sans clé restent des puces, à leur place dans la section
        if (k && x[k[0]]) {
          if (!rows) { rows = [[k[2], k[3]]]; add({ type: 'table', head: true, rows }); }
          rows.push([md(x[k[0]]), type === 'formules' ? mdF(x[k[1]]) : md(x[k[1]])]); continue;
        }
        rows = null;
        if (x.ex) box('exemple', md(x.ex)); else li(md(x.text), type === 'etapes' ? 'ol' : 'ul');
      }
    }
    return out;
  }

  /* ---------------- blocs de séance → fiche (inverse de sheetBlocks) ----------------
     Accepte aussi les fiches d'avant (encadrés, tableau des dates, « Les grandes idées ») et celles de la barre Coco (blocs
     libres) : un titre inconnu ouvre une partie, un bloc sans équivalent (image, graphique…) est compté dans hiddenBlocks. */
  function toMd(html) {
    const walk = (node, bold) => {
      let t = '';
      for (const c of node.childNodes) {
        if (c.nodeType === 3) { t += c.nodeValue.replace(/[^\S\n\u00a0\u202f]{2,}/g, ' ').replace(/[\u00a0\u202f]{3,}/g, '\u00a0'); continue; }   // longues suites d'espaces réduites : les expressions qui suivent restent rapides
        if (c.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/i.test(c.tagName)) continue;
        const tag = c.tagName.toUpperCase();
        if (tag === 'BR') { t += '\n'; continue; }
        const isB = tag === 'B' || tag === 'STRONG', x = walk(c, bold || isB);
        if (isB && !bold && x.trim() && !/[*\n]/.test(x)) { const a = x.trimStart(), z = a.trimEnd(); t += x.slice(0, x.length - a.length) + '**' + z + '**' + a.slice(z.length); }
        else if (tag === 'CODE' && x.trim() && !/[`\n]/.test(x)) t += '`' + x + '`';
        else if (/^(DIV|P|LI|UL|OL|H[1-6]|BLOCKQUOTE)$/.test(tag)) t += '\n' + x + '\n';
        else t += x;
      }
      return t;
    };
    /* réduites une seconde fois : des espaces répartis dans des balises voisines se recollent */
    try { return walk(new DOMParser().parseFromString(String(html ?? ''), 'text/html').body, false).replace(/[\u200B\uFEFF]/g, '').replace(/[^\S\n\u00a0\u202f]{2,}/g, ' ').replace(/[\u00a0\u202f]{3,}/g, '\u00a0').trim(); } catch { return ''; }
  }
  const inlineMd = h => toMd(h).split('\n').map(x => x.trim()).filter(Boolean).join(' ');
  const plainMd = h => inlineMd(h).replace(/\*\*|`/g, '');
  const linesMd = h => toMd(h).split('\n').map(x => x.trim().replace(/^[-•]\s+/, '')).filter(Boolean);
  /* titre de section exactement comme Alixo l'écrit (ou l'écrivait) → type ; tout autre titre est celui d'une partie */
  const headKey = t => S(t).toLowerCase().replace(/\u00a0/g, ' ').replace(/'/g, '’').replace(/\s*[!:]$/, '');
  const HEADS = Object.assign(Object.fromEntries(Object.entries(NAMES).map(([k, v]) => [headKey(v), k])), { 'pièges': 'pieges', 'astuce': 'astuce' });
  function headType(t) {
    let m;
    if ((m = /^[IVX]+\s*[.)]\s*(.*)$/.exec(t))) return { type: 'partie', title: m[1] };
    if ((m = /^(comparer|étapes)\s*:\s*(.+)$/i.exec(t))) return { type: m[1].toLowerCase() === 'comparer' ? 'comparer' : 'etapes', title: m[2] };
    const k = headKey(t); return Object.prototype.hasOwnProperty.call(HEADS, k) ? { type: HEADS[k], title: '' } : { type: 'partie', title: t };
  }
  /* onglet principal de la séance : ses blocs sont dans d.blocks quand il est affiché (docPages, app.js) */
  function mainBlocks(d) {
    const pages = Array.isArray(d.pages) ? d.pages : [], p = pages.find(x => x && x.id === 'main') || pages[0];
    return (p && p.id !== d.page && Array.isArray(p.blocks) ? p.blocks : d.blocks) || [];
  }
  function fromBlocks(d) {
    const blocks = mainBlocks(d).filter(b => b && typeof b === 'object');
    const f = { title: '', resume: '', probleme: '', sections: [] };
    let cur = null, lastSec = null, lost = 0;   // cur : section ouverte par le dernier titre ; lastSec : dernière section remplie
    const mk = (type, title) => { const s = { type, title: title || '', items: [] }; f.sections.push(s); return s; };
    const once = type => f.sections.find(s => s.type === type) || mk(type);
    const put = (s, x) => { s.items.push(x); lastSec = s; };
    const isPart = s => !!s && PARTS.includes(s.type);
    /* texte libre : dans la section du dernier titre, sinon dans « Les grandes idées » */
    const put1 = t => { if (!t) return; if (!cur || cur.type === 'comparer' || cur.type === 'tester') cur = once('idees'); put(cur, { text: t }); };
    const keyed = t => { const m = /^\*\*(.+?)\*\*\s*[:—–]\s*(.+)$/.exec(t) || /^([^:]{1,100}?)\s*:\s+(.+)$/.exec(t); return m ? { term: m[1].replace(/\*\*/g, ''), def: m[2] } : { text: t }; };
    const h1s = blocks.filter(b => b.type === 'h' && (+b.level || 1) === 1), firstText = blocks.find(b => b.type !== 'p' || plainMd(b.text));
    const titleBlock = h1s.length && h1s[0] === firstText && (h1s.length === 1 || plainMd(h1s[0].text) === S(d.titre)) ? h1s[0] : null;
    f.title = (titleBlock && plainMd(titleBlock.text)) || S(d.titre) || 'Fiche de révision';
    for (const b of blocks) {
      if (b === titleBlock || b.type === 'hr' || b.type === 'pb' || b.type === 'toc') continue;
      if (b.type === 'h') {
        const t = plainMd(b.text); if (!t) continue;
        if ((+b.level || 1) > 2 && isPart(cur)) { put(cur, { text: `**${t.replace(/\*/g, '')}**` }); continue; }
        const h = headType(t); cur = ['partie', 'comparer', 'etapes'].includes(h.type) ? mk(h.type, h.title) : once(h.type);
        continue;
      }
      if (b.type === 'p' || b.type === 'li' || b.type === 'quote') {
        const t = inlineMd(b.text) + (b.type === 'quote' && b.cite ? ' — ' + inlineMd(b.cite) : ''); if (!t.trim()) continue;
        if (b.type === 'p' && !f.sections.length) {
          const m = /^\*\*La question\s*:?\s*\*\*\s*:?\s*(.+)$/i.exec(t);
          if (m && !f.probleme) { f.probleme = m[1]; continue; }
          if (!f.resume) { f.resume = t; continue; }
        }
        if (b.type === 'p' && cur && cur.type === 'mots') { t.split(/\s+·\s+/).map(w => w.replace(/\*\*/g, '').trim()).filter(Boolean).forEach(w => put(cur, { text: w })); continue; }
        put1(t); continue;
      }
      if (b.type === 'callout') {
        const L = linesMd(b.text); if (!L.length) continue;
        if (b.ct === 'retenir' || b.ct === 'bilan' || b.ct === 'mnemo') { const s = once(b.ct === 'mnemo' ? 'astuce' : 'retenir'); L.forEach(t => put(s, { text: t })); }
        else if (b.ct === 'definition') put(once('definitions'), keyed(L.join(' ')));
        else if (b.ct === 'exemple' || b.ct === 'arret') { const s = isPart(cur) && (lastSec === cur || !cur.items.length) ? cur : once('exemples'); L.forEach(t => put(s, s.type === 'exemples' ? { text: t } : { ex: t })); }
        else L.forEach(put1);
        continue;
      }
      if (b.type === 'table') { lost += putTable(b); continue; }
      if (b.type === 'cards') {
        const L = (Array.isArray(b.cards) ? b.cards : []).map(c => ({ a: inlineMd(c && c.t), z: inlineMd(c && c.x) })).filter(c => c.a || c.z);
        const s = L.length ? once(cur && cur.type === 'tester' ? 'tester' : 'definitions') : null;
        L.forEach(c => { if (c.a && c.z) put(s, s.type === 'tester' ? { q: c.a, r: c.z } : { term: c.a, def: c.z }); else if (s.type === 'tester') lost++; else put(s, { text: c.a || c.z }); });
        continue;
      }
      lost++;   // image, graphique, formule, frise, document lié…
    }
    /* un tableau : reconnu à son en-tête, sinon au titre qui le précède, sinon une comparaison ; → éléments non repris */
    function putTable(b) {
      const rows = (Array.isArray(b.rows) ? b.rows : []).filter(Array.isArray).map(r => r.map(inlineMd)).filter(r => r.some(Boolean)); if (!rows.length) return 0;
      const label = rows[0].map(c => c.replace(/\*\*/g, '')).join('|');
      let type = rows[0].length === 2 ? Object.keys(KEYED).find(k => KEYED[k][2] + '|' + KEYED[k][3] === label) : '', from = 1;
      if (!type && rows[0].length === 2 && cur && Object.prototype.hasOwnProperty.call(KEYED, cur.type)) { type = cur.type; from = b.head ? 1 : 0; }
      if (type) {
        const s = once(type), k = KEYED[type];
        rows.slice(from).forEach(r => put(s, r[0] && r[1] ? { [k[0]]: type === 'pieges' ? r[0] : r[0].replace(/\*\*/g, ''), [k[1]]: r[1] } : { text: r[0] || r[1] }));
        return 0;
      }
      if (rows[0].length < 2 || rows.length < 2) { rows.forEach(r => put1(r.filter(Boolean).join(' : '))); return 0; }
      let s;
      if (cur && cur.type === 'comparer' && !cur.head) s = cur;
      else if (cur && cur.type === 'partie' && !cur.items.length) { s = cur; s.type = 'comparer'; }   // titre suivi d'un seul tableau
      else s = mk('comparer');
      s.head = rows[0]; rows.slice(1).forEach(r => put(s, { cells: r }));
      return Math.max(...rows.map(r => r.length)) > 4 ? 1 : 0;
    }
    const n = L => L.reduce((t, s) => t + s.items.length, 0);
    const out = window.AlixoAI ? AlixoAI.parse.boundSheet(f) : Object.assign(f, { truncated: false });
    delete out.open;
    out.hiddenBlocks = lost + n(f.sections) - n(out.sections) + f.sections.filter(s => s.type === 'partie' && !s.items.length).length;
    return out;
  }
  const mkPb = () => Object.assign({ id: uid(), type: 'pb' }, typeof todayKey === 'function' ? { day: todayKey() } : {});
  function insert(session, where) {
    const f = session && session.fiche && session.fiche.done ? session.fiche.result : null; if (!f) { toast('La fiche n’est pas prête'); return; }
    const closeWin = () => { if (session.fiche.close) session.fiche.close(); };
    if (where === 'append') {
      const d = findDoc(session.d.id); if (!d || !Array.isArray(d.blocks)) { toast('La séance n’existe plus'); return; }
      if (srcReadOnly(d)) { toast('Séance en lecture seule'); return; }
      const blocks = sheetBlocks(f), last = d.blocks[d.blocks.length - 1];
      if (last && last.type === 'p' && !strip(last.text)) d.blocks.pop();
      d.blocks.push(mkPb(), ...blocks);
      d.updatedAt = Date.now(); save();
      closeWin();
      openDoc(d.id);   // on revient sur la séance, le curseur au début de la fiche
      if (typeof renderBlocks === 'function') setTimeout(() => renderBlocks(blocks[0].id, 'start'), 30);
      toast('Fiche de révision ajoutée à la fin de la séance (Ctrl+Z pour annuler)', { duration: 6000 });
      return;
    }
    /* 1.55 : la fiche est déjà enregistrée automatiquement (Artéfacts) : on ouvre cette séance, sans doublon */
    const saved = savedDoc(session.fiche);
    if (saved) { closeWin(); openDoc(saved.id); return; }
    const nd = buildFicheDoc(session, f);
    state.docs.push(nd); save(); session.fiche.savedId = nd.id;
    closeWin();
    openDoc(nd.id);
    toast(`Séance « ${f.title} » créée`, { duration: 5000 });
  }
  /* 1.55 : une fiche générée devient AUTOMATIQUEMENT une séance (marquée aiFrom, rangée dans Artéfacts — js/artefacts.js),
     dans le dossier de la séance source, dès la fin de la génération ; « Nouvelle séance » ouvre ensuite ce document */
  function buildFicheDoc(session, f) {
    const d0 = findDoc(session.d.id) || session.d;
    return { id: uid(), folderId: (srcReadOnly(d0) || (typeof isSharedDoc === 'function' && isSharedDoc(d0.id))) ? null : (d0.folderId || null), titre: f.title, createdAt: Date.now(), updatedAt: Date.now(), pinned: false, prof: session.d.prof || '', font: 'verdana', blocks: sheetBlocks(f, { numbered: true }), planMode: 'none' /* « I. » est déjà dans le titre des parties */, aiFrom: { docId: session.d.id, title: session.title, at: Date.now(), kind: 'fiche' } };
  }
  const savedDoc = fs => (fs && fs.savedId ? state.docs.find(x => x.id === fs.savedId) || null : null);
  function autoSave(fs) {
    if (!fs || !fs.done || !fs.result || savedDoc(fs)) return;
    try {
      const nd = buildFicheDoc(fs.session, fs.result);
      state.docs.push(nd); save(); fs.savedId = nd.id;
      if (window.AlixoArtefacts && AlixoArtefacts.refresh) AlixoArtefacts.refresh();
      syncNewdocBtn(fs);
      toast(`Fiche enregistrée dans Artéfacts : « ${fs.result.title} » (généré par Alixo AI, à relire)`, { duration: 4000 });
    } catch (e) { console.error(e); }
  }
  function syncNewdocBtn(fs) {
    const b = fs && fs.card && fs.card.querySelector('[data-fi="newdoc"]'); if (!b) return;
    const on = !!savedDoc(fs);
    b.lastChild.textContent = on ? 'Modifier la fiche' : 'Nouvelle séance';
    b.title = on ? 'Ouvrir la séance qui contient cette fiche (rangée dans Artéfacts)' : 'Créer une séance « Fiche de révision » dans le même dossier';
  }

  /* ---------------- copie et impression ---------------- */
  const plain = t => String(t || '').replace(/\*\*|`/g, '');
  function itemText(type, x) {
    if (type === 'comparer') return x.cells.map(plain).join(' | ');
    if (type === 'tester') return `${plain(x.q)} → ${plain(x.r)}`;
    if (x.faux) return `${plain(x.faux)} → ${plain(x.vrai)}`;
    if (x.ex) return `Exemple : ${plain(exText(x.ex))}`;
    const k = x.term || x.date; return k ? `${plain(k)} : ${plain(x.term ? x.def : x.text)}` : plain(x.text);
  }
  function ficheText(f) {
    const L = [String(f.title || '').toUpperCase(), '']; let n = 0;
    if (f.resume) L.push(plain(f.resume), '');
    if (f.probleme) L.push('La question : ' + plain(f.probleme), '');
    for (const sec of full(f)) {
      L.push((sec.type === 'partie' ? (ROM[n++] || n) + '. ' : '') + secTitle(sec).toUpperCase());
      if (sec.type === 'comparer') L.push('• ' + sec.head.map(plain).join(' | '));
      sec.items.forEach((x, i) => L.push((sec.type === 'etapes' ? i + 1 + '. ' : '• ') + itemText(sec.type, x))); L.push('');
    }
    return L.join('\n').trim();
  }
  async function copy(f, btn) {
    try { await navigator.clipboard.writeText(ficheText(f.result || f.partial)); const t = btn.lastChild; t.textContent = 'Copié !'; clearTimeout(f.copyTimer); f.copyTimer = setTimeout(() => { t.textContent = 'Copier le texte'; }, 1500); }
    catch { toast('Copie impossible dans ce navigateur'); }
  }
  /* impression couleur dans la page même (#coco-print, règles dans aifiche.css). La classe n'agit qu'à l'impression : elle reste
     jusqu'à afterprint ; s'il ne vient pas (sur téléphone, print() rend la main avant l'aperçu), jusqu'au premier geste dans la page ou 60 s. */
  let endPrint = null;
  function printFiche(f) {
    if (!f.result) return;
    if (endPrint) endPrint();
    let box = document.getElementById('coco-print');
    if (!box) { box = document.createElement('div'); box.id = 'coco-print'; document.body.appendChild(box); }
    box.innerHTML = ficheHTML(f.result, { print: true, source: f.session.title });
    document.body.classList.add('coco-printing');
    const ENDS = ['afterprint', 'pointerdown', 'keydown'];
    const done = () => { clearTimeout(late); ENDS.forEach(e => window.removeEventListener(e, done, true)); document.body.classList.remove('coco-printing'); if (endPrint === done) endPrint = null; };
    const late = setTimeout(done, 60000);
    endPrint = done;
    ENDS.forEach(e => window.addEventListener(e, done, true));
    setTimeout(() => window.print(), 50);
  }

  /* une séance qui est une fiche (js/artefacts.js classe les documents de Coco) */
  const isFicheDoc = d => !!(d && d.aiFrom && typeof d.aiFrom === 'object' && isDoc(d) && window.AlixoArtefacts && AlixoArtefacts.kindOf(d) === 'fiche');

  return { openDialog: openWin, openDoc: openSaved, isFicheDoc, insert, ficheHTML, sheetBlocks, fromBlocks, ficheText, NAMES };
})();
