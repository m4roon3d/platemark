import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { loadFoods } from './lib/fooddb';
import { startPhone } from './lib/phone';
createRoot(document.getElementById('root')).render(<App />);
startPhone();
// Fetched once in the background, then it's on the device and works offline.
(window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => loadFoods().catch(() => {}));
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('./sw.js').catch(() => {});
