# BOZER NEURAL — Studio de création animée

Ce dépôt contient les outils créatifs de **BOZER NEURAL**, indépendants de l'application Android BOZER. L'atelier réunit dessin/animation 2D, construction 3D, découpage de production et compositing d'images.

## Ouvrir les espaces

- **[Dessin et animation 2D](studio/index.html)** — dessin au doigt ou au stylet, calques, chronologie, storyboard et export PNG.
- **[Construction 3D](studio/scene3d.html)** — décors, primitives, personnage principal Aren, dont le visage utilise une surface faciale procédurale sculptée et une coiffure courte texturée, guidées par la référence faciale du créateur, articulé avec expressions de base, import GLB, animations de modèles et caméra.
- **[Production des plans](studio/production.html)** — liste ordonnée des plans, durée, notes, état d'avancement et prévisualisation du rythme.
- **[Compositing 2D + 3D](studio/compositor.html)** — superposition de rendus 3D et de dessins 2D, transformations et export PNG.

## Fonctions présentes

### Dessin et animation 2D
- Toile de travail 1280 × 720, stylet/tactile, pinceau, gomme, ligne, rectangle et ellipse.
- Calques indépendants par image : ajout, duplication, suppression, visibilité, verrouillage et ordre.
- Migration automatique des anciens projets à un seul dessin vers un calque « Dessin ».
- Chronologie image par image, duplication, suppression, réorganisation, pelure d'oignon et storyboard.
- Lecture jusqu'à 24 images/seconde.
- Import/export de projet JSON, PNG, planche de prévisualisation et WebM silencieuse selon navigateur.
- Export PNG à 1280 × 720, Full HD, 2K, 4K ou 8K (7680 × 4320), selon la mémoire disponible.

### Construction et animation 3D
- Scène temps réel, éclairage, ombres, grille et caméra orbitale.
- Volumes simples, rig hiérarchique d’Aren avec coudes et genoux, visage à éléments animables, clips de marche, respiration/clignements, sourire, inquiétude et parole. Modèle procédural stylisé de préproduction, sélection et transformations.
- Import de modèles GLB autonomes. Les animations incluses dans le fichier peuvent être sélectionnées et lues.
- Bibliothèque GLB locale stockée dans IndexedDB, sauvegarde de la scène et de ses transformations.
- Captures de positions caméra, interpolation de la trajectoire et export GLB incluant les clips du modèle et la caméra animée.
- Export d'une image fixe de la scène en Full HD, 4K ou 8K si les limites du GPU le permettent.

### Production et compositing
- Découpage en plans 2D, 3D ou hybrides, ordre, durée, intention/action, notes caméra, ressources et état.
- Prévisualisation temporisée de la séquence et calcul du nombre d'images à la cadence choisie.
- Compositeur d'images avec import PNG/JPG/WebP, pile de calques, visibilité, verrouillage, position, échelle, rotation et opacité.
- Export du composite en 1280, Full HD, 2K, 4K ou 8K PNG.

## Sauvegarde

Les projets sont enregistrés localement dans le navigateur. Les scènes 3D et les images du compositeur utilisent IndexedDB pour conserver leurs fichiers sources sur l'appareil. Les projets ne sont pas synchronisés entre appareils ni automatiquement envoyés sur GitHub. Exporte les images finales et les fichiers GLB/JSON à conserver.

## Limites importantes

Le studio dispose maintenant de fondations utilisables, mais ce n'est pas encore une chaîne complète de long métrage. Le mannequin 3D est un rig hiérarchique de blocage, pas un système de skinning professionnel. Les modèles importés doivent déjà contenir leur rig et leurs clips si l'on veut les animer. Le compositeur rassemble des images fixes ; il ne monte pas encore une vidéo hybride multi-plans. Il n'existe pas encore de piste audio, doublage, synchronisation labiale, rendu vidéo final multipiste, ni génération automatique de personnages ou de décors.

La 3D charge Three.js depuis un CDN : connexion internet et navigateur WebGL requis. Les exports 4K/8K peuvent échouer sur des appareils dont le GPU ou la mémoire est limités.

## Direction artistique

Futur 2050 lumineux et humain : architecture blanche/perlée, verre, jardins, montagnes, forêts et technologie discrète. Les personnages doivent rester naturels et expressifs. Les décisions validées du canon sont conservées dans [project/canon.json](project/canon.json).


## Première scène de développement visuel

L'atelier 3D contient un preset **« Créer le plan d'ouverture : Aren + cité 2050 »**. Il crée une première proposition de blocage 3D d'Aren avant son éveil, la cité blanche végétalisée et deux positions de caméra pour tester un reveal d'ouverture. C'est une base de prévisualisation, pas un modèle de personnage final ni un décor de long métrage terminé. Voir [la fiche visuelle d'Aren](project/visual-development/aren-first-pass.md) et [la fiche de la cité](project/visual-development/city-2050-first-pass.md).
