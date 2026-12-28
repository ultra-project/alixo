/* 1.69.1 : thème choisi (clair / sombre / auto) appliqué avant le premier rendu — chargé dans <head> (la règle de sécurité de
   la page n'admet aucun script intégré) */
try { const t = localStorage.getItem('alixo.admin.theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* stockage indisponible */ }
