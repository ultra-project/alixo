/* ============================================================
   Alixo Share — lecteur d'un lien de partage SANS compte (1.59.0)
   Chargé juste APRÈS js/share.js. Quand personne n'est connecté et que
   l'adresse porte ?join=<code> (ou alixo://join/<code> sur PC), le
   visiteur lit le partage en lecture seule : connexion Firebase anonyme,
   « ticket » linktickets/{uid} = { code, ts }, puis lecture de
   sharelinks/{code} et des sous-collections docs / imgs / files du
   partage (les règles comparent le ticket au code du partage). La fiche
   shares/{sid} elle-même (membres, invitations, e-mail du propriétaire)
   n'est jamais lue. Pour modifier, commenter ou copier, il faut un
   compte : chaque action renvoie à l'écran de connexion, l'adresse garde
   ?join=<code>, et la connexion enchaîne sur AlixoShare.joinByCode
   (rôle du lien, confirmation, adhésion).

   Même interface que window.AlixoShare (façade « guest ») : l'application
   ne distingue le visiteur que par AlixoShare.guest === true.
   1.64.0 : chaque étape de l'ouverture a un délai, et un échec est classé (classify) : consultation sans compte
   indisponible, réseau, délai, trop de tentatives, lien introuvable, erreur inconnue (code affiché pour l'assistance).
   Le compte anonyme ne survit ni à un échec ni à la fermeture de l'onglet (dropGuest : ticket puis compte supprimés), et une
   connexion anonyme encore en vol est attendue avant toute nouvelle tentative ou ouverture de l'écran de connexion (settled).
   Tests : scripts/v1590-lienpublic-test.js, scripts/v1640-lienpublic-erreurs-test.js
   ============================================================ */
'use strict';

window.AlixoShareView = (() => {
  const CODE_RE = /^[A-Za-z0-9]{20}$/;
  const A = window.AlixoAuth;
  const OFF = window.AlixoShare;   // façade « sans compte » de js/share.js (enabled: false, fonctions pures : cleanDoc, readChunks…)
  const KINDS = ['doc', 'folder', 'event', 'file'];
  const kindThe = k => (k === 'folder' ? 'le dossier' : k === 'file' ? 'le fichier' : k === 'event' ? 'l’événement' : 'la séance');
  const tint = () => (typeof DEFAULT_TINT === 'string' ? DEFAULT_TINT : '#4f66e0');
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const denied = err => /permission-denied/.test(String((err && err.code) || ''));

  /* le lecteur n'a de sens que sans compte, avec Firestore et la façade de share.js chargées */
  function available() {
    return !!(A && A.isConfigured && OFF && OFF.enabled === false && typeof OFF.cleanDoc === 'function'
      && window.firebase && firebase.firestore && window.AlixoApp);
  }

  let db = null, uid = '', installed = false;
  /* lien en cours : { code, sid, meta, docs: Map(id → séance), files: Map(id → fiche), unsubs, status, opened, gotDocs, gotFiles, msg,
     reason (cause de l'échec, voir classify), detail (code d'erreur affiché pour l'assistance), retry (avis gardé pendant « Réessayer ») } */
  let cur = null;
  const STATUS_LOADING = 'loading', STATUS_READY = 'ready', STATUS_INVALID = 'invalid', STATUS_REVOKED = 'revoked', STATUS_ERROR = 'error';
  /* 1.59.0 : lien créé avant la 1.59 (sharelinks/{code}.anon absent) : il ne s'ouvre qu'avec un compte */
  const STATUS_ACCOUNT = 'account';
  /* 1.64.0 : la consultation sans compte est refusée par le service (connexion anonyme non activée, ticket refusé) : réessayer
     n'y change rien, seul un compte ouvre le partage */
  const STATUS_UNAVAILABLE = 'unavailable';
  /* délai accordé à chaque étape de l'ouverture (connexion anonyme, ticket, lecture du lien) ; réglable pour les tests */
  let stepTimeout = 15000;
  const ERR_CODE_RE = /^[a-z0-9/_-]{1,60}$/i;
  const MSG_UNKNOWN = 'Une erreur inattendue s’est produite. Réessayez ; si le problème persiste, écrivez à contact@alixoapp.com';
  /* information du visiteur (RGPD art. 13, DSA art. 16) : identifiant anonyme, responsabilité de l'auteur du partage, signalement */
  const LEGAL_HTML = '<div class="po-hint shv-legal">Consultation sans compte : pour ouvrir un lien, Alixo attribue au visiteur un identifiant technique anonyme, sans nom ni e-mail, supprimé au plus tard 30 jours après. Le contenu est publié sous la responsabilité de la personne qui le partage. <a href="https://alixoapp.com/confidentialite.html#lien-sans-compte" target="_blank" rel="noopener">Confidentialité</a> · <a href="mailto:contact@alixoapp.com?subject=Signalement%20d%E2%80%99un%20contenu%20partag%C3%A9">Signaler un contenu</a></div>';

  /* ---------------- compte anonyme du visiteur ---------------- */
  /* opérations encore en vol : connexions anonymes (une tentative abandonnée par within continue en arrière-plan) et suppressions
     du compte anonyme. settled() attend leur règlement, au plus SETTLE_MAX ms (jamais plus que le délai d'une étape). */
  const pending = new Set();
  const SETTLE_MAX = 4000;
  const track = p => { pending.add(p); const done = () => pending.delete(p); p.then(done, done); return p; };
  function settled() {
    if (!pending.size) return Promise.resolve();
    return new Promise(resolve => { const t = setTimeout(resolve, Math.min(SETTLE_MAX, stepTimeout)); Promise.allSettled([...pending]).then(() => { clearTimeout(t); resolve(); }); });
  }
  const isGuest = u => !!u && u.isAnonymous === true;
  /* tentative encore utile : en cours d'ouverture ou partage affiché */
  const live = () => !!cur && (cur.status === STATUS_LOADING || cur.status === STATUS_READY);
  /* connexion anonyme d'une tentative. Si elle n'aboutit qu'après l'abandon de la tentative (délai dépassé) : un compte est
     connecté → on n'y touche pas ; une nouvelle tentative est en cours → elle reprendra ce visiteur ; sinon le compte anonyme,
     devenu inutile, est supprimé. */
  function signInGuest() {
    const p = Promise.resolve().then(() => A.signInAnonymously());
    track(p).then(() => { const u = A.user(); if (isGuest(u) && !live()) dropGuest(); }, () => {});
    return p;
  }
  /* supprime le ticket puis le compte anonyme lui-même (RGPD : rien ne reste côté service) ; repli sur la déconnexion si la
     suppression échoue. JAMAIS un compte non anonyme (contrôle strict, refait juste avant la suppression).
     now : fermeture de l'onglet — tout part tout de suite, sans attendre la réponse du ticket. */
  function dropGuest(now) {
    const u = A.user();
    if (!isGuest(u)) return Promise.resolve(false);
    const id = u.uid;
    if (uid === id) uid = '';
    let ticket = Promise.resolve();
    try { if (db && id) ticket = Promise.resolve(db.collection('linktickets').doc(id).delete()).catch(() => {}); } catch { /* hors ligne */ }
    const del = async () => {
      const c = A.user();
      if (!isGuest(c) || c.uid !== id) return false;   // une vraie connexion a remplacé le visiteur : rien à défaire
      try { if (typeof c.delete !== 'function') throw new Error('suppression indisponible'); await c.delete(); return true; }
      catch (err) { console.warn('Share (lecteur, compte anonyme) :', (err && err.code) || err); try { A.signOutGuest(); } catch { /* déjà déconnecté */ } return false; }
    };
    return track(now ? del() : ticket.then(del));
  }
  /* écran de connexion : jamais tant qu'une connexion anonyme peut encore aboutir (elle remplacerait le compte tout juste ouvert) */
  function toAuth(btn) {
    if (!pending.size) { A.openAuthOverlay(); return; }
    if (btn) { if (btn.disabled) return; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    settled().then(() => { if (btn && btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } A.openAuthOverlay(); });
  }

  /* ---------------- ouverture ---------------- */
  async function open(code, again) {
    code = String(code || '').trim();
    if (!available()) return false;
    if (!CODE_RE.test(code)) { toast('Ce lien de partage n’est pas valide'); return false; }
    if (cur && cur.code === code && cur.status !== STATUS_INVALID && cur.status !== STATUS_ERROR && cur.status !== STATUS_UNAVAILABLE) { AlixoApp.openSharedHome(); return true; }
    stop();
    /* « Réessayer » : l'avis précédent reste affiché, bouton désactivé, le temps de la nouvelle tentative */
    const retry = again === true && cur && cur.code === code && cur.status === STATUS_ERROR ? { msg: cur.msg, detail: cur.detail } : null;
    const me = cur = { code, sid: '', meta: null, docs: new Map(), files: new Map(), unsubs: [], status: STATUS_LOADING, opened: false, gotDocs: false, gotFiles: false, msg: '', reason: '', detail: '', retry, tm: null };
    install();
    AlixoApp.openSharedHome();
    let stage = 'auth';   // étape en cours : auth (connexion anonyme), ticket (linktickets/{uid}), link (sharelinks/{code})
    try {
      if (!db) db = firebase.firestore();
      /* une tentative précédente (connexion anonyme en vol, compte en cours de suppression) se règle d'abord : jamais deux
         connexions anonymes à la fois */
      await settled();
      if (cur !== me) return false;
      const cred = await within(signInGuest());
      if (cur !== me) return false;   // remplacé entre-temps
      if (A.user() && !isGuest(A.user())) return false;   // un compte s'est connecté entre-temps : il n'écrit pas de ticket
      uid = (cred && cred.user && cred.user.uid) || (A.user() && A.user().uid) || '';
      if (!uid) throw Object.assign(new Error('Connexion anonyme sans identifiant'), { code: 'alixo/no-uid' });
      /* le ticket d'abord : les règles de lecture du contenu le comparent au code du partage (ts : heure du serveur, exigée) */
      stage = 'ticket';
      await within(db.collection('linktickets').doc(uid).set({ code, ts: firebase.firestore.FieldValue.serverTimestamp() }));
      if (cur !== me) return false;
      stage = 'link';
      const s = await within(db.collection('sharelinks').doc(code).get());
      if (cur !== me) return false;
      const l = s.exists ? s.data() : null;
      if (!l || !OFF.safeId(l.sid)) { fail(STATUS_INVALID, '', 'notfound'); return false; }
      /* lien antérieur à la 1.59 (ou propriétaire n'ayant pas confirmé la consultation sans compte) : les règles refuseraient la
         lecture ; on n'écoute rien et on renvoie vers la connexion */
      if (l.anon !== true) { cur.sid = l.sid; fail(STATUS_ACCOUNT, ''); return false; }
      cur.sid = l.sid; cur.retry = null;
      cur.meta = { sid: l.sid, title: str(l.title, 200) || 'Partage', owner: str(l.ownerPseudo, 24), role: 'read', kind: KINDS.includes(l.kind) ? l.kind : '', color: tint(), isOwner: false };
      listen();
      return true;
    } catch (err) {
      console.error('Share (lecteur, étape ' + stage + ') :', err);
      if (cur !== me) return false;
      const k = classify(err, stage);
      fail(k.status, k.msg, k.reason, k.detail);
      return false;
    }
  }
  /* une étape qui ne répond pas dans le délai lève { code: 'alixo/timeout' } (la connexion anonyme abandonnée reste suivie : signInGuest) */
  function within(p) {
    let t = null;
    const late = new Promise((_, reject) => { t = setTimeout(() => reject(Object.assign(new Error('Délai dépassé'), { code: 'alixo/timeout' })), stepTimeout); });
    return Promise.race([Promise.resolve(p), late]).finally(() => clearTimeout(t));
  }
  /* 1.64.0 : cause d'un échec de l'ouverture → { status, reason, msg, detail }. Seul le code de l'erreur est lu (jamais son message) */
  function classify(err, stage) {
    const c = String((err && err.code) || '').replace(/^firestore\//, '');
    const of = (status, reason, msg, detail) => ({ status, reason, msg, detail: detail || '' });
    if (c === 'auth/operation-not-allowed' || c === 'auth/admin-restricted-operation' || (c === 'permission-denied' && stage === 'ticket'))
      return of(STATUS_UNAVAILABLE, 'unavailable', 'Ce partage ne peut pas s’ouvrir sans compte pour le moment. Connectez-vous ou créez un compte gratuit pour le consulter.');
    if (c === 'permission-denied' && stage === 'link') return of(STATUS_INVALID, 'notfound', '');
    if (c === 'auth/too-many-requests' || c === 'resource-exhausted') return of(STATUS_ERROR, 'throttled', 'Trop de tentatives. Réessayez dans quelques minutes.');
    if (c === 'auth/network-request-failed' || c === 'unavailable' || !navigator.onLine) return of(STATUS_ERROR, 'network', 'Connexion impossible. Vérifiez votre connexion internet, ou désactivez votre bloqueur de publicité pour ce site, puis réessayez.');
    if (c === 'alixo/timeout' || c === 'deadline-exceeded') return of(STATUS_ERROR, 'timeout', 'Le service met trop de temps à répondre. Réessayez dans un instant.');
    const code = ERR_CODE_RE.test(c) ? c : '';
    return of(STATUS_ERROR, 'unknown', code ? MSG_UNKNOWN + ' en indiquant le code d’erreur.' : MSG_UNKNOWN + '.', code);
  }
  /* échec : plus rien n'est écouté, et le compte anonyme éventuel (échec postérieur à la connexion) est supprimé avec son ticket */
  function fail(status, msg, reason, detail) { if (!cur) return; stop(); cur.status = status; cur.msg = msg || ''; cur.reason = reason || ''; cur.detail = detail || ''; cur.retry = null; render(); dropGuest(); }

  /* ---------------- réception : docs et files du partage (jamais shares/{sid}, ni log, ni presence) ---------------- */
  function listen() {
    const ref = db.collection('shares').doc(cur.sid);
    const onErr = err => { console.error('Share (lecteur, réception) :', err); if (denied(err)) { if (cur && cur.status === STATUS_LOADING && !cur.gotDocs && !cur.gotFiles) { stop(); fail(STATUS_ACCOUNT, ''); } else revoked(); } else fail(STATUS_ERROR, 'Le contenu de ce partage n’a pas pu être chargé. Réessayez.'); };
    cur.unsubs.push(ref.collection('docs').onSnapshot(snap => {
      if (!cur) return;
      const next = new Map();
      (snap.docs || []).forEach(s => {
        const id = s.id; if (!OFF.safeId(id)) return;   // identifiant hors format Alixo : ignoré (jamais injecté dans un attribut)
        const raw = s.data(); if (!raw || typeof raw.data !== 'string') return;
        let parsed = null; try { parsed = JSON.parse(raw.data); } catch { return; }
        const d = OFF.cleanDoc(parsed, id, null); if (!d) return;   // même assainissement qu'une séance reçue par un membre
        OFF.stripOriginals(d);
        next.set(id, d);
      });
      const removed = [...cur.docs.keys()].filter(id => !next.has(id));
      cur.docs = next; cur.gotDocs = true;
      afterSnapshot(removed);
    }, onErr));
    cur.unsubs.push(ref.collection('files').onSnapshot(snap => {
      if (!cur) return;
      const next = new Map();
      (snap.docs || []).forEach(s => {
        const id = s.id; if (!OFF.safeId(id)) return;
        const m = s.data(); if (!m || typeof m.name !== 'string' || !m.name || typeof m.chunks !== 'number' || m.chunks < 1) return;
        next.set(id, { id, sid: cur.sid, name: m.name.slice(0, 200), size: typeof m.size === 'number' ? m.size : 0, mime: str(m.mime, 100), folderId: OFF.safeId(m.folderId) ? m.folderId : null, createdAt: m.createdAt || 0, updatedAt: m.updatedAt || 0, chunks: m.chunks });
      });
      cur.files = next; cur.gotFiles = true;
      afterSnapshot([]);
    }, onErr));
    /* sans réponse de l'une des deux écoutes (hors ligne, cache), on ouvre quand même avec ce qu'on a au bout de 6 s */
    cur.tm = setTimeout(() => { if (cur && cur.status === STATUS_LOADING) { cur.gotDocs = cur.gotFiles = true; afterSnapshot([]); } }, 6000);
  }
  function afterSnapshot(removed) {
    if (removed.length) {
      if (removed.includes(currentDocId)) { toast('Cette séance n’est plus partagée'); showLibrary(); }
      openTabs = openTabs.filter(id => !removed.includes(id)); renderTabs();
    }
    if (cur.status === STATUS_LOADING && cur.gotDocs && cur.gotFiles) { cur.status = STATUS_READY; clearTimeout(cur.tm); }
    if (cur.status === STATUS_READY && !cur.opened) { cur.opened = true; autoOpen(); return; }
    render();
  }
  /* une seule séance et aucun fichier : on l'ouvre directement ; sinon la page « Partagés avec moi » à plat */
  function autoOpen() {
    const docs = [...cur.docs.values()];
    if (docs.length === 1 && !cur.files.size && !currentDocId) { openDoc(docs[0].id); return; }
    AlixoApp.openSharedHome(); render();
  }
  function stop() {
    if (!cur) return;
    for (const u of cur.unsubs) { try { u(); } catch { /* déjà coupée */ } }
    cur.unsubs = []; clearTimeout(cur.tm);
  }
  /* le propriétaire a désactivé le lien (les règles refusent désormais la lecture) */
  function revoked() {
    if (!cur) return;
    stop();
    const mine = new Set(cur.docs.keys());
    cur.docs = new Map(); cur.files = new Map();
    cur.status = STATUS_REVOKED;
    openTabs = openTabs.filter(id => !mine.has(id)); renderTabs();
    if (currentDocId && mine.has(currentDocId)) showLibrary();
    AlixoApp.openSharedHome();
    toast('Le propriétaire a désactivé le lien', { duration: 6000 });
    dropGuest();
  }

  /* ---------------- rendu ---------------- */
  function render() { if (!currentDocId && libMode === 'shared') renderSharedHome(); }
  const accountBtn = (label, cls) => `<button class="cta ${cls || ''}" type="button" data-shv="account">${label}</button>`;
  function renderSharedHome() {
    const root = $('#lib-shared'); if (!root || !cur) return;
    const meta = cur.meta || {};
    /* retry : faux (pas de bouton), vrai (« Réessayer »), 'busy' (tentative en cours : bouton désactivé, avis non réannoncé) ;
       detail : code d'erreur montré en petit pour l'assistance (déjà filtré par ERR_CODE_RE, échappé ici) */
    /* bouton principal : « Réessayer » quand il existe (se connecter ne répare ni une coupure ni un délai), sinon le compte */
    const notice = (title, text, retry, detail, account) => `<div class="sh-section shv-notice"><div class="shv-card"><div class="shv-msg"${retry === 'busy' ? '' : ' role="alert"'}><h3>${title}</h3><p>${text}</p>${detail ? `<div class="shv-errcode">Code d’erreur : ${esc(detail)}</div>` : ''}</div><div class="shv-actions">${retry ? `${accountBtn('Se connecter', 'ghost')}<button class="cta" type="button" data-shv="retry"${retry === 'busy' ? ' disabled aria-busy="true"' : ''}>${retry === 'busy' ? 'Nouvelle tentative…' : 'Réessayer'}</button>` : accountBtn(account || 'Se connecter')}</div>${LEGAL_HTML}</div></div>`;
    if (cur.status === STATUS_ACCOUNT) { root.innerHTML = notice('Un compte Alixo est nécessaire', 'Ce partage n’est consultable qu’avec un compte Alixo. Connectez-vous ou créez un compte : vous le rejoindrez avec le droit choisi par son propriétaire.', false); return; }
    if (cur.status === STATUS_INVALID) { root.innerHTML = notice('Lien introuvable', 'Vérifiez que l’adresse est complète. Si elle l’est, son propriétaire a peut-être désactivé le lien : demandez-lui-en un nouveau. Vous avez un compte Alixo ? Connectez-vous : les partages que vous avez acceptés sont dans « Partagés avec moi ».', false); return; }
    if (cur.status === STATUS_REVOKED) { root.innerHTML = notice('Le propriétaire a désactivé le lien', 'Ce partage n’est plus consultable par ce lien. Demandez-lui un nouveau lien, ou une invitation sur votre compte Alixo.', false); return; }
    if (cur.status === STATUS_UNAVAILABLE) { root.innerHTML = notice('Consultation sans compte indisponible', esc(cur.msg), false, '', 'Se connecter ou créer un compte'); return; }
    if (cur.status === STATUS_ERROR) { root.innerHTML = notice('Impossible d’ouvrir ce lien', esc(cur.msg || MSG_UNKNOWN + '.'), true, cur.detail); return; }
    if (cur.status === STATUS_LOADING && cur.retry) { root.innerHTML = notice('Impossible d’ouvrir ce lien', esc(cur.retry.msg || MSG_UNKNOWN + '.'), 'busy', cur.retry.detail); return; }
    const head = `<div class="sh-section sh-banner"><div class="sh-invite shv-banner"><div class="sh-ico">${esc(((meta.owner || '').trim()[0] || '?').toUpperCase())}</div><div class="sh-txt"><b>${meta.owner ? '@' + esc(meta.owner) : 'Un membre d’Alixo'} partage ${kindThe(meta.kind)} « ${esc(meta.title || '')} »</b><span>Lecture seule · vous consultez sans compte. Pour modifier, commenter ou copier, créez un compte : le lien reste valable.</span></div>${accountBtn('Créer un compte', 'small')}</div></div>`;
    if (cur.status === STATUS_LOADING) { root.innerHTML = head + '<div class="sh-section"><div class="po-hint">Chargement du partage…</div></div>'; return; }
    const docs = [...cur.docs.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const files = [...cur.files.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
    let html = head + '<div class="sh-section">';
    if (!docs.length && !files.length) html += '<div class="sh-empty">Rien à afficher pour l’instant.<br>Le propriétaire doit ouvrir Alixo, connecté, pour envoyer ses séances.</div>';
    if (docs.length) html += `<div class="sh-grid">${docs.map(d => {
      const first = (d.blocks || []).find(b => ['p', 'callout', 'quote', 'li'].includes(b.type));
      const isSl = d.kind === 'slides', isBd = d.kind === 'board', isQz = d.kind === 'quiz', isSh = d.kind === 'sheet';
      const nBd = isBd ? (d.items || []).filter(it => it.t !== 'arrow').length : 0, nQz = isQz ? (d.questions || []).length : 0, nSl = (d.slides || []).length;
      const sub = isSl ? `Présentation · ${nSl} diapositive${nSl > 1 ? 's' : ''}` : isBd ? `Planche · ${nBd} élément${nBd > 1 ? 's' : ''}` : isQz ? `Quiz · ${nQz} question${nQz > 1 ? 's' : ''}` : isSh ? 'Tableur' : esc(first ? stripTags(first.text).slice(0, 140) : '');
      return `<button class="sh-card" data-shdoc="${esc(d.id)}" style="--mc:${esc(tint())}"><h3>${isSl ? SLIDES_ICON : isBd ? BOARD_ICON : isQz ? QUIZ_ICON : ''}${esc(d.titre || 'Sans titre')}</h3><div class="preview" style="font-size:12.5px;color:var(--ink-2)">${sub}</div><div class="meta"><span class="sh-role read">lecture</span>${meta.owner ? `<span>par ${esc(meta.owner)}</span>` : ''}${d.updatedAt ? `<span>${fmtDate(d.updatedAt)}</span>` : ''}</div></button>`;
    }).join('')}</div>`;
    if (files.length) html += `${docs.length ? '<div class="sh-stitle" style="margin-top:14px">Fichiers partagés</div>' : ''}<div class="sh-grid">${files.map(f => `<button class="sh-card sh-filecard" data-shfile="${esc(f.id)}" data-sid="${esc(f.sid)}" style="--mc:${esc(tint())}"><h3>${window.AlixoFiles ? AlixoFiles.iconHTML(f.name) : ''}${esc(f.name)}</h3><div class="preview" style="font-size:12.5px;color:var(--ink-2)">${window.AlixoFiles ? esc(AlixoFiles.fmtSize(f.size)) : ''}</div><div class="meta"><span class="sh-role read">lecture</span>${meta.owner ? `<span>par ${esc(meta.owner)}</span>` : ''}</div></button>`).join('')}</div>`;
    html += LEGAL_HTML + '</div>';
    root.innerHTML = html;
  }
  function onHomeClick(e) {
    if (!cur) return;
    const act = e.target.closest('[data-shv]');
    if (act) {
      /* lien invalide, révoqué ou en erreur : « Se connecter » mène droit à l'écran de connexion ; partage lisible : la boîte « compte nécessaire » */
      if (act.dataset.shv === 'account') { if (cur.status === STATUS_READY || cur.status === STATUS_LOADING) requireAccount(); else toAuth(act); }
      /* « Réessayer » : une tentative à la fois (bouton désactivé tout de suite, puis rendu « Nouvelle tentative… » par open) */
      else if (act.dataset.shv === 'retry') { if (act.disabled || cur.status !== STATUS_ERROR) return; act.disabled = true; act.setAttribute('aria-busy', 'true'); open(cur.code, true); }
      return;
    }
    const fbtn = e.target.closest('[data-shfile]');
    if (fbtn) { openSharedFile(fbtn.dataset.sid, fbtn.dataset.shfile); return; }
    const dbtn = e.target.closest('[data-shdoc]');
    if (dbtn && docById(dbtn.dataset.shdoc)) openDoc(dbtn.dataset.shdoc);
  }

  /* ---------------- compte requis ---------------- */
  function requireAccount() {
    const k = cur && cur.meta ? cur.meta.kind : '';
    openDialog({
      id: 'shareov', cls: 'share-dlg narrow', eyebrow: 'Alixo Share',
      title: 'Un compte Alixo est nécessaire',
      sub: 'Vous consultez ce partage sans compte, en lecture seule.',
      body: `<div class="po-hint">Créez un compte ou connectez-vous pour modifier, commenter ou copier ${kindThe(k)} dans votre bibliothèque. Le lien reste ouvert après la connexion : vous rejoindrez le partage avec le droit que son propriétaire a choisi.</div>`,
      foot: '<button class="cta ghost" type="button" data-dlg-close>Plus tard</button><span class="dlg-spacer"></span><button class="cta" id="shv-account" type="button">Créer un compte ou se connecter</button>',
      onMount: (card, close) => { card.querySelector('#shv-account').addEventListener('click', () => { close(); toAuth(); }); }
    });
  }

  /* ---------------- accès pour l'application (même interface qu'AlixoShare) ---------------- */
  function docById(id) { return (cur && cur.docs.get(id)) || null; }
  function infoFor(id) { const d = docById(id); return d && cur.meta ? { sid: cur.sid, title: cur.meta.title, owner: cur.meta.owner, ownerPseudo: cur.meta.owner, role: 'read', kind: cur.meta.kind || 'doc', color: tint() } : null; }
  function shareMeta(sid) { return cur && cur.meta && sid === cur.sid ? Object.assign({}, cur.meta) : null; }
  function sharedFilesIn(sid) { return cur && sid === cur.sid ? [...cur.files.values()] : []; }
  function sharedFileById(sid, id) { return (cur && sid === cur.sid && cur.files.get(id)) || null; }
  /* image d'une séance du partage (AlixoImages.get) : une data URL image/* seulement */
  async function fetchImage(iid) {
    if (!cur || !cur.sid || !OFF.safeId(iid)) return null;
    try { const s = await db.collection('shares').doc(cur.sid).collection('imgs').doc(iid).get(); const raw = s.exists ? s.data() : null; return raw && OFF.isImageDataUrl(raw.data) ? raw.data : null; }
    catch (err) { if (denied(err)) revoked(); return null; }
  }
  async function fetchFile(sid, id, onProgress) {
    if (!cur || sid !== cur.sid || !OFF.safeId(id)) return null;
    try { return await OFF.readChunks(db.collection('shares').doc(sid).collection('files').doc(id), onProgress); }
    catch (err) { console.error('Share (lecteur, fichier) :', err); if (denied(err)) revoked(); return null; }
  }
  function openSharedFile(sid, id) {
    const f = sharedFileById(sid, id);
    if (!f) { toast('Ce fichier n’est pas disponible'); return; }
    if (!window.AlixoFiles) { toast('Module de fichiers indisponible'); return; }
    AlixoFiles.openShared(f);
  }

  /* la façade remplace window.AlixoShare (OFF) : tout ce que l'application appelle quand `enabled` est vrai existe, en lecture ou sans effet */
  function install() {
    if (installed) return; installed = true;
    document.body.classList.add('guest');
    if (!document.querySelector('meta[name="robots"]')) { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m); }
    const home = $('#lib-shared'); if (home) { home.addEventListener('click', onHomeClick); home.addEventListener('contextmenu', e => e.preventDefault()); }
    const none = () => {}, nul = () => null, empty = () => [];
    window.AlixoShare = Object.assign({}, OFF, {
      enabled: true, guest: true, code: () => (cur ? cur.code : ''),
      docById, sharedDocs: () => (cur ? [...cur.docs.values()] : []), canWrite: () => false, infoFor, tintFor: nul, labelFor: id => (docById(id) ? 'Partagé' : ''),
      fetchImage, fetchFile, sharedFilesIn, sharedFileById, shareMeta, openSharedFile, renderSharedHome,
      syncStatus: id => (docById(id) ? { state: 'readonly', peers: 0, err: '' } : null),
      peersFor: empty, setPresence: none, noteOpened: none, onLocalSave: none,
      openShared: () => AlixoApp.openSharedHome(),
      openInfo: requireAccount, copyToLibrary: requireAccount, openShareFor: requireAccount, openShareDialog: requireAccount, openShareManager: requireAccount,
      accessFor: nul, sharedFolders: empty, sharedDocsAlone: empty, sharedFolderView: nul, mySharesOf: empty, colorFor: () => '#33658a',
      me: () => ({ uid: '', email: '', name: 'Visiteur' }), setOrg: none, orgShares: empty, invites: empty, pendingCount: () => 0,
      pseudo: () => '', setPseudo: async () => false, ensurePseudo: async () => '', leaveEvent: none, eventDeleted: none,
      setLink: async () => null, inviteDirect: async () => null, afterInvite: none,
      joinByCode: async c => open(c)
    });
  }

  /* 1.59.0 : à la fermeture de l'onglet, le ticket et la session anonyme ne servent plus. 1.64.0 : le compte anonyme lui-même est
     supprimé (au mieux, sans attendre) — la déconnexion seule le laissait au nettoyage du service. Le Worker billing purge de
     toute façon ce qui reste après 7 jours. Un compte non anonyme n'est jamais touché (dropGuest). */
  function leave() { dropGuest(true); }

  /* ---------------- démarrage : ?join=<code> sans session, ou alixo://join/<code> (PC sans compte) ---------------- */
  if (available()) {
    const code = A.guestCode ? A.guestCode() : '';
    if (code) setTimeout(() => open(code), 0);
    if (window.alixoDesktop && window.alixoDesktop.onDeepLink) window.alixoDesktop.onDeepLink(url => { const j = String(url || '').match(/^alixo:\/\/join\/([A-Za-z0-9]{20})(?:[/?#]|$)/); if (j) open(j[1]); });
    window.addEventListener('pagehide', () => { if (cur) leave(); });
  }

  return { available, open: code => open(code), code: () => (cur ? cur.code : ''), status: () => (cur ? cur.status : ''), reason: () => (cur ? cur.reason : ''),
    /* tests : délai d'une étape de l'ouverture, en ms (entre 50 ms et 60 s) */
    setStepTimeout: ms => { if (Number.isFinite(ms) && ms >= 50 && ms <= 60000) stepTimeout = ms; return stepTimeout; } };
})();
