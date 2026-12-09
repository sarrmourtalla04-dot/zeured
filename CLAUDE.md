# Zeured

Studio vidéo : HyperFrames (skills dans .claude/skills) + voix off ElevenLabs. Répondre en français.

- Voix off : `npm run voix -- …` (scripts/voix-off.mjs, config voix-off/config.json). Voir README.md.
  Pour une vidéo HyperFrames, utiliser ce workflow ElevenLabs (et non Kokoro/HeyGen) sauf demande contraire :
  `npm run voix -- lot <script.json>` écrit `<projet>/assets/voice/` + `voix-off.json` (positions data-start) + `voix-off.words.json` (minutage des mots, format captions HyperFrames, pas besoin de transcribe).
- Vérifier le quota avant un gros lot : `npm run voix -- quota`. Tester gratuitement avec `--essai`.
- Clé : `.env` (local) ou injectée par le proxy en session cloud. Ne jamais écrire de clé dans un fichier versionné.
- Projets vidéo dans `videos/<nom>/` (créés avec la CLI HyperFrames : `node .claude/skills/hyperframes/scripts/plugin-cli.mjs init videos/<nom> --skip-skills --skill=hyperframes`).
- Tests : `npm run voix:test`.
