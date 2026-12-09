# BRUME

Jeu d’**horreur et d’exploration en 3D façon PlayStation 1**, jouable dans le navigateur.
Tu te réveilles dans la cour d’une école abandonnée, la nuit, dans la brume. Le portail est fermé, et quelque chose rôde dans les couloirs.

HTML, CSS et JavaScript, avec un moteur 3D **WebGL écrit à la main**. Aucune bibliothèque, aucune image ni aucun son à charger : tout est généré par le code.

## Contrôles

| Action | Touche |
|---|---|
| Se déplacer | Z Q S D (AZERTY) ou W A S D (QWERTY) |
| Regarder | Souris (clique sur le jeu pour la capturer), ou flèches |
| Courir | Maj |
| Lampe torche | F |
| Interagir / lire | E |
| Se soigner | H |
| Pause | Échap |

## Gameplay

- **Exploration** : cour, couloirs, salles de classe et bureau du directeur. Des portes s’ouvrent et se ferment, d’autres sont verrouillées.
- **Énigme** : trouver un fusible, remettre le courant au tableau électrique, récupérer la clé du portail, puis fuir.
- **Le Guetteur** : une seule créature, grande silhouette noire au large chapeau et aux yeux blancs. Il ne fonce pas sur toi. Quand tu lui tournes le dos, il se rapproche lentement de coin en coin et t’observe, penché derrière un angle de mur. Dès que tu le vois, il file se cacher derrière un mur ou dans le noir. Fixé de trop près, il disparaît dans un cri. Mais s’il arrive dans ton dos sans être vu, il attaque. Sans lampe, tu ne le vois que de très près. Il ne sait pas ouvrir les portes : referme-les derrière toi.
- **Ressources** : la pile de la lampe se vide, le souffle limite la course, la santé passe de « Bien » à « Danger ». Des piles et des boissons de soin sont cachées dans l’école.
- **4 documents** à trouver, qui racontent l’histoire et donnent des indices.
- **Son d’ambiance généré** : nappe grave, vent, pas, et une radio qui grésille quand une créature approche.

## Effet PS1

- Rendu en **240 lignes**, agrandi sans lissage (`image-rendering: pixelated`).
- **Textures pixel art en mapping affine** : les UV sont multipliées par `w` dans le vertex shader puis redivisées dans le fragment shader. Cela annule la correction de perspective et reproduit la déformation des textures de la PS1.
- Couleurs réduites à **15 bits**, brouillard, lignes de balayage et vignette façon vieille télé.

## Structure

```
index.html
css/style.css
js/engine.js     moteur WebGL (shaders, lampe torche, lumières, brouillard)
js/textures.js   textures pixel art générées
js/level.js      carte, géométrie, collisions, ligne de vue, recherche de chemin
js/game.js       joueur, objets, portes, courant, créatures, objectifs
js/render.js     dessin de la scène
js/audio.js      sons générés (Web Audio API)
js/main.js       boucle, contrôles, interface
```

## Lancer le jeu

Ouvre `index.html` dans un navigateur récent, ou publie le dépôt avec **GitHub Pages**. Un casque est conseillé.
