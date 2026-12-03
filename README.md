# BOZER NEURAL — Studio de création animée

Ce dépôt réunit la préproduction de l'univers **BOZER NEURAL** et un atelier hybride 2D + 3D, séparé de l'application Android BOZER.

## Ouvrir les ateliers

- **Dessin et animation 2D** : ouvrir [studio/index.html](studio/index.html).
- **Construction de scènes 3D** : ouvrir [studio/scene3d.html](studio/scene3d.html).

L'atelier 2D fonctionne sans bibliothèque externe. L'atelier 3D charge Three.js depuis un CDN et nécessite donc une connexion Internet et un navigateur compatible WebGL.

## Fonctions disponibles

### Atelier 2D
- Toile 1280 × 720, dessin tactile/stylet, pinceau, gomme et formes.
- Chronologie image par image, duplication, suppression et réorganisation.
- Pelure d'oignon, lecture jusqu'à 24 images/seconde, storyboard et notes.
- Sauvegarde locale, import/export JSON, PNG, planche et vidéo WebM silencieuse si prise en charge.

### Atelier 3D — première fondation
- Vue 3D temps réel avec caméra orbitale, grille, éclairage et ombres.
- Ajout de volumes (cube, sphère, plateforme), sélection et transformations : déplacer, tourner, redimensionner.
- Renommage des objets, sauvegarde locale et export de scène au format GLB.

## Pipeline de production visé

Le studio évoluera vers un flux de production où les scènes 3D servent aux décors, layouts et mouvements de caméra, tandis que le dessin 2D sert aux personnages, expressions, animation traditionnelle et effets dessinés. Les deux seront réunis dans le compositing.

Étapes à construire ensuite : calques 2D indépendants, scènes/plans multiples, matériaux et textures, modèles de personnages, rigging, animation 3D, caméra animée, import des éléments 2D dans les scènes, compositing, audio/dialogues et montage final.

**Important :** ce dépôt contient maintenant deux ateliers de base, pas encore un logiciel complet de long métrage. L'export GLB est disponible dans le module 3D. Le rendu 8K, le rigging avancé, l'animation de personnages, la génération automatique d'assets et le montage final ne sont pas encore implémentés.

## Sauvegarde et confidentialité

Les projets sont enregistrés dans le stockage local du navigateur de l'appareil utilisé. Ils ne sont pas synchronisés sur GitHub ni entre appareils. Exporte régulièrement les projets JSON et les scènes GLB.

## Direction artistique

Futur 2050 lumineux et humain : architecture blanche/perlée, verre, jardins, montagnes, forêts et technologie discrète. Personnages naturels, expressifs et habillés sobrement. Les idées provisoires restent distinctes des éléments déjà fixés dans [project/canon.json](project/canon.json).
