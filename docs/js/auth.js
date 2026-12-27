/* ============================================================
   Alixo — comptes en ligne (Firebase Auth)
   Chargé AVANT app.js : fournit de façon synchrone la « suite »
   de stockage local du compte courant (les cours de chaque compte
   sont isolés), puis gère l'écran de connexion et la session.
   ============================================================ */
'use strict';

window.AlixoAuth = (() => {
  const SESSION_KEY = 'alixo.session.v1';   // dernier compte connu (lecture synchrone au boot)
  const LOCAL_MODE_KEY = 'alixo.localmode'; // « continuer sans compte » choisi
  const BASE_KEY = 'alixo.v1';

  const CONFIG = window.ALIXO_FIREBASE_CONFIG || null;
  const GOOGLE_DESKTOP = window.ALIXO_GOOGLE_DESKTOP_CLIENT || null;
  const isDesktop = !!window.alixoDesktop;
  /* 1.29 : vérification de l'adresse e-mail à la création du compte. Les comptes « e-mail + mot de passe » créés à partir
     de cette date doivent confirmer leur adresse (lien reçu par e-mail) avant d'entrer dans Alixo ; les comptes plus
     anciens ne sont pas bloqués (un rappel leur est fait dans l'application). Google est déjà vérifié. */
  const VERIFY_SINCE = Date.parse('2026-10-10T00:00:00Z');
  const VERIFY_RETURN_URL = 'https://alixoapp.com/docs/';
  const isPasswordUser = u => !!u && (u.providerData || []).some(p => p && p.providerId === 'password') && !(u.providerData || []).some(p => p && p.providerId !== 'password');
  const createdAt = u => { const t = u && u.metadata && Date.parse(u.metadata.creationTime || ''); return isNaN(t) ? 0 : t; };
  /* le compte doit-il confirmer son adresse avant d'entrer ? */
  const mustVerify = u => !!u && isPasswordUser(u) && !u.emailVerified && createdAt(u) >= VERIFY_SINCE;
  /* compte ancien non confirmé : simple rappel */
  const shouldVerify = u => !!u && isPasswordUser(u) && !u.emailVerified;
  async function sendVerification(u) { await u.sendEmailVerification({ url: VERIFY_RETURN_URL }); }

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { cached = null; }
  if (cached && !cached.uid) cached = null;

  /* 1.59.0 : lien de partage ouvert sans compte (…/docs/?join=<code de 20 caractères>) — js/shareview.js le lit avec une
     connexion Firebase anonyme. Le code est le seul paramètre « join » qui ouvre Alixo sans écran de connexion ; un code
     d'entreprise (ALXB-…, Alixo Business) garde son chemin : écran de connexion, champ pré-rempli. */
  const SHARE_CODE_RE = /^[A-Za-z0-9]{20}$/;
  const joinQuery = (() => { try { return new URLSearchParams(location.search).get('join') || ''; } catch { return ''; } })();
  /* code d'un lien de partage à lire en visiteur : seulement sans session (un compte connecté passe par AlixoShare.joinByCode) */
  const guestCode = () => (!cached && SHARE_CODE_RE.test(joinQuery) ? joinQuery : '');

  let auth = null;
  if (CONFIG && window.firebase) {
    try {
      firebase.initializeApp(CONFIG);
      auth = firebase.auth();
      auth.languageCode = 'fr';
    } catch (e) { console.error('Firebase init impossible :', e); }
  }

  /* 1.59.0 : persistance de la session Firebase. Le visiteur anonyme (lecteur d'un lien de partage) n'est gardé que dans
     l'onglet (SESSION) ; une vraie connexion repasse d'abord en LOCAL (la persistance choisie reste acquise à l'instance auth
     tant qu'on ne la change pas) — sinon le compte se perdrait à la fermeture de l'onglet. */
  async function persist(mode) {
    if (!auth || typeof auth.setPersistence !== 'function') return;
    const P = firebase.auth.Auth && firebase.auth.Auth.Persistence;
    if (!P || !P[mode]) return;
    try { await auth.setPersistence(P[mode]); } catch (e) { console.warn('Persistance de session :', e); }
  }
  /* une vraie connexion (e-mail, Google) : persistance LOCAL d'abord ; si elle échoue alors qu'un visiteur anonyme
     était connecté, celui-ci revient en SESSION */
  async function realSignIn(fn) {
    const anon = !!(auth && auth.currentUser && auth.currentUser.isAnonymous);
    await persist('LOCAL');
    try { return await fn(); }
    catch (e) { if (anon && auth.currentUser && auth.currentUser.isAnonymous) await persist('SESSION'); throw e; }
  }

  /* ---------- clé de stockage du compte courant (synchrone) ---------- */
  function storageSuffix() { return cached ? '::' + cached.uid : ''; }
  /* compte créé sur cet appareil : le questionnaire de bienvenue (niveau, spécialités) n'est posé qu'à ce moment-là,
     jamais lors d'une simple connexion sur un autre ordinateur ou téléphone (1.15) */
  const NEW_KEY = 'alixo.newAccount';
  function markNewAccount(user) { try { if (user && user.uid) localStorage.setItem(NEW_KEY, user.uid); } catch { /* stockage indisponible */ } }
  function isNewAccount() { try { return !!cached && localStorage.getItem(NEW_KEY) === cached.uid; } catch { return false; } }
  function clearNewAccount() { try { localStorage.removeItem(NEW_KEY); } catch { /* */ } }

  /* Premier login sur cet appareil : les cours créés « sans compte »
     sont adoptés par le compte (copie, l'original est conservé). */
  function adoptGuestData(uid) {
    const userKey = BASE_KEY + '::' + uid;
    if (localStorage.getItem(userKey) !== null) return;
    const guest = localStorage.getItem(BASE_KEY);
    if (guest !== null) localStorage.setItem(userKey, guest);
  }

  function setSession(user) {
    cached = {
      uid: user.uid,
      email: user.email || '',
      name: user.displayName || (user.email || '').split('@')[0],
      provider: (user.providerData[0] && user.providerData[0].providerId) || 'password'
    };
    adoptGuestData(user.uid);
    localStorage.setItem(SESSION_KEY, JSON.stringify(cached));
    localStorage.removeItem(LOCAL_MODE_KEY);
  }

  /* ---------- messages d'erreur en français ---------- */
  const ERRORS = {
    'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail.',
    'auth/invalid-email': 'Adresse e-mail invalide.',
    'auth/weak-password': 'Mot de passe trop court (6 caractères minimum).',
    'auth/user-not-found': 'Aucun compte avec cet e-mail.',
    'auth/wrong-password': 'Mot de passe incorrect.',
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/invalid-login-credentials': 'E-mail ou mot de passe incorrect.',
    'auth/too-many-requests': 'Trop de tentatives — réessayez dans quelques minutes.',
    'auth/network-request-failed': 'Pas de connexion internet. Vos cours restent disponibles hors ligne.',
    'auth/popup-closed-by-user': 'Fenêtre de connexion fermée.',
    'auth/cancelled-popup-request': 'Connexion annulée.',
    'auth/user-cancelled': 'Connexion annulée.',
    'auth/popup-blocked': 'Le navigateur a bloqué la fenêtre de connexion : autorisez les pop-ups pour alixoapp.com, puis réessayez.',
    'auth/operation-not-allowed': 'Ce mode de connexion n’est pas activé sur le serveur d’Alixo (console Firebase › Authentication › Sign-in method).',
    /* 1.64.0 : même cause vue du client quand le fournisseur (connexion anonyme comprise) ou la création de compte est fermé côté console */
    'auth/admin-restricted-operation': 'Ce mode de connexion n’est pas activé sur le serveur d’Alixo (console Firebase › Authentication › Sign-in method).',
    'auth/unauthorized-domain': 'Ce site n’est pas autorisé pour la connexion (console Firebase › Authentication › Settings › Authorized domains).',
    /* 1.63 : la connexion avec Apple n'est plus proposée — un compte créé avec Apple se retrouve par « Mot de passe oublié ? » */
    'auth/account-exists-with-different-credential': 'Un compte existe déjà avec cet e-mail par un autre mode de connexion : connectez-vous avec votre adresse e-mail et votre mot de passe (« Mot de passe oublié ? » si vous n’en avez pas encore défini).',
    'auth/internal-error': 'Le service de connexion n’a pas répondu (réseau, pare-feu ou bloqueur) : réessayez dans un instant.',
    'auth/missing-password': 'Saisissez un mot de passe.'
  };
  /* les erreurs venues de main.js (connexion Google de la version PC) arrivent préfixées par Electron : on garde le message utile */
  const frError = e => ERRORS[e && e.code] || (e && e.message && e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')) || 'Une erreur est survenue.';

  /* 1.63 : la connexion avec Apple n'est plus proposée. Un compte créé avec Apple garde son adresse (parfois une adresse
     relais …@privaterelay.appleid.com) : le lien « mot de passe oublié » de Firebase lui ajoute un mot de passe, et cette
     adresse devient son identifiant. Le fournisseur reste activé côté Firebase pendant la transition (SETUP-COMPTES.md § 2).
     L'écran de connexion n'en dit rien de plus : le rappel est fait dans la cloche à la session encore ouverte (appleReminder). */
  const CONTACT = 'contact@alixoapp.com';
  const RESET_GAP = 30000;   // rappel de la cloche : un envoi par 30 s
  const isAppleOnly = u => { const pd = (u && u.providerData) || []; return !!u && !u.isAnonymous && pd.length > 0 && pd.every(p => p && p.providerId === 'apple.com'); };
  /* l'heure du dernier envoi est gardée sur l'appareil, par compte : un rechargement ou un second onglet ne remet pas
     l'anti-rebond à zéro (la variable sert de repli quand le stockage est indisponible) */
  const RESET_LS = uid => 'alixo.appleReset.' + uid;
  let resetAt = 0;
  const lastReset = u => { let t = 0; try { t = +localStorage.getItem(RESET_LS(u.uid)) || 0; } catch { /* stockage indisponible */ } return Math.max(t, resetAt); };
  const noteReset = (u, t) => { resetAt = t; try { if (t) localStorage.setItem(RESET_LS(u.uid), String(t)); else localStorage.removeItem(RESET_LS(u.uid)); } catch { /* stockage indisponible */ } };
  /* lien « choisir un mot de passe » envoyé à l'adresse du compte connecté — réservé au compte qui n'a que le fournisseur
     Apple (un compte qui a déjà un mot de passe ou Google passe par « Mot de passe oublié ? ») */
  async function sendPasswordSetup(u) {
    if (!isAppleOnly(u)) { const e = new Error('Ce compte a déjà un autre mode de connexion.'); e.code = 'alixo/not-apple-only'; throw e; }
    const since = Date.now() - lastReset(u);
    if (since >= 0 && since < RESET_GAP) { const e = new Error('E-mail déjà demandé il y a moins de 30 secondes : patientez un peu, puis vérifiez les indésirables.'); e.code = 'alixo/too-soon'; throw e; }
    noteReset(u, Date.now());
    try { await auth.sendPasswordResetEmail(u.email); } catch (ex) { noteReset(u, 0); throw ex; }
  }

  /* ============================================================
     Écran de connexion (overlay plein écran, style « Liquid Glass »)
     ============================================================ */
  let ov = null;
  /* 1.63 : logo « G » de Google à dégradé continu, en remplacement des quatre aplats. C'est le fichier officiel publié par
     Google (developers.google.com/identity/branding-guidelines, images/g-logo.png), embarqué tel quel : ne pas le
     redessiner, le recolorer ni le déformer (règles de marque « Sign in with Google »). */
  const GOOGLE_ICON = '<img class="gicon" src="google-g.png" alt="" aria-hidden="true">';

  function buildOverlay() {
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'authov';
    ov.innerHTML = `
      <div class="auth-card glass">
        <div class="auth-logo"><span class="logo-mark"><img src="logo.png" alt="Alixo"></span></div>
        <h2 class="auth-title">Bienvenue sur Alixo</h2>
        <p class="auth-sub">Connectez-vous pour retrouver vos cours sur tous vos appareils.</p>

        <div class="auth-error" id="auth-error" hidden></div>

        <div class="auth-providers">
          <button id="auth-google" class="auth-pbtn">
            ${GOOGLE_ICON}
            Continuer avec Google
          </button>
        </div>

        <div class="auth-or"><span>ou par e-mail</span></div>

        <form id="auth-form" novalidate>
          <input id="auth-name" class="auth-in" type="text" placeholder="Prénom (ou pseudo)" autocomplete="name" hidden>
          <input id="auth-email" class="auth-in" type="email" placeholder="Adresse e-mail" autocomplete="email" required>
          <input id="auth-pass" class="auth-in" type="password" placeholder="Mot de passe" autocomplete="current-password" required>
          <input id="auth-org" class="auth-in auth-org" type="text" placeholder="Code entreprise (facultatif, Alixo Business)" autocomplete="off" spellcheck="false" hidden>
          <button id="auth-submit" class="cta auth-cta" type="submit">Se connecter</button>
        </form>

        <div class="auth-links">
          <button id="auth-toggle" class="auth-link">Créer un compte</button>
          <button id="auth-forgot" class="auth-link">Mot de passe oublié ?</button>
        </div>

        <div class="auth-foot">
          <button id="auth-offline" class="auth-link subtle">Continuer sans compte (local uniquement)</button>
        </div>

        <div id="auth-verify" class="auth-verify" hidden>
          <div class="auth-verify-ico" aria-hidden="true">✉️</div>
          <h3 class="auth-verify-title">Confirmez votre adresse e-mail</h3>
          <p class="auth-verify-text">Un e-mail vient d’être envoyé à <b id="auth-verify-email"></b>. Ouvrez-le et cliquez sur le lien de confirmation, puis revenez ici : Alixo s’ouvrira tout seul.</p>
          <div class="auth-verify-hint" id="auth-verify-hint">Pas reçu ? Regardez dans les indésirables, ou renvoyez-le.</div>
          <button id="auth-verify-check" class="cta auth-cta" type="button">J’ai confirmé mon adresse</button>
          <div class="auth-links">
            <button id="auth-verify-resend" class="auth-link" type="button">Renvoyer l’e-mail</button>
            <button id="auth-verify-back" class="auth-link subtle" type="button">Changer d’adresse</button>
          </div>
        </div>
        <div class="auth-legal">En continuant, vous acceptez les <a href="https://alixoapp.com/conditions.html" target="_blank" rel="noopener">conditions d’utilisation</a> et la <a href="https://alixoapp.com/confidentialite.html" target="_blank" rel="noopener">politique de confidentialité</a>.</div>
      </div>`;
    document.body.appendChild(ov);

    let mode = 'login'; // 'login' | 'signup'
    const $a = s => ov.querySelector(s);
    const err = msg => { const e = $a('#auth-error'); e.textContent = msg || ''; e.hidden = !msg; };
    const busy = on => { ov.classList.toggle('busy', !!on); $a('#auth-submit').disabled = !!on; };

    /* 1.32 : code d'entreprise (Alixo Business) — saisi à la création du compte, ou pris dans l'adresse ?join=CODE */
    const JOIN_LS = 'alixo.joinCode';
    const joinParam = SHARE_CODE_RE.test(joinQuery) ? '' : joinQuery;   // 1.59.0 : un code de lien de partage n'est pas un code d'entreprise
    const orgCode = () => ($a('#auth-org').value || '').trim().toUpperCase().replace(/\s+/g, '');
    const keepOrgCode = () => { try { const c = orgCode(); if (c) localStorage.setItem(JOIN_LS, c); } catch { /* stockage indisponible */ } };
    function setMode(m) {
      mode = m; err('');
      $a('#auth-name').hidden = m !== 'signup';
      $a('#auth-org').hidden = m !== 'signup';
      $a('#auth-pass').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
      $a('#auth-submit').textContent = m === 'signup' ? 'Créer mon compte' : 'Se connecter';
      $a('#auth-toggle').textContent = m === 'signup' ? 'J’ai déjà un compte' : 'Créer un compte';
      $a('.auth-sub').textContent = m === 'signup'
        ? 'Créez un compte pour synchroniser vos cours sur tous vos appareils.'
        : 'Connectez-vous pour retrouver vos cours sur tous vos appareils.';
    }
    $a('#auth-toggle').addEventListener('click', () => setMode(mode === 'signup' ? 'login' : 'signup'));
    if (joinParam) { $a('#auth-org').value = joinParam.toUpperCase(); setMode('signup'); $a('.auth-sub').textContent = 'Votre entreprise vous invite sur Alixo Business : créez votre compte professionnel, le code est déjà rempli.'; }

    async function done(user) { setSession(user); location.reload(); }

    /* ---- vérification de l'adresse (1.29) ---- */
    let verifyTimer = null, verifyUser = null;
    const mainParts = ['.auth-sub', '.auth-providers', '.auth-or', '#auth-form', '.auth-links:not(#auth-verify .auth-links)', '.auth-foot'];
    function showVerify(user, { send = true } = {}) {
      verifyUser = user;
      for (const sel of mainParts) ov.querySelectorAll(sel).forEach(el => { if (!el.closest('#auth-verify')) el.hidden = true; });
      $a('#auth-verify').hidden = false;
      $a('#auth-verify-email').textContent = user.email || '';
      $a('.auth-title').textContent = 'Presque fini';
      err('');
      if (send) resend(true);
      clearInterval(verifyTimer);
      verifyTimer = setInterval(() => check(true), 5000);   // le lien cliqué dans un autre onglet est détecté sans rien faire
    }
    function hideVerify() {
      clearInterval(verifyTimer); verifyTimer = null; verifyUser = null;
      $a('#auth-verify').hidden = true;
      for (const sel of mainParts) ov.querySelectorAll(sel).forEach(el => { if (!el.closest('#auth-verify')) el.hidden = false; });
      $a('.auth-title').textContent = 'Bienvenue sur Alixo';
      setMode(mode);
    }
    let lastSend = 0;
    async function resend(first) {
      if (!verifyUser) return;
      if (!first && Date.now() - lastSend < 30000) { $a('#auth-verify-hint').textContent = 'E-mail déjà envoyé il y a moins de 30 secondes : patientez un peu, puis vérifiez les indésirables.'; return; }
      try {
        await sendVerification(verifyUser); lastSend = Date.now();
        $a('#auth-verify-hint').textContent = first ? 'Pas reçu ? Regardez dans les indésirables, ou renvoyez-le.' : 'E-mail renvoyé à ' + (verifyUser.email || '') + '.';
      } catch (ex) {
        $a('#auth-verify-hint').textContent = ex && ex.code === 'auth/too-many-requests' ? 'Trop d’envois : attendez quelques minutes avant de renvoyer l’e-mail.' : frError(ex);
      }
    }
    async function check(silent) {
      if (!verifyUser) return;
      try { await verifyUser.reload(); } catch { /* hors ligne : on réessaie au prochain tour */ }
      const u = auth.currentUser || verifyUser;
      if (u && u.emailVerified) { clearInterval(verifyTimer); await done(u); return; }
      if (!silent) $a('#auth-verify-hint').textContent = 'Adresse pas encore confirmée : cliquez sur le lien de l’e-mail, puis réessayez.';
    }
    ov.addEventListener('alixo-verify', e => showVerify(e.detail, { send: false }));
    $a('#auth-verify-check').addEventListener('click', () => check(false));
    $a('#auth-verify-resend').addEventListener('click', () => resend(false));
    $a('#auth-verify-back').addEventListener('click', async () => { try { await auth.signOut(); } catch { /* */ } hideVerify(); setMode('signup'); });

    $a('#auth-form').addEventListener('submit', async e => {
      e.preventDefault(); err('');
      if (!auth) { err('Service en ligne non configuré (voir SETUP-COMPTES.md).'); return; }
      const email = $a('#auth-email').value.trim();
      const pass = $a('#auth-pass').value;
      if (!email) { err('Saisissez votre adresse e-mail.'); return; }
      if (!pass) { err('Saisissez un mot de passe.'); return; }
      busy(true);
      try {
        let cred;
        if (mode === 'signup') {
          cred = await realSignIn(() => auth.createUserWithEmailAndPassword(email, pass));
          markNewAccount(cred.user); keepOrgCode();
          const name = $a('#auth-name').value.trim();
          if (name) { await cred.user.updateProfile({ displayName: name }); }
          busy(false); showVerify(cred.user); return;        // 1.29 : l'adresse doit être confirmée avant d'entrer
        } else {
          cred = await realSignIn(() => auth.signInWithEmailAndPassword(email, pass));
          if (mustVerify(cred.user)) { busy(false); showVerify(cred.user); return; }
          if (orgCode()) { err('Un code d’entreprise s’utilise avec un nouveau compte (« Créer un compte »), pas avec un compte existant.'); busy(false); return; }
        }
        await done(cred.user);
      } catch (ex) { err(frError(ex)); }
      busy(false);
    });

    $a('#auth-forgot').addEventListener('click', async () => {
      err('');
      if (!auth) { err('Service en ligne non configuré (voir SETUP-COMPTES.md).'); return; }
      const email = $a('#auth-email').value.trim();
      if (!email) { err('Saisissez votre e-mail ci-dessous, puis recliquez sur « Mot de passe oublié ? ». Compte créé avec Apple ? La même démarche vous permet de choisir un mot de passe ; en cas de difficulté, écrivez à ' + CONTACT + '.'); return; }
      try {
        await auth.sendPasswordResetEmail(email);
        err('E-mail de réinitialisation envoyé à ' + email + '.');
      } catch (ex) { err(frError(ex)); }
    });

    $a('#auth-google').addEventListener('click', async () => {
      err('');
      if (!auth) { err('Service en ligne non configuré (voir SETUP-COMPTES.md).'); return; }
      busy(true);
      try {
        let cred;
        if (isDesktop) {
          if (!GOOGLE_DESKTOP || !GOOGLE_DESKTOP.clientId) {
            err('Connexion Google non configurée pour l’appli PC (voir SETUP-COMPTES.md, étape « ID client de bureau »).');
            busy(false); return;
          }
          const tok = await window.alixoDesktop.googleOAuth(GOOGLE_DESKTOP.clientId, GOOGLE_DESKTOP.clientSecret || '');
          const gcred = firebase.auth.GoogleAuthProvider.credential(tok.idToken, tok.accessToken || null);
          cred = await realSignIn(() => auth.signInWithCredential(gcred));
          if (cred && cred.additionalUserInfo && cred.additionalUserInfo.isNewUser) { markNewAccount(cred.user); keepOrgCode(); }
        } else {
          cred = await realSignIn(() => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()));
          if (cred && cred.additionalUserInfo && cred.additionalUserInfo.isNewUser) { markNewAccount(cred.user); keepOrgCode(); }
        }
        await done(cred.user);
      } catch (ex) { err(frError(ex)); }
      busy(false);
    });

    $a('#auth-offline').addEventListener('click', () => {
      localStorage.setItem(LOCAL_MODE_KEY, '1');
      hideOverlay();
    });

    return ov;
  }

  function showOverlay() { buildOverlay().hidden = false; }
  function hideOverlay() { if (ov) ov.hidden = true; }

  /* ============================================================
     Session : vérification en arrière-plan + API publique
     ============================================================ */
  /* e-mail de bienvenue (serveur billing/, Resend) : demandé une seule fois par compte et par appareil, pour un compte récent
     (moins de 7 jours) dont l'adresse est vérifiée (Google : tout de suite ; e-mail + mot de passe : après la
     confirmation). Le serveur revérifie tout et n'envoie qu'une fois par compte ; rien ici ne bloque ni ne retarde la connexion.
     AlixoCloud (cloudconfig.js) est chargé après ce fichier et n'ouvre billing qu'une fois config/public lu : quelques essais espacés. */
  const WELCOME_ASKED = uid => 'alixo.welcomeAsked.' + uid;
  function askWelcome(user) {
    try {
      if (!user || !user.uid || !user.email || !user.emailVerified) return;
      const t = createdAt(user); if (!t || Date.now() - t > 7 * 86400000) return;
      try { if (localStorage.getItem(WELCOME_ASKED(user.uid))) return; } catch { return; }
      const mark = () => { try { localStorage.setItem(WELCOME_ASKED(user.uid), String(Date.now())); } catch { /* stockage indisponible */ } };
      let tries = 0;
      const attempt = async () => {
        try {
          const B = window.AlixoCloud && window.AlixoCloud.billing;
          if (!B || !B.mail || !B.ready || !B.ready()) { if (++tries < 20) setTimeout(attempt, 3000); return; }
          const r = await B.mail('welcome');
          if (r && (r.sent || r.already)) mark();
        } catch (e) { if (e && e.status === 409) mark(); }   // 409 : compte trop ancien, adresse non vérifiée… inutile de redemander
      };
      setTimeout(attempt, 4000);
    } catch { /* jamais bloquant */ }
  }

  /* 1.63 : session encore ouverte d'un compte qui n'a que le fournisseur Apple — la connexion avec Apple n'étant plus
     proposée, un rappel est posé dans la cloche (js/notify.js, chargé après ce fichier : quelques essais espacés), une fois
     par semaine au plus et par appareil. Son action envoie le lien « choisir un mot de passe » à l'adresse du compte. */
  const APPLE_NOTICE = uid => 'alixo.appleNotice.' + uid;
  function appleReminder(user) {
    try {
      if (!isAppleOnly(user)) return;
      const week = String(Math.floor(Date.now() / (7 * 86400000)));
      try { if (localStorage.getItem(APPLE_NOTICE(user.uid)) === week) return; } catch { return; }
      let tries = 0;
      const attempt = () => {
        const N = window.AlixoNotify;
        if (!N || !N.push) { if (++tries < 20) setTimeout(attempt, 1500); return; }
        N.push({
          id: 'apple_pw_' + week, kind: 'info',
          /* l'adresse du compte n'est jamais écrite ici (la cloche est gardée sur l'appareil) : elle n'apparaît que dans le
             message affiché après l'envoi (js/notify.js) */
          title: 'Connexion avec Apple arrêtée : choisissez un mot de passe',
          text: user.email
            ? 'Recevez le lien par e-mail. L’adresse de votre compte devient votre identifiant.'
            : 'Écrivez à ' + CONTACT + ' depuis cet appareil pour garder l’accès à votre compte.',
          action: user.email ? { type: 'apple-password' } : null
        });
        try { localStorage.setItem(APPLE_NOTICE(user.uid), week); } catch { /* stockage indisponible */ }
      };
      attempt();
    } catch { /* jamais bloquant */ }
  }

  if (auth) {
    let first = true;
    auth.onAuthStateChanged(user => {
      /* 1.59.0 : visiteur anonyme (lecteur d'un lien de partage, js/shareview.js) : jamais de session alixo.session.v1, pas de
         rechargement — la vraie connexion qui suivra (écran de connexion) passera ici avec un compte et fera setSession + reload */
      if (user && user.isAnonymous) return;
      if (!first) return;
      first = false;
      if (user && (!cached || cached.uid !== user.uid)) {
        if (mustVerify(user)) { const show = () => { showOverlay(); ov.dispatchEvent(new CustomEvent('alixo-verify', { detail: user })); }; if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); return; }
        setSession(user); location.reload(); return;
      }
      if (user && !mustVerify(user)) askWelcome(user);
      if (user) appleReminder(user);
      if (!user && cached) {
        // session expirée ou déconnectée ailleurs (ou compte supprimé)
        const sfx = storageSuffix();
        localStorage.removeItem(SESSION_KEY);
        forgetIcal(sfx).then(() => location.reload());
      }
    });
  }

  let signingOut = false, leaving = false;   // 1.56.0 : voir isSigningOut
  /* 1.66.0 (revue juridique) : calendriers externes (js/ical.js) — à la déconnexion, ou quand le compte n'est plus valide
     (déconnecté ailleurs, supprimé), on efface de l'appareil le cache des événements (IndexedDB « alixo-ical::<uid> ») et la
     liste des calendriers .ics importés (« alixo.ical.local::<uid> »). La base ouverte se ferme d'elle-même (onversionchange) ;
     on attend au plus 1,5 s avant de recharger. */
  function forgetIcal(sfx) {
    if (!sfx) return Promise.resolve();
    try { localStorage.removeItem('alixo.ical.local' + sfx); } catch { /* stockage indisponible */ }
    return new Promise(res => {
      const t = setTimeout(res, 1500);
      try { const r = indexedDB.deleteDatabase('alixo-ical' + sfx); r.onsuccess = r.onerror = () => { clearTimeout(t); res(); }; }
      catch { clearTimeout(t); res(); }
    });
  }
  function boot() {
    // Écran de connexion au démarrage : service configuré, personne de connecté,
    // et l'utilisateur n'a pas choisi « continuer sans compte ».
    if (CONFIG && !cached && !localStorage.getItem(LOCAL_MODE_KEY)) {
      if (guestCode()) return;   // 1.59.0 : lien de partage ouvert sans compte — lecture en visiteur (js/shareview.js), sans poser alixo.localmode
      if (document.body) showOverlay();
      else document.addEventListener('DOMContentLoaded', showOverlay);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return {
    isConfigured: !!auth,
    storageSuffix, isNewAccount, clearNewAccount,
    account: () => cached,
    user: () => (auth ? auth.currentUser : null),
    firebaseAuth: () => auth,
    openAuthOverlay: () => { localStorage.removeItem(LOCAL_MODE_KEY); showOverlay(); },
    /* 1.59.0 : lecteur d'un lien de partage sans compte (js/shareview.js) — code du lien à lire en visiteur ('' sinon) et
       connexion Firebase anonyme (à activer : console Firebase › Authentication › Sign-in method › Anonyme, SETUP-COMPTES.md § 2) */
    guestCode,
    signInAnonymously: async () => {
      if (!auth) throw new Error('Service en ligne non configuré (voir SETUP-COMPTES.md).');
      await persist('SESSION');   // 1.59.0 : le visiteur ne survit pas à l'onglet
      return auth.signInAnonymously();
    },
    /* 1.59.0 : fin de la lecture en visiteur (fermeture de l'onglet) — ne déconnecte qu'un anonyme, jamais un compte */
    signOutGuest: () => { const u = auth && auth.currentUser; if (u && u.isAnonymous) { try { auth.signOut(); } catch { /* */ } } },
    /* 1.29 : compte ancien dont l'adresse n'est pas confirmée (rappel dans l'application) + envoi du lien */
    needsVerification: () => shouldVerify(auth && auth.currentUser),
    sendVerification: async () => { const u = auth && auth.currentUser; if (!u) throw new Error('Aucun compte connecté.'); await sendVerification(u); return u.email || ''; },
    /* 1.63 : compte dont le seul mode de connexion est Apple (qui n'est plus proposé) + envoi du lien « choisir un mot de
       passe » à l'adresse du compte, qui devient son identifiant (un envoi par 30 s) → adresse du compte */
    appleOnly: () => isAppleOnly(auth && auth.currentUser),
    sendPasswordSetup: async () => {
      const u = auth && auth.currentUser;
      if (!u) throw new Error('Aucun compte connecté.');
      if (!u.email) throw new Error('Ce compte n’a pas d’adresse e-mail.');
      await sendPasswordSetup(u); return u.email;
    },
    /* 1.56.0 : déconnexion en cours — js/share.js ne réécrit plus sa file hors ligne (beforeunload) */
    isSigningOut: () => signingOut,
    signOut: async () => {
      /* 1.68.0 : ce qui attend encore l'envoi (compte, séances partagées) part avant de fermer la session — 3 s au plus */
      if (leaving) return;
      leaving = true;
      try {
        const app = window.AlixoApp, out = [window.AlixoSync, window.AlixoShare].filter(m => m && typeof m.flush === 'function');
        if (out.length) {
          if (app && app.toast) app.toast('Envoi de vos dernières modifications, puis déconnexion…', { duration: 4000 });
          await Promise.race([Promise.all(out.map(m => Promise.resolve().then(() => m.flush()).catch(() => {}))), new Promise(r => setTimeout(r, 3000))]);
        }
        const S = window.AlixoShare;
        /* (compte suspendu : sa fenêtre couvre tout, on ne demande rien) */
        if (S && S.unsent && S.unsent() && typeof window.confirmDialog === 'function' && !document.getElementById('suspov')) {
          if (!await window.confirmDialog({ title: 'Se déconnecter maintenant ?', text: 'Des modifications de séances partagées ne sont pas encore envoyées. Si vous vous déconnectez, elles seront perdues.', ok: 'Se déconnecter', cancel: 'Rester connecté' })) { leaving = false; return; }
        }
      } catch { /* on déconnecte quand même */ }
      signingOut = true;
      try { if (auth) await auth.signOut(); } catch { /* hors ligne : on déconnecte quand même localement */ }
      /* 1.56.0 : modifications de séances partagées gardées hors ligne (alixo.share.pending.v1.<uid>) — jamais laissées sur
         l'appareil après la déconnexion (un autre compte pourrait l'utiliser ensuite) */
      try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith('alixo.share.pending.v1.')) localStorage.removeItem(k); } } catch { /* stockage indisponible */ }
      /* 1.63 : le rappel « connexion avec Apple arrêtée » ne reste pas dans la cloche de l'appareil après la déconnexion */
      try { const k = 'alixo.notifs' + storageSuffix(), l = JSON.parse(localStorage.getItem(k)); if (Array.isArray(l) && l.some(n => n && /^apple_pw_/.test(String(n.id)))) localStorage.setItem(k, JSON.stringify(l.filter(n => !(n && /^apple_pw_/.test(String(n.id)))))); } catch { /* stockage indisponible */ }
      await forgetIcal(storageSuffix());   // 1.66.0 : calendriers externes de ce compte effacés de l'appareil
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LOCAL_MODE_KEY); // ré-affiche l'écran de connexion
      location.reload();
    }
  };
})();
