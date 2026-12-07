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
   Aperçu : index.html?nouveautes=1.64.0 (ou nouveautes.html?v=1.64.0 en page seule).
   ============================================================ */
'use strict';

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

/* 1.63 : synchronisation fiabilisée (bannières, dossiers, séances retrouvées), questionnaire de bienvenue, retrait d’Apple */
AlixoWhatsNew.register('1.63.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Vos cours,<br><em>bien gardés</em>', text: 'La synchronisation entre vos appareils a été revue de fond en comble.', dur: 5000 },
    { title: 'Des dossiers qui <em>restent</em>', text: 'Une bannière ou un dossier ne sont plus effacés par un autre de vos appareils.',
      bullets: ['<b>Bannières</b> : couleur, motif ou image, conservés partout', '<b>Dossier par dossier</b> : la modification la plus récente l’emporte', '<b>Hors ligne</b> : un appareil en retard n’écrase plus votre compte'],
      art: 'cards', accent: '#33658a', accent2: '#8a4b9c', dur: 8000 },
    { title: 'Vos séances <em>retrouvées</em>', text: 'Une séance dont le dossier avait disparu n’était plus affichée nulle part : elle revient.',
      bullets: ['<b>À la racine</b> de « Mes cours », prêtes à être rangées', '<b>Un message</b> et la cloche vous disent combien', '<b>Rien n’était perdu</b> : elles étaient seulement masquées'],
      art: 'text', accent: '#2e8b6a', accent2: '#33658a', dur: 8000 },
    { title: 'Une synchronisation qui <em>dit vrai</em>', text: 'Agenda, tâches, images : un envoi raté ne passe plus inaperçu.',
      bullets: ['<b>Nouvel essai</b> automatique après un échec', '<b>Indicateur</b> : « hors ligne » ou erreur, jamais « synchronisé » à tort', '<b>Suppressions</b> : elles se propagent au lieu de revenir'],
      art: 'list', accent: '#b3762a', accent2: '#2e8b6a', dur: 8000 },
    { kicker: 'Nouveaux comptes', title: 'Un accueil <em>pas à pas</em>', text: 'Le questionnaire de bienvenue suit un fil d’étapes, jusqu’au récapitulatif.',
      bullets: ['<b>Niveau, classe, matières</b> : des cartes à choisir', '<b>Connexion</b> : le formulaire ne change pas', '<b>Apple</b> n’est plus proposé : utilisez « Mot de passe oublié ? »'],
      art: 'palette', accent: '#3d6bb5', accent2: '#b3762a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Le détail est sur alixoapp.com/versions — et dans Paramètres › À propos.', dur: 6000 }
  ]
});

/* 1.62 : Coco au travail — curseurs animés quand l’IA crée ou modifie un document */
AlixoWhatsNew.register('1.62.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Regardez <em>Coco</em><br>travailler', text: 'Quand Coco crée ou modifie un document, vous le voyez faire, en direct.', dur: 5000 },
    { title: 'Des <em>curseurs</em> qui s’activent', text: 'Plusieurs curseurs colorés se répartissent le travail et vont droit à ce qui change.',
      bullets: ['<b>Rédaction</b> : le texte ajouté apparaît sous le curseur', '<b>Mise en page</b> et <b>correction</b> : chaque curseur a son rôle et sa couleur', '<b>Un clic</b> à chaque modification : rien ne passe inaperçu'],
      art: 'text', accent: '#b4490a', accent2: '#7c3aed', dur: 8000 },
    { title: 'Partout où Coco <em>écrit</em>', text: 'Séances, présentations, tableurs, planches et quiz : même spectacle.',
      bullets: ['<b>Tableur</b> : les cases se remplissent une à une', '<b>Présentation</b> : les nouvelles diapositives se dessinent', '<b>Création</b> : la séance se construit pendant que Coco l’écrit'],
      art: 'grid', accent: '#15803d', accent2: '#b4490a', dur: 8000 },
    { kicker: 'À votre main', title: 'Jamais <em>gênant</em>', text: 'Les curseurs ne prennent pas la main : vous gardez la vôtre à tout moment.',
      bullets: ['<b>Un clic ou une touche</b> : tout s’affiche d’un coup', '<b>Aucune IA en plus</b> : l’animation se joue sur votre appareil', '<b>Paramètres › IA</b> : « Montrer Coco au travail » pour les couper'],
      art: 'list', accent: '#7c3aed', accent2: '#2e8b6a', dur: 8000 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Demandez quelque chose à Coco et regardez-le faire. Le détail est sur alixoapp.com/versions.', dur: 6000 }
  ]
});
