// Portions measured in this person's own katori, plate and glass, so "half a katori" means their katori.
export const WARE = { katoriMl: 150, plateCm: 27, glassMl: 250 };
export const KATORI = [[100, 'Small, 100 ml'], [150, 'Usual, 150 ml'], [200, 'Big, 200 ml'], [250, 'Bowl, 250 ml']];
export const PLATE = [[22, 'Quarter plate, 22 cm'], [27, 'Dinner plate, 27 cm'], [32, 'Thali, 32 cm']];
export const GLASS = [[150, 'Small, 150 ml'], [250, 'Tumbler, 250 ml'], [350, 'Big, 350 ml']];
export const wareOf = (p) => ({ ...WARE, ...(p?.ware || {}) });

const BOWL = /katori|bowl|cup/i, DRINK = /glass|tumbler/i;
/**
 * Amount choices for an item served in a katori or a glass, in this person's own sizes. A ml is taken as a
 * gram, which is close for dal, curd, rice and drinks. Nothing for items that come in pieces or plates.
 */
export function ownPortions(item, ware) {
  if (!item?.grams || !item.unit) return null;
  const drink = DRINK.test(item.unit), size = drink ? ware.glassMl : BOWL.test(item.unit) ? ware.katoriMl : null;
  if (!size) return null;
  const word = drink ? 'glass' : 'katori';
  return [[0.5, `½ ${word}`], [1, `1 ${word}`], [1.5, `1½ ${word}`], [2, `2 ${word}s`]].map(([n, label]) => ({ label, qty: Math.round(((n * size) / item.grams) * 100) / 100 }));
}
/** What the photo reader is told, so a spoon or plate in the frame can be measured against a known size. */
export const wareHint = (ware) => ({ katori_ml: ware.katoriMl, plate_cm: ware.plateCm, glass_ml: ware.glassMl });
