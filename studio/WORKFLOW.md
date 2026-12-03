# Pipeline de production hybride 2D + 3D

Ce document est la feuille de route technique et artistique. Une étape est terminée uniquement lorsqu'elle existe dans le logiciel et a été vérifiée.

## Répartition des techniques

- **2D** : dessin des personnages, expressions, poses, animation traditionnelle, effets dessinés et retouches.
- **3D** : volumes de décors, architecture, accessoires, layout, perspective, éclairage et caméra.
- **Compositing** : réunion des rendus 3D et des éléments 2D dans le même plan.

## Pipeline de production visé

1. Scénario, dialogues et continuité.
2. Design des personnages, costumes, accessoires et lieux.
3. Storyboard et découpage des plans.
4. Animatique et rythme de séquence.
5. Layout 3D : décors, volumes, placement des personnages et cadrage.
6. Modèles 2D/3D selon les besoins du plan.
7. Animation clé, intervallages 2D et animation 3D.
8. Clean-up, matériaux, textures et couleurs.
9. Éclairage, caméra et effets visuels.
10. Compositing 2D/3D.
11. Dialogues, bruitages, musique autorisée et montage.
12. Export master et déclinaisons.

## Modules réellement présents

### Atelier 2D
- Toile 1280 × 720.
- Dessin tactile/stylet, pinceau, gomme et formes.
- Chronologie, duplication, réorganisation et pelure d'oignon.
- Lecture jusqu'à 24 fps et storyboard par image.
- Sauvegarde locale et exports JSON, PNG, planche et WebM silencieuse selon navigateur.

### Atelier 3D — fondation
- Scène Three.js temps réel avec caméra orbitale, grille et éclairage.
- Ajout cube, sphère et plateforme.
- Sélection, déplacement, rotation, échelle et renommage.
- Sauvegarde locale et export GLB.

## Prochaines étapes de développement

1. Calques 2D indépendants par image (personnage, décor, effets).
2. Gestion des scènes et plans, avec durées et ordre de montage.
3. Import de modèles GLB, matériaux/textures et bibliothèque d'assets.
4. Caméra 3D animable et sauvegarde de vues.
5. Modèles de personnages, rigging et animation 3D.
6. Liaison du rendu 3D avec les calques et dessins 2D.
7. Compositing, audio, dialogues, synchronisation labiale et montage.
8. Exports haute résolution et rendu par lots.

Ne jamais annoncer une fonction comme disponible avant son implémentation et ses tests. La résolution 8K, le rigging complet, l'animation de personnages, la génération automatique d'assets et le montage final restent des objectifs, pas des fonctions actuelles.

## Règles de production

- Travailler plan par plan et conserver les projets sources.
- Garder les modèles et proportions cohérents d'un plan à l'autre.
- Séparer les éléments validés du canon des idées provisoires.
- Préserver le futur 2050 lumineux : personnages humains, décors détaillés, nature et technologie discrète.
