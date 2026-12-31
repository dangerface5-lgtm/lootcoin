// Felles liste over alle valg for spillerkarakteren.
// Når vi vil legge til flere klær, farger eller hatter senere (f.eks. i LT-butikken),
// legger vi dem bare inn her!

export const SKIN_TONES = [
  { id: 'very_light', name: 'Veldig lys', hex: '#fae3d0' },
  { id: 'light', name: 'Lys', hex: '#f2cba8' },
  { id: 'medium_light', name: 'Gyllen', hex: '#dfb085' },
  { id: 'medium', name: 'Lys brun', hex: '#c0875b' },
  { id: 'brown', name: 'Brun', hex: '#8f5b38' },
  { id: 'dark_brown', name: 'Mørk brun', hex: '#593622' },
];

export const GENDERS = [
  { id: 'male', name: 'Mann' },
  { id: 'female', name: 'Kvinne' },
];

export const OUTFITS_BY_GENDER = {
  male: [
    { id: 'tshirt', name: 'T-skjorte og bukse' },
    { id: 'jacket', name: 'Jakke og bukse' },
    { id: 'sweater', name: 'Genser og bukse' },
  ],
  female: [
    { id: 'dress', name: 'Kjole' },
    { id: 'skirt', name: 'Bluse og skjørt' },
    { id: 'jacket', name: 'Jakke og bukse' },
  ],
};

export const CLOTHING_COLORS = [
  { id: 'blue', name: 'Blå', hex: '#3b7fd1' },
  { id: 'red', name: 'Rød', hex: '#c84b43' },
  { id: 'green', name: 'Grønn', hex: '#3f8f54' },
  { id: 'yellow', name: 'Gul', hex: '#e5b232' },
  { id: 'purple', name: 'Lilla', hex: '#7b5ac2' },
  { id: 'pink', name: 'Rosa', hex: '#d96ba0' },
  { id: 'cream', name: 'Hvit', hex: '#f0ece1' },
  { id: 'charcoal', name: 'Svart', hex: '#363b42' },
];

export const HATS = [
  { id: 'none', name: 'Ingen' },
  { id: 'cap', name: 'Caps' },
  { id: 'explorer', name: 'Utforskerhatt' },
  { id: 'beanie', name: 'Lue' },
  { id: 'sunhat', name: 'Solhatt' },
];

export const HAT_COLORS = [
  { id: 'red', name: 'Rød', hex: '#c8553d' },
  { id: 'blue', name: 'Blå', hex: '#2e65ad' },
  { id: 'green', name: 'Grønn', hex: '#3a7d4a' },
  { id: 'yellow', name: 'Gul', hex: '#e3b02d' },
  { id: 'brown', name: 'Brun', hex: '#7c5333' },
  { id: 'black', name: 'Svart', hex: '#2c3036' },
];

export const DEFAULT_APPEARANCE = {
  skinTone: 'light',
  gender: 'male',
  outfit: 'tshirt',
  clothingColor: 'blue',
  hat: 'explorer',
  hatColor: 'red',
};

// Henter fargekode trygt (med standardverdi hvis noe mangler)
export function getSkinHex(id) {
  return (SKIN_TONES.find((item) => item.id === id) || SKIN_TONES[1]).hex;
}

export function getClothingHex(id) {
  return (CLOTHING_COLORS.find((item) => item.id === id) || CLOTHING_COLORS[0]).hex;
}

export function getHatHex(id) {
  return (HAT_COLORS.find((item) => item.id === id) || HAT_COLORS[0]).hex;
}

// Sørger for at gamle lagrede spillere alltid får et gyldig utseende
export function normalizeAppearance(raw = {}) {
  const gender = raw.gender === 'female' ? 'female' : 'male';
  const validOutfits = OUTFITS_BY_GENDER[gender];
  const outfit = validOutfits.some((o) => o.id === raw.outfit)
    ? raw.outfit
    : validOutfits[0].id;

  return {
    skinTone: SKIN_TONES.some((s) => s.id === raw.skinTone)
      ? raw.skinTone
      : DEFAULT_APPEARANCE.skinTone,
    gender,
    outfit,
    clothingColor: CLOTHING_COLORS.some((c) => c.id === raw.clothingColor)
      ? raw.clothingColor
      : DEFAULT_APPEARANCE.clothingColor,
    hat: HATS.some((h) => h.id === raw.hat) ? raw.hat : DEFAULT_APPEARANCE.hat,
    hatColor: HAT_COLORS.some((c) => c.id === raw.hatColor)
      ? raw.hatColor
      : DEFAULT_APPEARANCE.hatColor,
  };
}
