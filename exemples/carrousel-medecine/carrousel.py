import sys,os;sys.path.insert(0,os.environ.get('OUTIL','/home/claude/alixo/outil'))
from carrousel import *
S=[
'''<div class="c cv"><div class="r">Parcoursup 2027</div><h1 style="margin-top:24px">Tu veux faire médecine&nbsp;?</h1><h1 style="font-size:88px;margin-top:40px">Avec cette matière, seulement <span class="u" style="color:#d8202f;font-size:128px">7&nbsp;%</span> ont été pris en santé</h1>
<div class="r" style="margin-top:70px;font-size:92px;transform:rotate(-3deg)">Et tu vas devoir en choisir une&nbsp;!</div></div>''',
sl(1,'PASS et L.AS, c\'est fini','À la rentrée 2027, une seule voie : la licence portail santé.',rows(('Cours de santé','24 à 30 crédits'),('Ta matière','24 à 30 crédits'),('Transversal','6 à 12 crédits')),'Ta matière pèse autant que la santé&nbsp;!'),
sl(2,'Avant, l\'écart était énorme','Part des L.AS admis en santé, en un ou deux ans :',rows(('Sciences de la vie','34,8 %'),('Lettres et arts','31,4 %'),('Moyenne','25,7 %'),('Droit, sciences po, AES','7 %')),'Entrés en 2022. Santé = médecine, pharma, dentaire, sage-femme, kiné.'),
sl(3,'Pas de panique','Ces chiffres ne disent pas que le droit te bloque.','<div class="k" style="font-size:47px;line-height:1.25">Les élèves n\'ont pas forcément le même profil d\'une matière à l\'autre.<br><br>Et ce sont les <b>anciennes L.AS</b> : la nouvelle licence n\'a encore aucun résultat.</div>','Un indice, pas une sentence.'),
sl(4,'Les 3 questions à te poser','Avant de choisir ta matière :',rows(('Elle te plaît&nbsp;?','vraiment'),('Tu la valides&nbsp;?','toute l\'année'),('Un métier après&nbsp;?','sans la santé')),'Pas pris ? C\'est là que tu peux continuer.'),
'''<div class="c"><h1>À noter dans ton agenda</h1>'''+rows(('Début des vœux','18 janvier'),('Fin des vœux','11 mars'),('Dossier confirmé','1er avril'),('Réponses','1er juin'))+'''<p>Un seul vœu licence portail santé, puis un sous-vœu par matière.</p>
<div class="r" style="margin-top:40px">Et toi, tu prends quelle matière&nbsp;?</div>'''+alixo()+'</div>']
if __name__=='__main__':rendre(S,sys.argv[1])
