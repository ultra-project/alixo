/* ============================================================
   Configuration du service en ligne d'Alixo (Firebase).
   Projet : alixo (alixo-b9f58) — console.firebase.google.com
   Configuré le 26/08/2026.
   ============================================================ */

window.ALIXO_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAB-OMJA_ZBpsjcrnR_mhXBB16OMf2rdRA",
  authDomain: "alixo-b9f58.firebaseapp.com",
  projectId: "alixo-b9f58",
  storageBucket: "alixo-b9f58.firebasestorage.app",
  messagingSenderId: "417370097574",
  appId: "1:417370097574:web:36a6cdc6c61c1e47563167",
  measurementId: "G-DRNJ4E84ZD"
};

/* ID client OAuth « Application de bureau » (bouton Google de l'appli PC).
   Pour une app de bureau, ce « secret » n'est pas confidentiel (flux PKCE). */
window.ALIXO_GOOGLE_DESKTOP_CLIENT = null;

/* Connexion Apple : tout se règle dans la console Firebase (Authentication › Sign-in method › Apple : Service ID,
   Team ID, Key ID, clé privée — voir SETUP-COMPTES.md § 2). Rien à renseigner ici depuis la 1.27.1. */
window.ALIXO_APPLE_CONFIG = null;

/* Paiement d'Alixo+ par Stripe (1.30) : adresse du serveur de paiement (dossier billing/, Worker Cloudflare —
   voir billing/README.md). Vide : l'application utilise config/public.billingApi (panneau admin › Annonces ›
   Offre Alixo+ › Serveur de paiement), sinon l'ancien lien de paiement manuel. */
window.ALIXO_BILLING = { api: "" };

/* Serveur MCP d'Alixo (1.56.0) : adresse du Worker alixo-mcp (dossier mcp/ — voir mcp/README.md), sans « /mcp ».
   Vide : l'application utilise config/public.mcpApi (panneau admin › Annonces › Offre Alixo+ › Serveur MCP) ; si les
   deux sont vides, Paramètres › Intégrations indique « Service pas encore activé par l'administrateur ». */
window.ALIXO_MCP = { api: "" };

/* AlixoAI en ligne : adresse du Worker alixo-ai (dossier ai/ — voir ai/README.md), sans chemin. Vide : l'application
   utilise config/public.aiApi (panneau admin › IA › Serveur IA). Le mode (« claude » ou « local ») vient de
   config/public.aiMode, écrit par le Worker ; aucune clé d'API ici ni ailleurs dans l'application. */
window.ALIXO_AI = { api: "" };

/* E-mails d'invitation d'Alixo Share (facultatif — voir SETUP-COMPTES.md § 3 ter).
   Sans réglage : Alixo ouvre un brouillon prêt à envoyer (Gmail ou messagerie de l'ordinateur).
   Envoi automatique : { webhook: "https://script.google.com/macros/s/…/exec", key: "…" } (Google Apps Script)
   ou { extension: true } si l'extension Firebase « Trigger Email » est installée. */
window.ALIXO_MAIL = null;

