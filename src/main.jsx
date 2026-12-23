import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { startPhone } from './lib/phone';
createRoot(document.getElementById('root')).render(<App />);
startPhone();
if ('serviceWorker' in navigator && import.meta.env.PROD && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('./sw.js').catch(() => {});
