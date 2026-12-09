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
   Aperçu : index.html?nouveautes=1.66.0 (ou nouveautes.html?v=1.66.0 en page seule).
   ============================================================ */
'use strict';

/* 1.66 : calendriers Google / iCloud / Outlook dans l’agenda, complétion par Tab, correcteur renforcé, blocs pour toutes les filières, spécialité Agriculture */
AlixoWhatsNew.register('1.66.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Écrire plus vite,<br>tout <em>au même endroit</em>', text: 'Vos calendriers dans l’agenda, Tab pour finir vos phrases, un correcteur plus fort et des blocs pour chaque filière.', dur: 5000 },
    { title: 'Vos <em>calendriers</em> dans l’agenda', text: 'Google Agenda, iCloud ou Outlook : leurs événements s’affichent à côté de vos cours.',
      bullets: ['<b>Bouton Calendriers</b> de l’agenda : collez l’adresse iCal', '<b>Toutes les vues</b> : jour, semaine, mois, année, à sa couleur', '<b>Lecture seule</b> : Alixo n’écrit jamais dans vos agendas', '<b>Fichier .ics</b> : importez-le, il reste sur cet appareil'],
      art: 'agenda', accent: '#3d6bb5', accent2: '#b3762a', dur: 8500 },
    { title: 'Tab <em>termine</em> vos phrases', text: 'Pendant que vous écrivez une séance, Alixo propose parfois la suite en gris clair.',
      bullets: ['<b>Tab</b> l’accepte, toute autre touche la fait disparaître', '<b>Votre filière</b> : « en l’espèce », « le diagnostic différentiel »…', '<b>Sur votre appareil</b> : sans IA en ligne ni envoi de vos notes', '<b>Pour la couper</b> : Paramètres › Écriture › Complétion'],
      art: 'ghost', accent: '#8a4b9c', accent2: '#33658a', dur: 8500 },
    { title: 'Un correcteur <em>plus fort</em>', text: 'Environ 385 fautes fréquentes de plus, et de nouvelles règles de grammaire.',
      bullets: ['<b>Fautes courantes</b> : « dévelloper », « apeller », « parmis »…', '<b>Homophones</b> : a / à, ou / où, son / sont, ce / se, peu / peut', '<b>Accords</b> : « je peut », « ils mange », « il a manger »', '<b>Sigles et abréviations</b> : jamais touchés'],
      art: 'spell', accent: '#c04343', accent2: '#3d6bb5', dur: 8000 },
    { title: 'Des blocs pour <em>chaque filière</em>', text: 'Dans le menu « / » : 48 fiches, 20 encadrés, 6 modèles de tableau et 10 calculateurs.',
      bullets: ['<b>Droit</b> : commentaire d’arrêt, adage latin, revirement', '<b>Économie, gestion</b> : compte en T, bilan, seuil de rentabilité', '<b>Maths, santé, lettres…</b> : théorème, imagerie, figure de style', '<b>Vos spécialités</b> d’abord ; la recherche les trouve tous'],
      art: 'cards', accent: '#33658a', accent2: '#b3762a', dur: 8000 },
    { kicker: 'Nouvelle spécialité', title: 'Place à l’<em>agronomie</em>', text: 'Pour les BTSA, les licences pro, les écoles d’agronomie et le lycée agricole.',
      bullets: ['<b>Fiches</b> : culture, sol, bioagresseur, conduite d’élevage…', '<b>Encadrés</b> : réglementation et observation terrain', '<b>Calculateurs</b> : pulvérisation, bilan azoté, marge brute'],
      art: { svg: '<svg viewBox="0 0 24 24"><path d="M12 22V8"/><path d="M12 8c-3 0-4-2-4-5 3 0 4 2 4 5Zm0 0c3 0 4-2 4-5-3 0-4 2-4 5ZM12 13c-3 0-4-2-4-5 3 0 4 2 4 5Zm0 0c3 0 4-2 4-5-3 0-4 2-4 5ZM12 18c-3 0-4-2-4-5 3 0 4 2 4 5Zm0 0c3 0 4-2 4-5-3 0-4 2-4 5Z"/></svg>' },
      accent: '#2e8b6a', accent2: '#b3762a', dur: 7000 },
    { kind: 'outro', kicker: 'Et aussi', title: 'Une IA <em>plus juste</em>', text: 'Alixo AI colle mieux à votre cours et coûte moins cher, et les onglets sont plus discrets. Bonne séance !', dur: 6500 }
  ]
});

/* 1.65 : agenda à quatre vues et cours une semaine sur deux, barre latérale redimensionnable, icônes partout dans le texte */
AlixoWhatsNew.register('1.65.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Un agenda <em>à votre mesure</em>', text: 'Quatre vues, les cours une semaine sur deux, une barre latérale à la bonne largeur.', dur: 5000 },
    { title: 'Jour, semaine, mois, <em>année</em>', text: 'L’agenda de la bibliothèque change de vue d’un clic, en haut à droite.',
      bullets: ['<b>Semaine et jour</b> : vos cours rangés heure par heure', '<b>Année</b> : douze mois d’un coup d’œil', '<b>Double-clic</b> sur un créneau libre pour y ajouter un cours', '<b>Plus de surlignage bleu</b> quand on clique dans la grille'],
      art: 'agenda', accent: '#3d6bb5', accent2: '#b3762a', dur: 8500 },
    { title: 'Une semaine <em>sur deux</em>', text: 'Les TD en alternance se notent enfin en une fois.',
      bullets: ['<b>Nouvelle case</b> sous « Se répète chaque semaine »', '<b>Une seule série</b> : la supprimer retire toutes ses dates', '<b>Annuler</b> dans le message la rétablit tout entière'],
      art: 'list', accent: '#2e8b6a', accent2: '#3d6bb5', dur: 7500 },
    { title: 'Une barre latérale <em>ajustable</em>', text: 'Plus de bouton à côté : on attrape le bord de la barre, comme pour une fenêtre.',
      bullets: ['<b>Glisser le bord</b> pour l’élargir ou la réduire', '<b>Jusqu’au bout</b> ou Ctrl+\\ : elle se ferme', '<b>L’icône</b> revient en haut à gauche pour la rouvrir'],
      art: 'sidebar', accent: '#8a4b9c', accent2: '#33658a', dur: 7500 },
    { title: 'Des icônes <em>partout</em>', text: 'La commande « /icon » marche maintenant dans tous les blocs où l’on écrit.',
      bullets: ['<b>Tableaux, fiches, citations</b> : « / » puis « icon »', '<b>Sélection</b> : les icônes se surlignent avec le texte', '<b>Copier-coller</b> les garde, couleur comprise'],
      art: 'inlineicon', accent: '#c04343', accent2: '#b3762a', dur: 7500 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.64 : fiches d’arrêt redessinées et cas pratique, icônes dans le texte, Coco allégé, séances sans rien d’ajouté, pastilles de fenêtre */
AlixoWhatsNew.register('1.64.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Fiches, icônes,<br>et un Coco <em>plus simple</em>', text: 'Le cas pratique pour le droit, et des séances sans rien d’ajouté.', dur: 5000 },
    { title: 'Voici le <em>cas pratique</em>', text: 'Les fiches de droit sont redessinées, et le syllogisme a enfin son bloc.',
      bullets: ['<b>Menu « / »</b> › Cas pratique, pour le droit', '<b>Raisonnement</b> : deux cartes, Majeure et Mineure', '<b>Fiche d’arrêt</b> redessinée : libellés à gauche', '<b>Double-clic</b> sur une partie pour la renommer'],
      art: 'fiche', accent: '#4a5fc1', accent2: '#8c4351', dur: 8500 },
    { title: 'Des <em>icônes</em> dans le texte', text: 'Une petite icône devant ou derrière un mot, pour repérer l’essentiel d’un coup d’œil.',
      bullets: ['<b>« /icon »</b> : l’icône se pose là où vous écrivez', '<b>Un clic</b> : couleur, fond, forme (carré, arrondi, rond)', '<b>PDF</b> : noire par défaut, votre couleur est conservée'],
      art: 'inlineicon', accent: '#c04343', accent2: '#b3762a', dur: 8000 },
    { title: 'Coco, <em>plus simple</em>', text: 'Sur le côté, tant que vous n’avez rien demandé, le panneau ne montre que l’essentiel.',
      bullets: ['<b>La barre d’écriture</b> au milieu, rien d’autre à lire', '<b>Deux boutons</b> : « Fiche de révision » et « Quiz »', '<b>Au premier message</b>, le fil apparaît', '<b>Toutes les largeurs</b>, jusqu’au téléphone'],
      art: 'coco', accent: '#8a4b9c', accent2: '#3d6bb5', dur: 8000 },
    { title: 'Rien que <em>votre texte</em>', text: 'La feuille et le PDF d’une séance ne portent plus que votre contenu.',
      bullets: ['<b>Professeur, onglet, sommaire</b> : plus rien d’ajouté', '<b>Pied de page</b> : seulement le numéro de page', '<b>Frises verticales</b> entières dans le PDF', '<b>Le professeur</b> se règle dans « Modifier le dossier »'],
      art: 'text', accent: '#2e8b6a', accent2: '#33658a', dur: 8500 },
    { kicker: 'Et aussi', title: 'Une <em>pastille</em> par fenêtre', text: 'Sur Windows, avec « Une fenêtre par document », la barre des tâches dit qui est qui.',
      bullets: ['<b>Maison</b> pour l’accueil, icône de fichier Alixo ailleurs', '<b>Séance, tableur, quiz…</b> : à chacun la sienne', '<b>Lien partagé</b> en échec : le message dit pourquoi'],
      art: 'badges', accent: '#33658a', accent2: '#b3762a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});
