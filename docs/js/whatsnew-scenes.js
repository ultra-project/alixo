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
   Aperçu : index.html?nouveautes=1.68.0 (ou nouveautes.html?v=1.68.0 en page seule).
   ============================================================ */
'use strict';

/* 1.68 : synchronisation allégée, fusion entre appareils */
AlixoWhatsNew.register('1.68.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Une synchronisation<br>plus <em>légère</em>', text: 'Moins d’envois pendant que vous écrivez, et des cours réunis entre vos appareils.', dur: 5000 },
    { title: 'Moins d’envois, <em>toujours enregistré</em>', text: 'Chaque modification reste enregistrée tout de suite sur votre appareil.',
      bullets: ['<b>Vers votre compte</b> : en général, 20 secondes entre deux envois', '<b>Envoi immédiat</b> si vous changez d’onglet ou fermez Alixo', '<b>Retour du réseau</b> : ce qui attendait part aussitôt'],
      art: 'list', accent: '#2e8b6a', accent2: '#3d6bb5', dur: 8000 },
    { title: 'Deux appareils, <em>un seul cours</em>', text: 'Un cours modifié sur l’ordinateur et sur le téléphone est réuni quand c’est possible.',
      bullets: ['<b>Même passage modifié</b> : les deux versions sont gardées, à relire', '<b>Impossible à réunir ?</b> L’autre version est gardée en copie datée', '<b>Présentations, tableurs, planches, quiz</b> : la plus récente l’emporte'],
      art: 'cards', accent: '#3d6bb5', accent2: '#b3762a', dur: 9500 },
    { title: 'Se déconnecter <em>sereinement</em>', text: 'Alixo essaie d’envoyer vos dernières modifications avant de vous déconnecter.',
      bullets: ['<b>Séance reçue d’un autre membre</b> : un message prévient s’il en reste', '<b>Tout est parti ?</b> La déconnexion se fait comme avant'],
      art: { icon: '🔒' }, accent: '#8a4b9c', accent2: '#2e8b6a', dur: 7500 },
    { kind: 'outro', kicker: 'Bonne séance', title: 'C’est à vous.', text: 'Rien à régler ici. Pensez à mettre à jour Alixo sur vos autres appareils.', dur: 5500 }
  ]
});

/* 1.67 : fiches de révision « plan de métro » */
AlixoWhatsNew.register('1.67.0', {
  scenes: [
    { kind: 'intro', kicker: 'Mise à jour installée', title: 'Vos fiches,<br>comme un <em>plan de métro</em>', text: 'Les fiches de révision changent complètement, dans leur dessin comme dans leur contenu.', dur: 5000 },
    { title: 'Une ligne <em>à suivre</em>', text: 'Le cours se lit comme un trajet, du titre jusqu’aux questions.',
      bullets: ['<b>Une couleur</b> par partie, un arrêt par idée', '<b>La question du cours</b> en jaune, sous le titre', '<b>À retenir</b> : l’essentiel en 3 ou 4 points'],
      art: { image: 'nouveautes/1.67.0-ligne.png', alt: 'Haut d’une fiche : titre, question du cours, à retenir et première partie' }, accent: '#3d6bb5', accent2: '#c04343', dur: 8000 },
    { title: 'Comparer <em>sans confondre</em>', text: 'Quand deux notions se ressemblent, la ligne se dédouble.',
      bullets: ['<b>Côte à côte</b> : deux ou trois notions, critère par critère', '<b>Pièges</b> : l’erreur barrée, la bonne réponse en face', '<b>Selon la matière</b> : étapes, dates, chiffres, formules'],
      art: { image: 'nouveautes/1.67.0-comparer.png', alt: 'Comparaison de deux notions sur deux voies' }, accent: '#b3762a', accent2: '#2e8b6a', dur: 8000 },
    { title: 'Terminus : <em>se tester</em>', text: 'Chaque fiche se termine par quelques questions sur le cours.',
      bullets: ['<b>Touchez ou cliquez</b> une question : la réponse s’affiche', '<b>Un terme souligné</b> : Coco vous l’explique', '<b>Imprimée</b>, la fiche regroupe les réponses à la fin'],
      art: 'quiz', accent: '#2e8b6a', accent2: '#3d6bb5', dur: 7500 },
    { title: 'Toujours <em>sous la main</em>', text: 'Chaque fiche est enregistrée et se rouvre avec son design.',
      bullets: ['<b>Voir la fiche</b> : dans Artéfacts ou en haut de la séance', '<b>Modifiée</b> dans la séance, la fiche suit', '<b>Vos anciennes fiches</b> prennent aussi le nouveau dessin'],
      art: 'cards', accent: '#8a4b9c', accent2: '#b3762a', dur: 7500 },
    { kind: 'outro', kicker: 'Bonnes révisions', title: 'C’est à vous.', text: 'Ouvrez une séance, puis Alixo AI › Fiche de révision.', dur: 5500 }
  ]
});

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
