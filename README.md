# Zeured : studio vidéo HyperFrames + voix off ElevenLabs

- **HyperFrames** transforme du HTML en vidéo. Les skills sont dans `.claude/skills/` et `.agents/skills/`.
- **ElevenLabs** génère les voix off IA. Le projet utilise le SDK officiel `@elevenlabs/elevenlabs-js` et la CLI officielle `@elevenlabs/cli`.

## Installation (une seule fois)

```bash
npm install
```

Ensuite, copiez `.env.example` en `.env` et collez votre clé ElevenLabs (https://elevenlabs.io/app/settings/api-keys) :

```
ELEVENLABS_API_KEY=sk_...
```

Pour vérifier :

```bash
npm run voix -- quota
```

> Dans une session cloud Claude Code, il n'y a pas besoin de `.env` : la clé est enregistrée dans l'environnement « zeured » et injectée par le réseau.

## Générer une voix off

```bash
npm run voix -- generer "Bonjour et bienvenue dans cette vidéo."
```

```bash
npm run voix -- generer mon-texte.txt --voix jeanne --style documentaire
```

```bash
npm run voix -- generer "[excited] Incroyable ! [whispers] Et c'est gratuit." --modele eleven_v3 --voix audrey
```

Chaque génération écrit, dans `voix-off/sorties/` (ou `<projet>/assets/voice/` avec `--projet`) :

| Fichier | Contenu |
|---|---|
| `nom.mp3` | la voix off |
| `nom.words.json` | le minutage de chaque mot `[{id,text,start,end}]`, au format HyperFrames |
| `nom.srt` | des sous-titres prêts à l'emploi |
| `nom.json` | le texte, la voix, le modèle, les réglages, la durée |
| `nom.wav` | avec `--wav` : 44,1 kHz mono |

Si vous relancez avec le même texte et les mêmes réglages, le fichier existant est réutilisé : **aucun crédit n'est dépensé**. Pour forcer une nouvelle génération, ajoutez `--forcer`.

## Voix, rythme, intonation

```bash
npm run voix -- voix
```

```bash
npm run voix -- voix --bibliotheque --recherche narrateur
```

```bash
npm run voix -- modeles
```

La première commande liste le catalogue de voix et les styles. La deuxième cherche des milliers d'autres voix françaises dans la bibliothèque ElevenLabs. La troisième liste les modèles.

- **Voix françaises du catalogue :** nicolas, guillaume, julien, adrien, paul, hugo, leo, maxime, jeanne, victoria, audrey, manon, adina, emilie, lucie, et pour le Québec alexandre et jeanne-qc. On peut aussi passer n'importe quel `voice_id` de la bibliothèque avec `--voix <id>`.
- **Styles :** `narration`, `documentaire`, `pedagogique`, `publicite`, `reseaux`, `emotion`, `calme`.
- **Réglages fins :** chacun remplace la valeur donnée par le style.
  - `--vitesse` (0,7 à 1,2) : le rythme.
  - `--stabilite` (0 à 1) : bas = intonation variée, haut = voix régulière.
  - `--expressivite` (0 à 1) : renforce le style de la voix.
  - `--similarite` (0 à 1) : fidélité au timbre d'origine.
- **Pauses :** `<break time="0.8s" />` dans le texte, avec `eleven_multilingual_v2` et `eleven_flash_v2_5`.
- **Émotions :** `[whispers]`, `[excited]`, `[sighs]`, `[laughs]`… dans le texte, avec `eleven_v3` et `eleven_v4`.

Pour ajouter une voix ou un style à demeure, modifiez `voix-off/config.json`.

## Synchroniser avec une vidéo HyperFrames

1. Écrivez le script des répliques. Exemple : `voix-off/exemples/script-demo.json`, où `"projet"` indique le dossier de la vidéo.
2. Générez toutes les répliques :

   ```bash
   npm run voix -- lot voix-off/exemples/script-demo.json
   ```

   Cela produit, dans `<projet>/assets/voice/` :
   - un fichier mp3 et un fichier de minutage par réplique ;
   - `voix-off.json`, le manifeste : début, durée et fin de chaque réplique dans la vidéo, avec les balises `<audio>` prêtes à coller dans `index.html` ;
   - `voix-off.words.json`, le minutage **absolu** de tous les mots, pour une piste de sous-titres unique ;
   - `voix-off.srt`.
3. Dans la composition, chaque animation peut démarrer au `debut` d'une réplique ou au `start` d'un mot. Voir `videos/demo-voix-off/index.html` : titres calés sur les répliques, sous-titres mot à mot.
4. Vérifiez puis lancez le rendu :

   ```bash
   cd videos/demo-voix-off && npm run check && npm run render
   ```

Le minutage vient directement d'ElevenLabs (endpoint *with timestamps*), sans passer par Whisper. Les balises d'émotion et de pause sont retirées des mots.

## Sécurité des clés

- `.env` est exclu par `.gitignore`. Seul `.env.example`, sans clé, est versionné.
- Le hook `.githooks/pre-commit` bloque tout commit qui contient une clé (`sk_...`) ou un fichier `.env`. `npm install` l'active automatiquement.
- Si une clé a fuité, révoquez-la tout de suite sur elevenlabs.io et créez-en une nouvelle.

## Tests

```bash
npm run voix:test
```

```bash
npm run voix -- generer "Test" --essai
```

La première commande lance les tests hors ligne : découpage, minutage, ponctuation française, SRT. La seconde affiche les réglages sans appeler l'API, donc gratuitement.

## Sous Windows

Les commandes `npm run …` sont identiques. Si `npx` ne répond pas dans PowerShell, utilisez `npx.cmd`. ffmpeg est nécessaire pour les textes longs et la sortie `.wav` : `winget install ffmpeg`.
