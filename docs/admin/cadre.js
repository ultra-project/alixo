/* ============================================================
   Alixo — page ouverte dans le cadre (iframe) d'un autre site
   Un site qui affiche Alixo dans un cadre peut le rendre transparent et faire cliquer à l'aveugle (« clickjacking »).
   L'hébergement des pages n'envoie pas d'en-tête (X-Frame-Options, frame-ancestors) et une balise <meta> ne peut pas porter
   cette règle : ce script, chargé avant tout autre, arrête la page et ne montre qu'un lien vers un nouvel onglet.
   Alixo s'encadre lui-même (écran partagé, aperçus de widgets) : même origine à tous les niveaux, rien ne change.
   Publié aussi à côté du panneau d'administration (.github/workflows/admin-pages.yml).
   ============================================================ */
'use strict';
(() => {
  /* tous les cadres au-dessus de la page, jusqu'à la fenêtre : lire l'adresse d'une page d'une autre origine lève une erreur */
  const foreign = () => {
    try { for (let w = window; w !== w.parent; w = w.parent) if (w.parent.location.origin !== location.origin) return true; return false; } catch { return true; }
  };
  window.ALIXO_CADRE = foreign() ? 'bloque' : 'ok';   // lu par admin/load.js
  if (window.ALIXO_CADRE === 'ok') return;
  /* la suite de la page devient du texte (aucun script lu, aucune image chargée), puis le chargement s'arrête */
  try { document.write('<plaintext hidden>'); } catch { /* script ajouté après la lecture de la page */ }
  try { window.stop(); } catch { /* */ }
  /* styles posés par propriété : permis par la règle de sécurité (CSP) de chaque page */
  const el = (tag, css, text) => { const e = document.createElement(tag); Object.assign(e.style, css); if (text) e.textContent = text; return e; };
  const head = document.createElement('head'), title = el('title', {}, 'Alixo');
  head.appendChild(title);
  const body = el('body', { margin: '0', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', padding: '16px', boxSizing: 'border-box', font: '16px/1.5 system-ui, sans-serif', textAlign: 'center', background: 'Canvas', color: 'CanvasText' });
  const a = el('a', { color: 'LinkText', fontWeight: '600', padding: '10px 14px' }, 'Ouvrir Alixo');
  a.href = location.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = 'S’ouvre dans un nouvel onglet';
  body.append(el('p', { margin: '0' }, 'Par sécurité, Alixo ne s’affiche pas à l’intérieur d’un autre site.'), a);
  document.documentElement.style.colorScheme = 'light dark';
  document.documentElement.replaceChildren(head, body);
})();
