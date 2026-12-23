# platemark — notes for Claude

React + Vite web app, wrapped for Android with Capacitor (iOS later). Always write the name in lowercase.

- State: `src/lib/store.js` (localStorage, on-device only). Never add a server or analytics.
- AI: `src/lib/online.js`, Gemini with the user's own key. AI names foods; code does all arithmetic, goals and allergy checks. Nothing AI-made is saved without the Check screen.
- Never send medfolio data or anything derived from a lab value to an AI. A food hint ("favour iron-rich food") is the most that may go.
- `src/lib/week.js`: feast days. The trim is capped at 10%, never below the floor, never for under-18s, pregnancy or low weight, and never a reaction to overeating.
- `src/lib/adviser.js`: `brief()` is everything Gemini gets for meal ideas, and the app shows it to the person. Ideas are filtered by `src/lib/avoid.js`, which can only say "has it", never "free of it".
- `src/lib/recipes.js`: our ingredient numbers win over the AI's.
- `src/lib/links.js` reads Repwise and medfolio. Read-only. Fixtures in `src/test/fixtures` come from Repwise's own code; regenerate them if its format changes.
- `src/lib/brand.js` and `src/lib/art.js` are generated artwork.

## Ship
target: android-apk + github-pages
merge: direct-to-main
checks: npm test; npm run build
release: each push to main deploys Pages and replaces the android-latest release
