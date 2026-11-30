/* ============================================================
   Alixo — scènes de la présentation animée des nouveautés, version par version.
   ------------------------------------------------------------
   À chaque mise à jour, ajouter un bloc AlixoWhatsNew.register('x.y.z', { scenes: [...] }) EN TÊTE
   de ce fichier (le lecteur est js/whatsnew.js, le format y est documenté). Garder au plus les trois
   dernières versions : les plus anciennes se retirent (elles restent lisibles sur alixoapp.com/versions/).

   Règles d'écriture (voir .claude/skills/alixo-update/references/video.md) :
   - une idée par scène, 4 à 7 scènes, 35 à 60 secondes au total ;
   - une scène « intro » (numéro de version), des scènes « feature » (titre court avec un mot en <em>,
     une phrase, 2 à 4 puces commençant par un <b>mot-clé</b>, une illustration `art`), une « outro » ;
   - le texte reprend la section « Nouveautés x.y.z » du README en langage d'utilisateur (jamais de
     nom de fichier ni de fonction).
   Aperçu : index.html?nouveautes=1.59.0 (ou nouveautes.html?v=1.59.0 en page seule).
   ============================================================ */
'use strict';

/* 1.59.2 : correctif de la vue par pages (texte sous la séparation, images habillées, filtre par jour) */
AlixoWhatsNew.register('1.59.2', {
  scenes: [
    { kind: 'intro', kicker: 'Correctif installé', title: 'Le texte reste<br>dans sa <em>page</em>', text: 'La vue par pages est réparée. Vos cours sont intacts : ils se remettent en place à l’ouverture.', dur: 6500 },
    { kicker: 'Correction', title: 'Plus de texte sous la <em>bande</em>', text: 'Pendant la frappe, les pages se recalculent dès qu’un paragraphe change de hauteur.',
      bullets: ['<b>Correcteur</b> : sa suggestion ne décale plus les pages', '<b>Encadrés</b> : y placer le curseur ne déplace plus rien', '<b>Marges</b> : le bas de page reste vide, le numéro lisible'],
      art: 'spell', accent: '#33658a', accent2: '#2e8b6a', dur: 9500 },
    { kicker: 'Correction', title: 'L’<em>image</em> suit son texte', text: 'Une image placée à gauche ou à droite change de page avec le paragraphe qui l’accompagne.',
      bullets: ['<b>À l’écran</b> : plus de texte qui continue sans son image', '<b>Dans le PDF</b> : exactement les mêmes pages'],
      art: { svg: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="9" height="8" rx="1.5"/><path d="M15 5h6M15 8.5h6M15 12h6M3 16h18M3 19.5h12"/></svg>' }, accent: '#2e8b6a', accent2: '#3d6bb5', dur: 8500 },
    { kicker: 'Correction', title: 'Un seul <em>jour</em>, des pages justes', text: 'Plan › Jours : n’afficher qu’un jour de cours ne laisse plus de grands vides.',
      bullets: ['<b>Blocs masqués</b> : ils ne comptent plus dans les pages', '<b>Mode Santé</b> : pareil pour le filtre de rang'],
      art: 'list', accent: '#b3762a', accent2: '#33658a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.59.1 : correctif de la vue par pages (numéro de page, bandes entre les pages) */
AlixoWhatsNew.register('1.59.1', {
  scenes: [
    { kind: 'intro', kicker: 'Correctif installé', title: 'Des <em>pages</em> propres,<br>à nouveau', text: 'La vue par pages de vos séances a été réparée : ce que vous voyez est ce que vous imprimez.', dur: 6000 },
    { kicker: 'Correction', title: 'Le <em>numéro</em> de page à sa place', text: 'En bas de chaque feuille, « 4 / 5 » est de nouveau centré dans la marge.',
      bullets: ['<b>Lisible</b> : plus de petit carré écrasé à gauche', '<b>Discret</b> : il ne passe plus jamais sur le texte', '<b>Onglets</b> : leurs numéros gardent leur pastille'],
      art: 'text', accent: '#33658a', accent2: '#2e8b6a', dur: 9000 },
    { kicker: 'Correction', title: 'Des <em>bandes</em> au bon endroit', text: 'La séparation grise entre deux pages suit maintenant votre texte, même pendant la frappe.',
      bullets: ['<b>Aucune ligne coupée</b> par la bande grise', '<b>Plus de grand vide</b> au milieu d’une page', '<b>Recalcul immédiat</b> dès que le contenu bouge'],
      art: 'text', accent: '#2e8b6a', accent2: '#3d6bb5', dur: 9500 },
    { kicker: 'Rappel', title: 'Écran et <em>PDF</em> identiques', text: 'Les pages affichées sont celles du PDF exporté : mêmes coupures, même nombre de pages.',
      bullets: ['<b>Exporter</b> : bouton ⤓ ou Ctrl+P, rien à régler', '<b>Réglage</b> : Paramètres › Écriture › « Feuille découpée en pages A4 »'],
      art: 'list', accent: '#b3762a', accent2: '#33658a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.59 : lien de partage sans compte, scan qui trouve la feuille, quiz IA / onglets / tâches redessinés, « / » fantôme corrigé */
AlixoWhatsNew.register('1.59.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Partagez d’un <em>lien</em>,<br>et trois écrans refaits', text: 'Un cours ouvert à qui a le lien, un scan plus sûr, et des corrections : en moins d’une minute.', dur: 5000 },
    { title: 'Un cours, un <em>lien</em>', text: 'Boîte Partager : « Toute personne disposant du lien peut consulter ». Pas besoin de compte pour lire.',
      bullets: ['<b>Sans compte</b> : le lien s’ouvre en lecture seule, sur ordinateur ou téléphone', '<b>Modifier</b> demande un compte : « Créer un compte » inscrit au partage', '<b>Vous gardez la main</b> : désactiver le lien coupe l’accès aussitôt'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M10 13a5 5 0 0 0 7.1 0l2.1-2.1a5 5 0 0 0-7.1-7.1L11 4.9"/><path d="M14 11a5 5 0 0 0-7.1 0l-2.1 2.1a5 5 0 0 0 7.1 7.1L13 19.1"/></svg>' }, accent: '#33658a', accent2: '#2e8b6a', dur: 8000 },
    { title: 'Le scan <em>trouve</em> la feuille', text: 'Bois, marbre, nappe à carreaux, table blanche, main dans le cadre : les quatre coins tombent juste.',
      bullets: ['<b>Au pixel près</b> sur l’écran « Vérifiez le cadrage »', '<b>Difficile ?</b> Le meilleur cadre trouvé est proposé, un coin se glisse au doigt', '<b>Sur le téléphone</b> : rien n’est envoyé pour l’analyse'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M8.5 7.5 16 8.5 15 16.5 7.5 15.5Z"/></svg>' }, accent: '#2e8b6a', accent2: '#3d6bb5', dur: 7500 },
    { title: 'Le <em>quiz</em> d’Alixo AI, refait', text: 'Réglages, préparation, questions, correction et résultats : cinq écrans clairs.',
      bullets: ['<b>Commencer</b> dès la première question prête', '<b>Clavier</b> : A B C D, V F, Entrée pour la suivante', '<b>Résultats</b> : score en anneau, « Refaire les questions ratées »'],
      art: 'quiz', accent: '#b3762a', accent2: '#c04343', dur: 7500 },
    { title: 'Des <em>onglets</em> en cartes', text: 'Jusqu’à trois : des pastilles. Au-delà : une fenêtre qui montre tous les onglets.',
      bullets: ['<b>Cartes</b> : clic pour ouvrir, double-clic pour renommer', '<b>Glisser</b> pour réordonner, « … » pour dupliquer ou supprimer', '<b>Clavier</b> : flèches, Entrée, F2, Échap'],
      art: 'storage', accent: '#3d6bb5', accent2: '#8a4b9c', dur: 7000 },
    { title: 'Des <em>tâches</em> plus lisibles', text: 'Bibliothèque › Tâches : vos vues et catégories à gauche, une barre d’ajout à droite.',
      bullets: ['<b>Ajouter</b> : Entrée, ou « ! », « !! », « #catégorie » dans la phrase', '<b>Échéance, priorité, catégorie</b> en trois boutons', '<b>Menu « … »</b> sur chaque tâche, terminées repliées'],
      art: 'list', accent: '#8a4b9c', accent2: '#33658a', dur: 7000 },
    { kicker: 'Correction', title: 'Fini le « / » <em>fantôme</em>', text: 'Le menu « / » s’ouvre toujours, et le caractère ne reste jamais dans votre texte.',
      bullets: ['<b>AZERTY, clavier virtuel, IME</b> : même résultat', '<b>Listes</b> : l’aide-mémoire est enfin à côté de la puce', '<b>Collage, Échap, clic</b> referment le menu proprement'],
      art: 'text', accent: '#c04343', accent2: '#b3762a', dur: 7000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});
