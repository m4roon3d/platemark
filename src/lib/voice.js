// Saying a meal out loud. In the Android app this uses the phone's own speech service through a plugin;
// in a browser it uses the browser's. platemark gets text back, never the recording.
const native = () => typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();

const plugin = () => import('@capacitor-community/speech-recognition');
const WebSR = () => (typeof window === 'undefined' ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
export async function canListen() {
  if (native()) { try { const { SpeechRecognition: S } = await plugin(); return (await S.available()).available; } catch { return false; } }
  return !!WebSR();
}
/** Listens once and answers with what was said, or '' when nothing was heard. Throws a plain message on refusal. */
export async function listen(lang = 'en-IN') {
  if (native()) {
    const { SpeechRecognition: S } = await plugin();
    if ((await S.requestPermissions()).speechRecognition !== 'granted') throw new Error('platemark needs the microphone to hear you. Allow it in your phone’s settings.');
    const r = await S.start({ language: lang, maxResults: 1, partialResults: false, popup: true, prompt: 'Say what you ate' });
    return (r?.matches?.[0] || '').trim();
  }
  const SR = WebSR();
  if (!SR) throw new Error('This browser can’t listen. Use the microphone on your keyboard instead.');
  return new Promise((resolve, reject) => {
    const r = new SR(); r.lang = lang; r.interimResults = false; r.maxAlternatives = 1;
    let said = '';
    r.onresult = (e) => { said = e.results?.[0]?.[0]?.transcript || ''; };
    r.onerror = (e) => (e.error === 'no-speech' || e.error === 'aborted' ? resolve('') : reject(new Error(e.error === 'not-allowed' ? 'The microphone is blocked. Allow it for this site in your browser.' : 'Listening didn’t work. Try again, or type it.')));
    r.onend = () => resolve(said.trim());
    r.start();
  });
}
