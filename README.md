# platemark

Eat everything. Know what's in it. A food diary for people who love every cuisine.

- **Scan** a plate, a restaurant menu, a nutrition label or a barcode, or describe a meal in words or out loud.
- **Log again:** repeat yesterday's breakfast in one tap, or save a few foods as a meal.
- **Your own sizes:** set your katori, plate and glass once. Photos are measured against them, and Check offers "½ katori".
- **Check** portions and oil before anything is saved. When platemark knows the dish, its own numbers replace the AI's.
- **Passport:** a badge for every cuisine you try.
- **Plan:** plan meals for the week, share a feast out over the other days, and get a shopping list.
- **Plan my week for me:** say what you feel like and Gemini drafts the week. Code checks every dish, and nothing is saved until you agree.
- **Recipes:** photograph, paste or build a family recipe, and get the numbers per portion.
- **What should I eat?** Three ideas that fit your day and tastes. The app shows exactly what is sent to Gemini.
- **Share:** send a recipe or a week's plan as a link. Everything is inside the link, so there's no server and no account.
- **Reminders:** gentle nudges for meals and water in the Android app, or as calendar events from the web app. Off until you turn them on.
- **Connections:** reads weight and workouts from Repwise, vitamin, iron, sugar and cholesterol results from medfolio, and steps and workouts from Health Connect in the Android app. It never writes to any of them. A recorded workout adds half its calories to that day's goal, up to 400 kcal.
- **Streak:** days logged in a row, where one missed day never breaks the run.
- **Look and feel:** four themes (Classic, Thali, Passport and Ledger, with a dark Ledger) and free food photos of 12 cuisines, stored in the app. Switch photos off to see the drawings.

Web app: https://m4roon3d.github.io/platemark/ · Android: Releases → "Android (latest)"

## Privacy
Everything is stored on your device. There is no server, account or analytics. Services are contacted only when you use them: Google Gemini (photos and descriptions, with your own key), Open Food Facts (barcodes and packaged foods) and your phone's or browser's speech service (when you say a meal). Health Connect steps stay on the phone. medfolio results are never sent anywhere. If you switch on food hints, Gemini gets a phrase such as "favour iron-rich food", with no results in it. Backups leave out the key and the connected apps' data, Health Connect included.

## Numbers
About 10,000 foods are built in and work offline:

- **USDA FoodData Central** (Standard Reference 28 and FNDDS 2019-2020), public domain.
- **Indian Nutrient Databank**: Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. Curr Dev Nutr 2024;8(7):103790, CC BY. Changed here: frying oil and cooking losses are corrected, and implausible entries are left out.
- **Our own standard recipes** for about 150 dishes, added up from USDA values (`scripts/world-dishes.txt`).

Food photos in `public/food` are free under the Unsplash License; the photographers are credited in the app's Sources screen and in `src/lib/photos.js`.

Rebuild with `scripts/build-foods.py`. Dishes are estimates, because oil and portions vary. Daily amounts are rounded from ICMR-NIN guidance for adults. Not medical advice.

## Develop
`npm install`, `npm run dev`, `npm test`, `npm run build`. Android: `npm run android`, then build in Android Studio or let GitHub Actions do it.
