/* ============================================================
   Alixo — panneau d'administration : chargement des scripts (1.69.1)
   Remplace les document.write intégrés à la page, que sa règle de sécurité (Content-Security-Policy) n'admet plus.
   En ligne, la publication (.github/workflows/admin-pages.yml) recopie la configuration, le SDK Firebase et editions.js à
   côté de cette page ; en local (node scripts/serve-web.js . 4173, puis /admin/index.html), ils sont lus dans ../app/.
   Les scripts sont chargés l'un après l'autre : admin.js (adresse datée, attribut data-main) en dernier.
   ============================================================ */
'use strict';
(async () => {
  const main = document.currentScript.dataset.main;
  const load = src => new Promise(res => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = () => res(); document.head.appendChild(s); });
  /* panneau dans le cadre d'un autre site : rien ne démarre (cadre.js, chargé dans <head>) ; introuvable, un panneau encadré ne démarre pas non plus */
  if (!window.ALIXO_CADRE) await load('../app/js/cadre.js');
  if (window.ALIXO_CADRE === 'bloque' || (!window.ALIXO_CADRE && window.top !== window)) return;
  /* [adresse en ligne, adresse en local, « est-il là ? »] */
  const STEPS = [
    ['firebase-config.js', '../app/firebase-config.js', () => window.ALIXO_FIREBASE_CONFIG],
    ['vendor/firebase-app-compat.js', '../app/js/vendor/firebase-app-compat.js', () => window.firebase],
    ['vendor/firebase-auth-compat.js', '../app/js/vendor/firebase-auth-compat.js', () => window.firebase && window.firebase.auth],
    ['vendor/firebase-firestore-compat.js', '../app/js/vendor/firebase-firestore-compat.js', () => window.firebase && window.firebase.firestore],
    ['editions.js', '../app/js/editions.js', () => window.ALIXO_EDITIONS]
  ];
  for (const [online, local, there] of STEPS) {
    if (!there()) await load(online);
    if (!there()) await load(local);
  }
  await load(main);
})();
