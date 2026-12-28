# Méthode des posts X et Threads @alixoapp

Comptes 100 % droit, du lundi au vendredi, même image et même texte sur les deux réseaux, pour étudiants en droit, enseignants et praticiens. Ton sobre, précis, neutre. Pas de blague ni de dessin animé.

## Sujets
Alterner : arrêt récent (Cour de cassation, Conseil constitutionnel, Conseil d'État, CJUE, CEDH), réforme ou texte entré en vigueur, chiffre officiel sur la justice. Préférer les décisions publiées au Bulletin de moins de 3 semaines, utiles en cours ou en TD.

Couvrir toutes les matières : civil, pénal, travail, administratif, constitutionnel, européen, procédure.
Le droit pénal international et le terrorisme restent exceptionnels : seulement si un fait d'actualité majeur le justifie, jamais comme rubrique régulière.

## Vérification (obligatoire)
1. Deux sources concordantes, dont une officielle (courdecassation.fr, legifrance.gouv.fr, conseil-constitutionnel.fr, curia, hudoc, icc-cpi.int, justice.gouv.fr). Si le texte complet n'a pas pu être lu, le dire dans le compte rendu.
2. Date, formation, numéro de pourvoi et solution recopiés depuis la source.
3. La portée exacte est écrite sur l'image, avec sa limite (« dans le champ de… »). Ne pas présenter un rejet ou une décision d'espèce comme un revirement.
4. Une décision ancienne n'est jamais présentée comme une nouvelle.
5. Un doute sur un point : on change de sujet.

## Limites
Pas de nom de particulier, même public. Pas de culpabilité affirmée avant condamnation définitive : préciser « en première instance » ou « par défaut ». Pas de prise de position politique, pas de détail sur la commission d'attentats, pas de conseil juridique personnalisé, pas de logo d'institution.

## Fabrication
Partir d'un modèle de `x/modeles/` (`arret`, `comparaison`, `ce-qui-change`, `chiffre`), remplacer tous les textes, garder la grille, les couleurs, le logo et la ligne de référence. Texte de 26 px minimum. `python3 x/rendre.py post.html image.png` doit afficher `ok`, puis regarder l'image. Texte du post : 270 caractères maximum, la règle d'abord, la référence à la fin, aucun mot-dièse. Texte alternatif sur l'image.
