# platemark

Eat everything. Know what's in it. A food diary for people who love every cuisine.

- **Scan** a plate, a restaurant menu, a nutrition label or a barcode, or describe a meal in words.
- **Check** portions and oil before anything is saved. When platemark knows the dish, its own numbers replace the AI's.
- **Passport:** a badge for every cuisine you try.
- **Connections:** reads weight and workouts from Repwise, and vitamin, iron, sugar and cholesterol results from medfolio. It never writes to either.

Web app: https://m4roon3d.github.io/platemark/ · Android: Releases → "Android (latest)"

## Privacy
Everything is stored on your device. There is no server, account or analytics. Two services are contacted, only when you use them: Google Gemini (photos and descriptions, with your own key) and Open Food Facts (barcodes and packaged foods). medfolio results are never sent anywhere. Backups leave out the key and the connected apps' data.

## Numbers
Built-in dishes are typical portions and are estimates. Daily amounts are rounded from ICMR-NIN guidance for adults. Not medical advice.

## Develop
`npm install`, `npm run dev`, `npm test`, `npm run build`. Android: `npm run android`, then build in Android Studio or let GitHub Actions do it.
