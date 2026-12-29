// Food photos that ship inside the app, so they show offline. All free under the Unsplash License.
// A food's own thumbnail only uses a photo whose words match its name: no photo is better than a wrong one,
// so idli never shows up as a thali. A meal's banner or ticket may fall back to its cuisine's photo, as a mood picture.
const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';

export const STOCK = [
  { id: 'dosa', alt: 'Masala dosa with chutneys and sambar', words: /\b(dosa|dosai|uttapam|appam)\b/, by: 'Paul', photo: '5oF7d_hPJG4' },
  { id: 'dal', alt: 'Dal tadka in a copper kadai', words: /\b(dal|daal|dhal|sambar|rasam)\b/, by: 'Anil Sharma', photo: 'O_MFjbig3hA' },
  { id: 'chai', alt: 'Two glasses of masala chai with rusk', words: /\b(chai|masala tea|rusk)\b/, by: 'Ananthan Chithiraikani', photo: 'DPBWHb2X81w' },
  { id: 'thali', alt: 'A South Indian thali with rice and curries', words: /\b(thali|biryani|pulao)\b/, cuisine: 'Indian', by: 'Zoshua Colah', photo: 'gep3f7NQzZY' },
  { id: 'bibimbap', alt: 'Bibimbap with a fried egg and vegetables', words: /\b(bibimbap|kimchi|bulgogi)\b/, cuisine: 'Korean', by: 'Nikolay Smeh', photo: 'gPpbFaEkl00' },
  { id: 'sushi', alt: 'Nigiri sushi on a black plate', words: /\b(sushi|sashimi|nigiri|maki)\b/, cuisine: 'Japanese', by: 'Mahmoud Fawzy', photo: 'Dbx6-XZY6Dg' },
  { id: 'dimsum', alt: 'Steaming dumplings in a bamboo basket', words: /\b(dim sum|dumplings?|momos?|siu mai|bao)\b/, cuisine: 'Chinese', by: 'Pooja Chaudhary', photo: 'q66grqqHpDQ' },
  { id: 'pho', alt: 'A bowl of pho with chopsticks', words: /\b(pho|bun bo)\b/, cuisine: 'Vietnamese', by: 'Kirill Tonkikh', photo: 'NFQi_2HUNRI' },
  { id: 'thaicurry', alt: 'Thai red curry with chillies and basil', words: /\b(thai (red|green|yellow) curry|green curry|red curry|massaman|tom yum)\b/, cuisine: 'Thai', by: 'emy', photo: 'XoByiBymX20' },
  { id: 'pizza', alt: 'Margherita pizza on a marble table', words: /\b(pizza|margherita)\b/, cuisine: 'Italian', by: 'Aurélien Lemasson-Théobald', photo: 'x00CzBt4Dfk' },
  { id: 'paella', alt: 'Seafood paella with lemon', words: /\b(paella)\b/, cuisine: 'Spanish', by: 'VK bro', photo: '_79ZJS8pV70' },
  { id: 'greek', alt: 'Greek salad with feta', words: /\b(greek salad|horiatiki|souvlaki|gyros?)\b/, cuisine: 'Greek', by: 'Loes Klinker', photo: 'JXcgx_U7eh4' },
  { id: 'hummus', alt: 'Hummus with chickpeas and paprika', words: /\b(hummus|houmous|falafel|tabbouleh|mezze)\b/, cuisine: 'Lebanese', by: 'Ludovic Avice', photo: 'yr-sW_x9aHk' },
  { id: 'injera', alt: 'Injera with lentil stew and greens', words: /\b(injera|wat|wot|tibs)\b/, cuisine: 'Ethiopian', by: 'Brooke Balentine', photo: 'XVpq1Bv22LE' },
  { id: 'tacos', alt: 'Beef tacos with onion and coriander', words: /\b(tacos?|burritos?|quesadillas?|enchiladas?)\b/, cuisine: 'Mexican', by: 'Jeswin Thomas', photo: 'z_PfaGzeN9E' },
];

const url = (p) => `${BASE}food/${p.id}.jpg`;
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** The photo for a logged or planned food, or null. With loose, a food with no match gets its cuisine's photo. */
export function stockFor(e, { loose = false } = {}) {
  if (!e) return null;
  const name = plain(e.name), p = STOCK.find((x) => x.words.test(name)) || (loose ? STOCK.find((x) => x.cuisine && x.cuisine === e.cuisine) : null);
  return p ? { src: url(p), alt: p.alt, id: p.id } : null;
}
/** The photo for a cuisine, for the passport. */
export function cuisinePhoto(cuisine) {
  const p = STOCK.find((x) => x.cuisine === cuisine);
  return p ? { src: url(p), alt: p.alt, id: p.id } : null;
}
export const photoPage = (p) => `https://unsplash.com/photos/${p.photo}`;
