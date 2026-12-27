/* ============================================================
   Alixo — liaison avec le panneau d'administration (Firestore)
   - config/public        → annonces, dernière version (lu par tout compte connecté)
   - keys/{uid}           → accès IA attribué par l'administrateur (1.28 : { ai: clé, provider, endpoint, model } ;
                            un ancien champ `grok` (1.27) ou `gemini` est ignoré)
   - profiles/{uid}       → `disabled` : compte suspendu (posé par l'administrateur) ;
                            présence (`online`, `activity`, `lastSeen`) écrite ici (1.12) ;
                            1.26 : `storage` (tailles), `ageGroup`, `plusConsent` — lisible par le titulaire et les admins seulement
   - inbox/{uid}/msgs/{id} → messages directs de l'administrateur (1.12)
   - plans/{uid}          → Alixo+ (1.16) : { plus, until, since, by, note } posé par l'administrateur, une clé, ou
                            le serveur de paiement Stripe (1.30, by: 'stripe') ;
                            config/public.plusPrice / plusUrl / plusNote : l'offre affichée dans l'application ;
                            config/public.billingApi : adresse du serveur de paiement (billing/)
                            config/public.mcpApi : adresse du serveur MCP (mcp/, 1.56.0 — Paramètres › Intégrations)
                            config/public.aiApi : adresse du Worker alixo-ai (ai/) ; config/public.aiMode : « claude »
                            (AlixoAI en ligne, écrit par le Worker) ou « local » (AlixoAI sur l'ordinateur) → js/aicloud.js
   - billing/{uid}        → état de l'abonnement Stripe (1.30), écrit par le serveur, lu par le titulaire
   Règles Firestore : voir SETUP-COMPTES.md § 6 (panneau admin).
   Chargé APRÈS app.js, notify.js. Sans compte : inactif.
   ============================================================ */
'use strict';

window.AlixoCloud = (() => {
  const A = window.AlixoAuth;
  const acc = A && A.isConfigured && A.account();
  if (!acc || !window.firebase || !firebase.firestore) return { enabled: false, adminKey: () => '' };
  const uid = acc.uid;
  const db = firebase.firestore();
  /* 1.37 : l'IA d'Alixo est AlixoAI, intégrée à l'application — les accès serveur attribués par l'administration
     (documents keys/{uid} : fournisseur, adresse, modèle, clé) ne sont plus lus ni appliqués. adminKey() reste pour
     les appelants historiques et répond toujours « aucune clé ». */
  const ADMIN_CFG_LS = 'alixo.ai.admin' + A.storageSuffix();
  try { localStorage.removeItem(ADMIN_CFG_LS); } catch { /* stockage indisponible */ }
  const adminKey = () => '';
  const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* stockage indisponible */ } };
  const notify = n => { if (window.AlixoNotify) AlixoNotify.push(n); };
  const cmpVer = (a, b) => { const x = String(a || '').split('.').map(Number), y = String(b || '').split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  const permErr = err => /permission|insufficient/i.test(String(err && err.message));

  /* ---------------- annonces de l'administrateur + version disponible ---------------- */
  db.collection('config').doc('public').onSnapshot(snap => {
    const d = snap.exists ? snap.data() : null; if (!d) return;
    const anns = Array.isArray(d.announcements) ? d.announcements : [];
    for (const a of anns) {
      if (!a || !a.id || !a.title) continue;
      if (a.until && Date.now() > +a.until) continue;
      if (a.audience && a.audience !== 'all') {
        const p = state.settings.profil; const specs = p && Array.isArray(p.specialites) ? p.specialites : [];
        if (a.audience === 'sante' ? !specs.some(k => AlixoMed.HEALTH_KEYS.includes(k)) : !specs.includes(a.audience)) continue;
      }
      notify({ id: 'ann_' + a.id, kind: 'admin', title: a.title, text: a.text || '', ts: +a.ts || Date.now(), action: a.url ? { type: 'url', url: a.url } : null, silent: !!a.silent });
    }
    if (window.AlixoApp && AlixoApp.setPlusOffer) AlixoApp.setPlusOffer({ price: d.plusPrice || '', url: d.plusUrl || '', note: d.plusNote || '' });
    pubConf = { businessUrl: typeof d.businessUrl === 'string' && /^https:\/\//.test(d.businessUrl) ? d.businessUrl : '' };   // 1.33 : adresse du tableau de bord Alixo Business
    setBillingApi(d.billingApi || DEFAULT_BILLING_API);   // 1.30 : adresse du serveur de paiement (Stripe), réglable depuis le panneau admin
    if (d.mcpApi) setMcpApi(d.mcpApi); else setMcpApi(DEFAULT_MCP_API, true);   // 1.56.0 : adresse du serveur MCP (Paramètres › Intégrations), réglable depuis le panneau admin
    setAiApi(d.aiApi, d.aiMode);   // AlixoAI en ligne : adresse du Worker alixo-ai et mode publié (« claude » ou « local »), suivis à chaud
    if (d.latestVersion && window.AlixoApp && cmpVer(d.latestVersion, AlixoApp.version) > 0 && !(window.alixoDesktop && alixoDesktop.onUpdate)) {
      notify({ id: 'latest_' + d.latestVersion, kind: 'update', title: `Alixo ${d.latestVersion} est disponible`, text: d.latestNote || 'Téléchargez la nouvelle version depuis la page d’Alixo.', action: { type: 'url', url: d.downloadUrl || 'https://alixoapp.com/versions/' } });
    }
    /* 1.18 : fenêtre de mise à jour (au démarrage puis toutes les 6 h) ; bloquante sous la version minimale */
    updInfo = d.latestVersion && window.AlixoApp && cmpVer(d.latestVersion, AlixoApp.version) > 0
      ? { version: d.latestVersion, note: d.latestNote || '', url: d.downloadUrl || '', forced: !!(d.minVersion && cmpVer(d.minVersion, AlixoApp.version) > 0) }
      : null;
    if (!updInfo && window.AlixoApp && AlixoApp.closeUpdatePopup && !updReady) AlixoApp.closeUpdatePopup();
    updPrompt();
  }, err => { if (!permErr(err)) console.error('Cloud (config) :', err); });
  let updInfo = null, updReady = false;
  var pubConf = {};
  function updPrompt() {
    if (!updInfo || !window.AlixoApp || !AlixoApp.showUpdatePopup) return;
    if ($('#obov') || $('#authov') && !$('#authov').hidden) { setTimeout(updPrompt, 15000); return; }   // après le questionnaire de bienvenue / la connexion
    AlixoApp.showUpdatePopup(Object.assign({}, updInfo, updReady ? { state: 'downloaded' } : {}));
  }
  setInterval(updPrompt, 6 * 3600000);
  if (window.alixoDesktop && alixoDesktop.onUpdate) alixoDesktop.onUpdate(info => {
    if (!info || info.state !== 'downloaded') return;
    updReady = true;
    if (!updInfo) updInfo = { version: info.version || '', note: '', url: '', forced: false };
    if (info.version) updInfo.version = info.version;
    updPrompt();
  });

  /* ---------------- messages directs de l'administrateur (1.12) ----------------
     inbox/{uid}/msgs/{id} → { title, text, url, ts, by, popup }. Reçus en direct dans la cloche
     (et en fenêtre si l'administrateur l'a demandé) ; l'application note la réception et la lecture. */
  const MSG_SEEN_LS = 'alixo.inbox.seen' + A.storageSuffix();
  let msgSeen = {}; try { msgSeen = JSON.parse(lsGet(MSG_SEEN_LS) || '{}') || {}; } catch { msgSeen = {}; }
  const inboxRef = db.collection('inbox').doc(uid).collection('msgs');
  function showMessagePopup(id, m) {
    if ($('#msgov')) $('#msgov').remove();
    const ov = document.createElement('div'); ov.id = 'msgov';
    ov.innerHTML = `<div class="ob-card msg-card"><div class="ob-step">Message de l’administrateur d’Alixo${m.by ? ' · ' + esc(m.by) : ''}</div><h2 class="ob-title">${esc(m.title || 'Message')}</h2>
      <p class="ob-sub msg-text">${esc(m.text || '')}</p>
      <div class="ob-foot"><span class="msg-when">${new Date(+m.ts || Date.now()).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span><span>${m.url ? `<button class="cta ghost" id="msg-url" type="button">Ouvrir le lien</button> ` : ''}<button class="cta ob-next" id="msg-ok" type="button">J’ai compris</button></span></div></div>`;
    document.body.appendChild(ov);
    const done = () => { ov.remove(); markRead(id); };
    ov.querySelector('#msg-ok').addEventListener('click', done);
    const u = ov.querySelector('#msg-url'); if (u) u.addEventListener('click', () => { if (window.alixoDesktop && alixoDesktop.openExternal) alixoDesktop.openExternal(m.url); else window.open(m.url, '_blank', 'noopener'); done(); });
  }
  function markRead(id) {
    if (msgSeen[id] === 'read') return;
    msgSeen[id] = 'read'; lsSet(MSG_SEEN_LS, JSON.stringify(msgSeen));
    inboxRef.doc(id).set({ readAt: Date.now() }, { merge: true }).catch(() => {});
  }
  inboxRef.onSnapshot(snap => {
    snap.docChanges().forEach(ch => {
      if (ch.type === 'removed') return;
      const m = ch.doc.data(); const id = ch.doc.id;
      if (!m || !m.title) return;
      if (ch.type === 'modified' && msgSeen[id]) return;        // accusés de réception / lecture : rien à faire
      if (msgSeen[id]) return;                                  // déjà reçu sur cet appareil
      msgSeen[id] = 'got'; lsSet(MSG_SEEN_LS, JSON.stringify(msgSeen));
      if (m.ts && Date.now() - +m.ts > 30 * 86400000) return;   // nouvel appareil : les vieux messages ne ressortent pas
      if (!m.deliveredAt) inboxRef.doc(id).set({ deliveredAt: Date.now(), deliveredOn: window.alixoDesktop ? 'desktop' : 'web' }, { merge: true }).catch(() => {});
      const msg = { title: m.title, text: m.text || '', url: m.url || '', ts: +m.ts || Date.now(), by: m.by || '' };
      notify({ id: 'msg_' + id, kind: 'message', title: m.title, text: m.text || '', ts: msg.ts, action: { type: 'msg', id, msg }, silent: !!m.popup });
      if (m.popup) showMessagePopup(id, msg);
    });
  }, err => { if (!permErr(err)) console.error('Cloud (messages) :', err); });

  /* ---------------- Alixo+ (1.16) : abonnement posé par l'administrateur ----------------
     plans/{uid} → { plus: true, until: 0 | horodatage de fin, since, by, note }. Absent ou plus: false : formule gratuite.
     L'application garde le dernier état connu en local (hors ligne, démarrage) ; toute activation est notifiée. */
  const PLAN_AT_LS = 'alixo.plus.notifiedAt' + A.storageSuffix();
  db.collection('plans').doc(uid).onSnapshot(snap => {
    const d = snap.exists ? snap.data() : null;
    if (window.AlixoApp && AlixoApp.setPlan) AlixoApp.setPlan(d);
    const active = d && d.plus && (!d.until || +d.until > Date.now());
    const at = active ? String(+d.since || 1) : '';
    if (active && lsGet(PLAN_AT_LS) !== at) {
      lsSet(PLAN_AT_LS, at);
      notify({ id: 'plus_' + at, kind: 'key', title: 'Alixo+ est activé sur votre compte', text: (d.note ? d.note + ' — ' : '') + (d.until ? `Jusqu’au ${new Date(+d.until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}. ` : '') + 'Tous les thèmes, toutes les polices, l’IA, les tâches et le stockage au-delà de 3 Go sont ouverts.', action: { type: 'settings' } });
    } else if (!active && lsGet(PLAN_AT_LS)) lsSet(PLAN_AT_LS, '');
  }, err => { if (!permErr(err)) console.error('Cloud (Alixo+) :', err); });

  /* ---------------- Alixo+ par Stripe (1.30) ----------------
     Le serveur de paiement (dossier billing/, Worker Cloudflare) crée les pages de paiement et le portail client, et
     écrit plans/{uid} + billing/{uid} à chaque événement Stripe. L'application lui parle avec le jeton Firebase du
     compte (jamais de clé Stripe côté client) ; son adresse vient de firebase-config.js (ALIXO_BILLING.api) ou de
     config/public.billingApi. billing/{uid} (lecture seule) : { customerId, subscriptionId, status, plan, periodEnd,
     cancelAtPeriodEnd, paymentFailedAt, lastInvoiceUrl, paused, pausedUntil, loyalty… } → AlixoApp.setBilling. */
  const DEFAULT_BILLING_API = String(window.ALIXO_BILLING && window.ALIXO_BILLING.api || '').replace(/\/+$/, '');
  let billingApi = '', offerFor = '';
  async function idToken() { const u = firebase.auth().currentUser; if (!u) throw new Error('Connectez-vous à votre compte Alixo.'); return u.getIdToken(); }
  async function bapi(path, body) {
    if (!billingApi) throw new Error('Le paiement en ligne n’est pas encore ouvert.');
    let res;
    try { res = await fetch(billingApi + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { method: 'GET' }); }
    catch { throw new Error('serveur de paiement injoignable (hors ligne ?)'); }
    let j; try { j = await res.json(); } catch { j = {}; }
    if (!res.ok) { const err = new Error(j.error || ('erreur ' + res.status)); err.status = res.status; throw err; }
    return j;
  }
  async function loadOffer() {
    if (!billingApi || offerFor === billingApi) return;
    offerFor = billingApi;
    try { const o = await bapi('/api/offer'); if (window.AlixoApp && AlixoApp.setBillingOffer) AlixoApp.setBillingOffer(o); }
    catch (e) { offerFor = ''; console.warn('Paiement (tarifs) :', e && e.message); if (window.AlixoApp && AlixoApp.setBillingOffer) AlixoApp.setBillingOffer(null); }
  }
  function setBillingApi(url) {
    const u = String(url || '').trim().replace(/\/+$/, '');
    if (u && !/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(u)) return;
    if (u === billingApi) return;
    billingApi = u;
    if (!u && window.AlixoApp && AlixoApp.setBillingOffer) AlixoApp.setBillingOffer(null);
    loadOffer();
  }
  const billing = {
    ready: () => !!billingApi,
    api: () => billingApi,
    /* opts.immediate : demande d'accès immédiat (C. conso. art. L. 221-25), tracée par le serveur (métadonnée immediate_access) */
    checkout: async (plan, opts) => bapi('/api/checkout', { idToken: await idToken(), plan: plan === 'yearly' ? 'yearly' : 'monthly', immediate: !!(opts && opts.immediate), nonce: Date.now().toString(36) }),
    portal: async () => bapi('/api/portal', { idToken: await idToken() }),
    sync: async () => bapi('/api/sync', { idToken: await idToken() }),
    /* tarif fidélité : passage du mensuel à l'annuel, pause (1 à 3 mois) et reprise du mensuel */
    /* opts.preview : montant exact prélevé aujourd'hui, sans rien modifier ; sinon opts.cgv (exigé par le serveur) et
       opts.immediate (accès immédiat, L. 221-25), dont le serveur garde la preuve dans les métadonnées Stripe */
    switch: async (plan, opts) => { const o = opts || {}; return bapi('/api/switch', Object.assign({ idToken: await idToken(), plan: plan === 'yearly' ? 'yearly' : 'monthly', preview: !!o.preview }, o.preview ? {} : { cgv: o.cgv === true, immediate: o.immediate === true })); },
    pause: async months => bapi('/api/pause', { idToken: await idToken(), months: [1, 2, 3].includes(+months) ? +months : 1 }),
    resume: async () => bapi('/api/resume', { idToken: await idToken() }),
    /* 1.66.0 : lecture d'un calendrier publié (Google Agenda, iCloud, Outlook) par le serveur — le navigateur ne peut pas la
       faire lui-même (CORS). Le serveur n'accepte que ces hôtes ; il renvoie { text, etag } ou { notModified: true } */
    ical: async (url, etag) => bapi('/api/ical', { idToken: await idToken(), url: String(url || '').slice(0, 2000), etag: String(etag || '').slice(0, 200) }),
    /* e-mails transactionnels envoyés par le serveur (Resend) : liste fermée ; le serveur relit lui-même le destinataire
       (jamais d'adresse, d'objet ni de contenu fournis ici) — welcome : {} ; share : { sid, email } ; account : { uid } (admin) */
    mail: async (kind, extra) => {
      if (!['welcome', 'share', 'account'].includes(kind)) throw new Error('E-mail inconnu.');
      const e = extra || {};
      const body = kind === 'share' ? { sid: String(e.sid || ''), email: String(e.email || '') } : kind === 'account' ? { uid: String(e.uid || '') } : {};
      return bapi('/api/mail/' + kind, Object.assign({ idToken: await idToken() }, body));
    }
  };
  setBillingApi(DEFAULT_BILLING_API);

  /* ---------------- serveur MCP (1.56.0) ----------------
     Le Worker alixo-mcp (dossier mcp/) permet à une IA tierce (Claude, Cursor…) de lire et créer des documents avec un
     jeton personnel. L'application gère ces jetons par son API /api/tokens, avec le jeton Firebase du compte ; son
     adresse vient de config/public.mcpApi (panneau admin) ou de firebase-config.js (ALIXO_MCP.api). Vide : service
     pas encore activé (Paramètres › Intégrations l'indique). */
  const DEFAULT_MCP_API = String(window.ALIXO_MCP && window.ALIXO_MCP.api || '').replace(/\/+$/, '');
  let mcpApi = '';
  /* liste fermée : le Worker workers.dev ou la route personnalisée ; localhost seulement pour ALIXO_MCP.api (local = true),
     jamais depuis config/public (un compte admin compromis ne peut pas détourner le jeton Firebase vers un autre hôte) */
  const MCP_HOST_RE = /^https:\/\/(alixo-mcp\.[a-z0-9-]+\.workers\.dev|mcp\.alixoapp\.com)$/;
  function setMcpApi(url, local = false) {
    const u = String(url || '').trim().replace(/\/+$/, '').replace(/\/mcp$/, '');
    if (u && !MCP_HOST_RE.test(u) && !(local && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u))) return;
    if (u === mcpApi) return;
    mcpApi = u;
    if (window.AlixoMcp && AlixoMcp.refresh) AlixoMcp.refresh();
  }
  async function mapi(method, path, body) {
    if (!mcpApi) throw new Error('Service pas encore activé par l’administrateur.');
    const headers = { authorization: 'Bearer ' + await idToken() };
    if (body) headers['content-type'] = 'application/json';
    let res;
    try { res = await fetch(mcpApi + path, { method, headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); }
    catch { throw new Error('serveur MCP injoignable (hors ligne ?)'); }
    let j; try { j = await res.json(); } catch { j = {}; }
    if (!res.ok) { const err = new Error(j.error || ('erreur ' + res.status)); err.status = res.status; if (typeof j.code === 'string') err.code = j.code; throw err; }   // code 'reauth' : POST /api/tokens exige une connexion de moins de 5 min
    return j;
  }
  const mcp = {
    ready: () => !!mcpApi,
    api: () => mcpApi,
    url: () => (mcpApi ? mcpApi + '/mcp' : ''),
    tokens: {
      list: async () => (await mapi('GET', '/api/tokens')).tokens || [],
      create: async name => mapi('POST', '/api/tokens', { name: String(name || '').slice(0, 40) }),
      revoke: async id => { if (!/^[0-9a-f]{64}$/.test(String(id || ''))) throw new Error('Jeton illisible.'); return mapi('DELETE', '/api/tokens/' + id); }
    }
  };
  setMcpApi(DEFAULT_MCP_API, true);

  /* ---------------- AlixoAI en ligne ----------------
     Le Worker alixo-ai (dossier ai/) relaie les demandes d'AlixoAI à Claude, avec le jeton Firebase du compte. Son adresse
     est ÉPINGLÉE dans le code livré : AI_HOSTS, liste exacte d'URL, la même que dans js/aicloud.js et admin/admin.js.
     config/public.aiApi (panneau admin) ne sert qu'à choisir une adresse de cette liste : toute autre valeur est ignorée
     (l'adresse par défaut de js/aicloud.js reste en vigueur) et n'est jamais transmise à js/aicloud.js, qui refait le
     même contrôle. Le mode vient de config/public.aiMode (simple indice d'affichage : le Worker décide).
     À RENSEIGNER AU DÉPLOIEMENT, comme dans js/aicloud.js ; liste vide : AlixoAI en ligne reste inactive. */
  const AI_HOSTS = Object.freeze(['https://alixo-ai.fayzekadox19.workers.dev']);
  function setAiApi(url, mode) {
    const C = window.AlixoCloudAI; if (!C || !C.configure) return;
    const u = String(url || '').trim().replace(/\/+$/, '');
    C.configure({ api: u && AI_HOSTS.includes(u) ? u : '', mode: mode === 'claude' ? 'claude' : 'local' });
  }

  /* Intégrations réservées aux administrateurs : admins/{uid} (lisible par son titulaire d'après les règles Firestore).
     isAdmin() : true / false, ou null tant que le statut n'est pas connu ; lecture refusée ou absente = pas administrateur.
     Le Worker MCP refait lui-même ce contrôle : ceci ne sert qu'à l'affichage. */
  let adminState = null;
  const setAdmin = v => {
    if (v === adminState) return;
    adminState = v;
    if (window.AlixoMcp && AlixoMcp.refresh) AlixoMcp.refresh();
    try { window.dispatchEvent(new CustomEvent('alixo-admin', { detail: { admin: v } })); } catch { /* */ }
  };
  const unsubAdmin = db.collection('admins').doc(uid).onSnapshot(snap => setAdmin(!!snap.exists),
    err => { if (!permErr(err)) console.warn('Cloud (administrateur) :', err && err.message); setAdmin(false); });
  /* déconnexion : abonnement fermé et statut oublié */
  try { if (window.firebase && firebase.auth) firebase.auth().onAuthStateChanged(u => { if (!u) { try { unsubAdmin(); } catch { /* */ } adminState = false; } }); } catch { /* */ }

  db.collection('billing').doc(uid).onSnapshot(snap => {
    if (window.AlixoApp && AlixoApp.setBilling) AlixoApp.setBilling(snap.exists ? snap.data() : null);
  }, err => { if (!permErr(err)) console.error('Cloud (abonnement) :', err); });

  /* ---------------- compte suspendu par l'administrateur ---------------- */
  const profRef = db.collection('profiles').doc(uid);
  let firstSeenDone = false;
  let noShareMail = false;   // profiles/{uid}.noShareMail : refus des e-mails d'invitation à un partage
  /* accord pour AlixoAI en ligne, par compte : { v, at (heure du serveur) } à l'acceptation, champ supprimé au retrait ;
     le Worker alixo-ai relit ce champ avant chaque demande */
  if (window.AlixoCloudAI && AlixoCloudAI.setWriter) AlixoCloudAI.setWriter(okay => profRef.set({ aiOnline: okay ? { v: AlixoCloudAI.TEXTS.version, at: firebase.firestore.FieldValue.serverTimestamp() } : firebase.firestore.FieldValue.delete() }, { merge: true }));
  profRef.onSnapshot(snap => {
    const d = snap.exists ? snap.data() : null;
    noShareMail = !!(d && d.noShareMail === true);
    /* AlixoAI en ligne : tranche d'âge et accord du compte (profiles/{uid}.ageGroup, aiOnline) → js/aicloud.js */
    if (window.AlixoCloudAI && AlixoCloudAI.setProfile) AlixoCloudAI.setProfile(d);
    /* 1.32 : date de première apparition du compte (Alixo Business : seul un compte récent peut rejoindre une entreprise) ;
       la date de création du compte Firebase, sinon la dernière ouverture connue d'un profil ancien */
    if (!firstSeenDone && !(snap.metadata && snap.metadata.fromCache)) { firstSeenDone = true; if (!d || !d.firstSeen) { const u = A.user(); const created = u && u.metadata && Date.parse(u.metadata.creationTime || ''); profRef.set({ firstSeen: created > 0 ? created : (d && d.lastSeen ? +d.lastSeen : Date.now()) }, { merge: true }).catch(() => {}); } }
    if (!d || !d.disabled) { const ov = $('#suspov'); if (ov) ov.remove(); return; }
    if ($('#suspov')) return;
    const ov = document.createElement('div'); ov.id = 'suspov';
    ov.innerHTML = `<div class="ob-card"><div class="ob-step">Compte</div><h2 class="ob-title">Accès suspendu</h2>
      <p class="ob-sub">${esc(d.disabledReason || 'Votre compte a été suspendu par l’administrateur d’Alixo.')}<br>Vos cours restent enregistrés sur cet appareil.</p>
      <div class="ob-foot"><span></span><button class="cta ob-next" id="susp-out" type="button">Se déconnecter</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#susp-out').addEventListener('click', () => A.signOut());
  }, () => { /* profil illisible : on ignore */ });

  /* ---------------- présence et statistiques d'usage (panneau admin) ----------------
     Un « battement » : dernière ouverture, version, nombre de séances, activité en cours (bibliothèque / rédaction / inactif).
     Aucun contenu de cours. 1.68.0 (quota d'écritures) : l'application regarde toutes les 60 s s'il y a quelque chose à
     écrire, et n'écrit que toutes les 5 min au plus, si l'utilisateur a agi depuis — ou si l'âge, les spécialités, la version,
     le nom ou l'adresse ne sont pas ceux de la dernière écriture réussie. Inactif : plus aucune écriture. beat() (appelé
     après un changement de profil) écrit toujours tout de suite. */
  const HEART_MS = 60000, IDLE_MS = 5 * 60000, BEAT_MS = 5 * 60000;
  let lastInput = Date.now(), lastBeat = 0, ended = false;
  /* 1.43 (minimisation) : lancé caché à l'ouverture de la session (PC, Mac), Alixo ne signale aucune présence tant que
     l'utilisateur ne s'est pas servi de la fenêtre (focus, clic, touche) : l'administrateur ne doit pas voir quand
     l'ordinateur est allumé. `quiet` reste vrai jusqu'à la première interaction. */
  let quiet = false;
  const desk = window.alixoDesktop;
  const startupCheck = desk && typeof desk.startedHidden === 'function' ? Promise.resolve().then(() => desk.startedHidden()).then(v => v === true).catch(() => false) : Promise.resolve(false);
  const wake = () => { if (!quiet) return; quiet = false; lastInput = Date.now(); beat(); };
  const activity = () => {
    if (Date.now() - lastInput > IDLE_MS) return 'idle';
    if (document.hidden) return 'background';
    return document.body.classList.contains('mode-editor') ? 'editor' : 'library';
  };
  /* 1.26 : tailles de l'espace du compte (cours, images, fichiers), recalculées au plus toutes les 10 min — le panneau
     admin les lit ici car il n'a plus accès au contenu de users/{uid} */
  let storageStats = null, storageAt = 0, storageBusy = false;
  function refreshStorage() {
    if (storageBusy || Date.now() - storageAt < 10 * 60000 || !window.AlixoApp || !AlixoApp.storageUsage) return;
    storageBusy = true;
    AlixoApp.storageUsage().then(u => { storageStats = { docs: u.docs + u.meta, imgs: u.imgs, files: u.filesCloud, nDocs: u.nDocs, nFiles: u.nFiles, total: u.docs + u.meta + u.imgs + u.filesCloud, at: Date.now() }; storageAt = Date.now(); }).catch(() => {}).finally(() => { storageBusy = false; });
  }
  let sentSig = '', sendingSig = '';   // signature de la dernière écriture réussie, et de celle en cours (hors ligne : en file)
  const sigOf = d => JSON.stringify([d.ageGroup || '', d.specialites || [], d.version || '', d.name || '', d.email || '']);
  const mySig = () => sigOf({ ageGroup: window.AlixoApp && AlixoApp.ageGroup ? AlixoApp.ageGroup() : '', specialites: state.settings.profil && state.settings.profil.specialites, version: window.AlixoApp ? AlixoApp.version : '', name: acc.name, email: (acc.email || '').toLowerCase() });
  function tick() {
    if (ended || quiet) return;
    const now = Date.now();
    if (now - lastBeat >= BEAT_MS && lastInput > lastBeat) { beat(); return; }
    let sig = ''; try { sig = mySig(); } catch { return; }
    if (sig !== sentSig && sig !== sendingSig) beat();
  }
  function beat(extra) {
    if (ended || quiet) return;
    lastBeat = Date.now();
    refreshStorage();
    try {
      const data = { uid, email: (acc.email || '').toLowerCase(), name: acc.name || '', lastSeen: Date.now(), online: true, activity: activity(), activeAt: lastInput, version: window.AlixoApp ? AlixoApp.version : '', platform: window.alixoDesktop ? 'desktop' : 'web', nDocs: state.docs.length, specialites: (state.settings.profil && state.settings.profil.specialites) || [] };
      /* 1.26 : tranche d'âge (jamais la date de naissance) pour le panneau admin : 'u15', '15-17', 'adult' ou '' */
      if (window.AlixoApp && AlixoApp.ageGroup) data.ageGroup = AlixoApp.ageGroup();
      if (storageStats) data.storage = storageStats;
      const sig = sendingSig = sigOf(data);
      const over = ok => { if (ok) sentSig = sig; if (sendingSig === sig) sendingSig = ''; };
      profRef.set(Object.assign(data, extra || {}), { merge: true }).then(() => over(true), () => over(false));
    } catch { /* hors ligne */ }
  }
  /* 1.26 : trace de l'acceptation des CGV et de la renonciation au droit de rétractation avant un paiement Alixo+
     (preuve pour l'éditeur, lisible par le titulaire et les administrateurs) */
  function recordPlusConsent(info) {
    /* plusConsent : le dernier (lu par le panneau admin, comme avant) ; plusConsents : historique en ajout seul, une clé par
       consentement (« via_horodatage ») — la fusion ne remplace jamais une entrée précédente */
    const at = Date.now(), entry = Object.assign({ at }, info || {});
    const key = String(entry.via || 'checkout').replace(/[^a-z0-9-]/gi, '') + '_' + at;
    try { return profRef.set({ plusConsent: entry, plusConsents: { [key]: entry } }, { merge: true }); } catch { return Promise.resolve(); }
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastInput = Date.now(); if (quiet) wake(); }, { passive: true, capture: true }));
  window.addEventListener('focus', wake);
  quiet = true;   // rien avant de savoir comment Alixo a démarré
  startupCheck.then(hidden => { if (hidden && !document.hasFocus()) return; quiet = false; beat(); });
  setInterval(tick, HEART_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lastInput = Date.now(); });   // 1.68.0 : le retour sur l'onglet compte comme une action ; le prochain passage écrira s'il y a lieu
  const bye = () => { if (ended) return; ended = true; if (quiet) return; try { profRef.set({ online: false, activity: 'offline', lastSeen: Date.now() }, { merge: true }).catch(() => {}); } catch { /* ignoré */ } };
  window.addEventListener('pagehide', bye);
  window.addEventListener('beforeunload', bye);

  /* ---------------- clé d'activation Alixo+ (1.19) ----------------
     codes/{code} → { kind: 'plus', months (0 = sans fin), label, createdAt, by, usedBy, usedAt, usedEmail }
     généré dans le panneau admin. L'utilisateur prend la clé (usedBy), puis écrit DANS UN MÊME LOT son propre plan et
     le marquage de la clé (applied: true) ; les règles Firestore vérifient que la clé existe, qu'elle est à lui, que la
     durée correspond et que la clé est marquée par la même écriture : une clé ne sert qu'une fois, quoi qu'il arrive
     ensuite au plan (firestore.rules, planByCode). Les règles n'acceptent le lot que pour une clé prise depuis moins
     de 7 jours (codeFresh) : une clé prise avant ce changement et jamais marquée ne ressert pas. */
  /* Reprise du marquage « applied: true » pour les clés activées AVANT le lot atomique (plan écrit, marquage perdu) :
     les règles exigent qu'une clé en place soit marquée avant qu'une autre puisse être appliquée au même compte. Un code
     mémorisé sur l'appareil par une version précédente est marqué au lancement et avant toute autre activation (trois
     essais espacés, puis au lancement suivant) ; il n'est oublié que quand le serveur a accusé réception. redeemCode ne
     mémorise plus rien : le lot marque la clé en même temps qu'il écrit le plan. L'écriture est idempotente. */
  const CODE_PENDING_LS = 'alixo.plus.codepending' + A.storageSuffix();
  const APPLIED_TRIES = 3, APPLIED_WAIT_MS = 2000, APPLIED_TIMEOUT_MS = 8000;
  const CODE_FRESH_MS = 7 * 86400000;   // comme firestore.rules, codeFresh : délai de reprise d'une clé prise mais pas encore appliquée
  const pendingCode = () => { const c = lsGet(CODE_PENDING_LS); if (c && !/^[^\/\s]{1,128}$/.test(c)) { lsSet(CODE_PENDING_LS, ''); return ''; } return c; };
  let marking = null;
  /* un essai : vrai si le serveur a accusé réception ; hors ligne, Firestore ne répond pas → délai dépassé = échec */
  async function markOnce(code) {
    let tm;
    try {
      await Promise.race([db.collection('codes').doc(code).update({ applied: true }), new Promise((_, rej) => { tm = setTimeout(() => rej(new Error('délai dépassé')), APPLIED_TIMEOUT_MS); })]);
      if (lsGet(CODE_PENDING_LS) === code) lsSet(CODE_PENDING_LS, '');
      return true;
    } catch (e) {
      /* la clé n'existe plus (supprimée par l'administrateur) : plus rien à marquer */
      if (e && e.code === 'not-found') { if (lsGet(CODE_PENDING_LS) === code) lsSet(CODE_PENDING_LS, ''); return true; }
      console.warn('Clé Alixo+ : marquage non enregistré (' + (e && (e.code || e.message) || 'erreur') + ').');
      return false;
    } finally { clearTimeout(tm); }
  }
  /* essais restants, espacés ; une seule série à la fois. → Promise<boolean> */
  function markApplied(code, done) {
    if (marking && marking.code === code) return marking.p;
    const p = (async () => {
      for (let n = done || 0; n < APPLIED_TRIES; n++) {
        if (n) await new Promise(r => setTimeout(r, APPLIED_WAIT_MS * n));
        if (await markOnce(code)) return true;
      }
      return false;   // le code reste mémorisé : nouvel essai au prochain lancement
    })();
    marking = { code, p }; p.then(() => { if (marking && marking.p === p) marking = null; });
    return p;
  }
  const flushPendingCode = () => { const c = pendingCode(); return c ? markApplied(c) : Promise.resolve(true); };
  setTimeout(() => { flushPendingCode().catch(() => {}); }, 6000);
  async function redeemCode(code) {
    /* une clé précédente attend encore son marquage : on le termine d'abord (sinon les règles refusent la nouvelle) */
    if (pendingCode() && pendingCode() !== code) { try { await flushPendingCode(); } catch { /* les règles trancheront */ } }
    const ref = db.collection('codes').doc(code);
    let snap;
    try { snap = await ref.get(); } catch (e) { return { ok: false, msg: 'Vérification impossible pour l’instant (' + (e && e.message || 'hors ligne') + ').' }; }
    if (!snap.exists) return { ok: false, msg: 'Clé inconnue : vérifiez la saisie (lettres et chiffres, tirets compris).' };
    const c = snap.data() || {};
    if (c.kind !== 'plus') return { ok: false, msg: 'Cette clé n’est pas une clé Alixo+.' };
    if (c.usedBy && c.usedBy !== uid) return { ok: false, msg: 'Cette clé a déjà été utilisée sur un autre compte.' };
    if (c.usedBy === uid && c.applied) return { ok: false, msg: 'Vous avez déjà activé cette clé.' };
    /* clé déjà prise par ce compte depuis plus de 7 jours et jamais marquée : les règles refusent le lot (elle a pu
       donner son plan avant le marquage atomique) — on le dit clairement plutôt que de laisser échouer l'écriture */
    if (c.usedBy === uid && !(typeof c.usedAt === 'number' && c.usedAt > Date.now() - CODE_FRESH_MS)) return { ok: false, msg: 'Cette clé a déjà été prise sur ce compte il y a plus de 7 jours : elle ne peut plus être activée ici. Si elle ne vous a rien apporté, contactez l’administrateur.' };
    const months = Math.max(0, +c.months || 0);
    let cur = null;
    try { const ps = await db.collection('plans').doc(uid).get(); cur = ps.exists ? ps.data() : null; } catch { cur = null; }
    const active = !!(cur && cur.plus && (!cur.until || +cur.until > Date.now()));
    if (active && !cur.until) return { ok: false, msg: 'Alixo+ est déjà actif sans limite de durée sur ce compte : gardez cette clé pour plus tard.' };
    const base = active ? +cur.until : Date.now();
    let until = 0;
    if (months) { const d = new Date(base); d.setMonth(d.getMonth() + months); until = d.getTime(); }
    /* plan en place venu d'une autre clé, activée avant le lot atomique et jamais marquée (sur un autre appareil, par
       exemple) : on la marque d'abord, sinon les règles refusent la nouvelle */
    if (cur && cur.by === 'code' && typeof cur.code === 'string' && cur.code && cur.code !== code && /^[^\/\s]{1,128}$/.test(cur.code)) {
      try { const os = await db.collection('codes').doc(cur.code).get(); const o = os.exists ? os.data() || {} : null; if (o && o.usedBy === uid && !o.applied) await markOnce(cur.code); } catch { /* les règles trancheront */ }
    }
    try {
      if (c.usedBy !== uid) await ref.update({ usedBy: uid, usedAt: Date.now(), usedEmail: (acc.email || '').toLowerCase() });
      /* le plan et le marquage de la clé partent ensemble : tout ou rien. Les règles refusent un plan dont la clé ne
         serait pas « appliquée » après l'écriture — une clé ne peut donc jamais resservir. */
      const batch = db.batch();
      batch.set(db.collection('plans').doc(uid), { plus: true, until, since: active && cur.since ? cur.since : Date.now(), updatedAt: Date.now(), by: 'code', code, note: c.label || '', email: (acc.email || '').toLowerCase() });
      batch.update(ref, { applied: true });
      await batch.commit();
      if (lsGet(CODE_PENDING_LS) === code) lsSet(CODE_PENDING_LS, '');
    } catch (e) { return { ok: false, msg: 'Activation refusée (' + (e && e.message || 'erreur') + '). Réessayez ou contactez l’administrateur.' }; }
    return { ok: true, msg: until ? `Alixo+ activé jusqu’au ${new Date(until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Alixo+ activé sans limite de durée' };
  }

  /* Paramètres › Compte › E-mails : recevoir (ou non) les invitations à un partage par e-mail (lu par le serveur d'envoi) */
  const shareMailPref = () => !noShareMail;
  const setShareMailPref = async on => { await profRef.set({ noShareMail: !on }, { merge: true }); noShareMail = !on; };
  return { enabled: true, adminKey, beat, showMessage: showMessagePopup, redeemCode, recordPlusConsent, billing, mcp, isAdmin: () => adminState, publicConfig: () => pubConf, shareMailPref, setShareMailPref };
})();
