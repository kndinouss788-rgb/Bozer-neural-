# Aren — première proposition visuelle

**Statut :** proposition de préproduction à valider, pas une modification du canon.

## Éléments canoniques conservés
- 19 ans, héros principal.
- Avant l'éveil : cheveux noirs, yeux brun foncé, visage naturel, silhouette athlétique.
- Courageux, généreux, protecteur et obstiné ; impulsif quand ses proches sont menacés.
- Après l'éveil Neural, ses cheveux deviennent blancs/argentés de façon permanente ; le visage et l'apparence humaine restent les mêmes.

## Direction du premier modèle 3D
- Silhouette humaine jeune, proportions crédibles et posture détendue.
- Visage doux mais déterminé, yeux brun foncé, sourcils expressifs et coiffure noire courte avec une mèche frontale.
- Veste claire simple sur un haut sombre, pantalon graphite et chaussures discrètes.
- Aucun exosquelette, aucune armure permanente, aucun accessoire SF gratuit.
- Palette perle, gris, graphite et peau naturelle.

## Ce que le preset contient
Le modèle de blocage est construit avec des volumes 3D séparés et quelques pivots articulés. Il propose une marche cyclique et une respiration légère pour tester la silhouette. Il ne s'agit pas encore d'un modèle anatomique final, d'un rig à skin weights ni d'un modèle prêt à tourner en production.

## Validation artistique à faire
- Forme exacte du visage et coiffure.
- Coupe de veste, couleurs et détails de tenue.
- Taille et proportions définitives.
- Expressions faciales et vues de référence face/profil/dos.


## Deuxième passe — personnage animé réutilisable

Le preset de l'atelier 3D comprend désormais :
- Un rig hiérarchique avec bras et jambes en deux segments, coudes, genoux, mains et pieds.
- Des éléments faciaux séparés et animables : yeux, iris, sourcils et bouche.
- Des clips de prévisualisation : marche naturelle, respiration avec clignements, sourire discret, inquiétude et parole.
- Des pivots nommés et sauvegardés dans la scène pour faciliter les prochaines poses.

**Limite assumée :** Aren reste un personnage stylisé construit en volumes procéduraux. Il n'a pas encore de maillage organique sculpté ni de skinning par poids, et les mouvements de bouche ne sont pas synchronisés à une voix. La prochaine étape de qualité sera un modèle détaillé, un rig déformable et une bibliothèque de poses validées.


## Troisième passe — ressemblance du protagoniste

La direction du visage est maintenant fondée uniquement sur la photo de référence fournie par le créateur :
- Teint brun foncé chaud, sans reprendre l'éclairage orange de la photo.
- Visage ovale avec une mâchoire plus douce et un menton légèrement resserré.
- Yeux brun très foncé, paupières légèrement étirées et sourcils plus présents.
- Nez avec arête, pointe et ailes mieux définies.
- Lèvres plus pleines, avec volumes supérieur et inférieur distincts.

La photo sert de référence faciale uniquement. Le bonnet, les vêtements, le mur, l'arrière-plan, les emojis et les autres éléments de la photo ne font pas partie du design. La coiffure reste une proposition indépendante, cohérente avec le canon d'Aren (cheveux noirs avant l'éveil). Aucun fichier photo n'est intégré au dépôt.

**À noter :** cette passe améliore les volumes du visage procédural ; elle ne garantit pas encore une ressemblance photoréaliste. Une sculpture faciale détaillée et des vues de référence face/profil seront nécessaires pour affiner la ressemblance.


## Quatrième passe — volume facial sculpté et coiffure

Le visage n'est plus une simple sphère recouverte d'éléments. La silhouette est maintenant construite par une surface faciale paramétrique à anneaux : menton resserré, mâchoire, joues, largeur des tempes et front. Les volumes du nez, du philtrum, des lèvres, des paupières et des oreilles sont différenciés. La coiffure devient une coupe courte texturée par de petites boucles noires, indépendante des accessoires de la photo source.

La référence photographique sert uniquement à orienter les proportions du visage et son teint. Aucun bonnet, vêtement, décor ou autre élément de la photo n'est utilisé. Le corps et la tenue restent des éléments de personnage séparés.

**État réel :** sculpture procédurale de prévisualisation avec surface faciale continue et détails en volumes ; ce n'est pas encore un scan 3D ni un sculpt manuel haute fidélité. La forme doit encore être revue dans l'atelier 3D sous plusieurs angles avant validation artistique.
