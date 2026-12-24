# Local development

Use the sibling `../3d` checkout when developing the game alongside the engine. Keep `@nbonamy/3d` pinned to GitHub in `package.json` and `package-lock.json`.

From the game root, install dependencies on first setup, then link the engine and start Vite.

```sh
npm --prefix ../3d ci
npm ci
npm run engine:local
npm run dev
```

- Check the active engine with `node -p "require.resolve('@nbonamy/3d')"`. In local mode the path ends in `/3d/engine/index.js` outside the game repository.
- Running `npm ci` in the game restores the GitHub pin. Run `npm run engine:local` again to resume local development. Restart Vite after switching.
- The override only changes `node_modules`. Keep `file:../3d` out of the saved dependency and lockfile.

The game selector lives at `/`. Vite proxies `/api` to the local games server. RIFT loads the shared records and analytics clients from `/api/client.js` and `/api/analytics.js`.

# Release checks

Build from the game root with the pinned engine.

```sh
npm ci
npm test
node tests/finish.mjs
npm run build -- --base=./
npm run preview
```

In a second terminal, check desktop and touch play through the finish. The test uses the local preview by default. Keep analytics stubbed and score submissions disabled during release checks.

```sh
ARCADE_TEST=0 node tests/play.mjs
```

# Deploy RIFT

Publish only with explicit authorization. Keep deployment credentials and host configuration outside the repository.

1. Preview the changes and stop if they affect anything outside RIFT. Leave the selector, other games and shared services untouched.
2. Back up the current game locally. Upload the tested assets from `dist/` first and `index.html` last. Retain previous hashed assets for cached pages and open tabs.
3. Verify that every served file matches the tested build and repeat the browser checks. Stop on any failure.

```sh
curl -fsS https://games.bonamy.fr/rift/ | cmp - dist/index.html
ARCADE_TEST=0 GAME_URL=https://games.bonamy.fr/rift/ node tests/play.mjs
```

If local engine development was active, restore it with `npm run engine:local` and restart Vite.
