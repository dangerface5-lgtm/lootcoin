// Pynt og møbler til spillerens egen tomt ("Din eiendom").
// Priser og nivåkrav er balansert for å gi god langtidsprogresjon –
// de flotteste tingene krever både spilletid og mynter (pluss plassholdere for LT-eksklusiver).

export const DECOR_ITEMS = [
  {
    id: 'flowers',
    icon: '🌸',
    nameNo: 'Blomsterbed',
    nameEn: 'Flower Bed',
    priceCoins: 0,
    requiredLevel: 1,
    free: true,
    available: true,
  },
  {
    id: 'bench',
    icon: '🪑',
    nameNo: 'Hagebenk',
    nameEn: 'Garden Bench',
    priceCoins: 60,
    requiredLevel: 2,
    free: false,
    available: true,
  },
  {
    id: 'lantern',
    icon: '🏮',
    nameNo: 'Hagelykt',
    nameEn: 'Garden Lantern',
    priceCoins: 95,
    requiredLevel: 3,
    free: false,
    available: true,
  },
  {
    id: 'apple_tree',
    icon: '🌳',
    nameNo: 'Lite epletre',
    nameEn: 'Small Apple Tree',
    priceCoins: 160,
    requiredLevel: 4,
    free: false,
    available: true,
  },
  {
    id: 'lt_viking_torch',
    icon: '🔥',
    nameNo: 'Viking-fakkel',
    nameEn: 'Viking Torch',
    priceCoins: 260,
    requiredLevel: 6,
    free: false,
    available: true,
  },
  {
    id: 'lt_fountain',
    icon: '⛲',
    nameNo: 'Mini-fontene',
    nameEn: 'Mini Fountain',
    priceCoins: 520,
    requiredLevel: 7,
    free: false,
    available: true,
  },
  {
    id: 'lt_gazebo',
    icon: '🏛️',
    nameNo: 'Lysthus',
    nameEn: 'Garden Gazebo',
    priceCoins: 780,
    requiredLevel: 9,
    free: false,
    available: true,
  },
];

// Fremtidige prestisje-eksklusiver (kun for LT senere – kosmetisk, aldri pay-to-win)
export const LT_PRESTIGE_PREVIEW = [
  { id: 'lt_golden_castle', icon: '👑', nameNo: 'Gyllent slott-tema', nameEn: 'Golden Castle Theme' },
  { id: 'lt_crystal_gazebo', icon: '💎', nameNo: 'Krystall-lysthus', nameEn: 'Crystal Gazebo' },
  { id: 'lt_royal_crown', icon: '✨', nameNo: 'Kongekrone', nameEn: 'Royal Crown' },
];

export const DEFAULT_DECOR = ['flowers'];

// Standardplasseringer på tomten (alle kan flyttes fritt rundt i 3D!)
export const DEFAULT_DECOR_POSITIONS = {
  flowers: { x: -4.2, z: -2.0 },
  bench: { x: -6.0, z: -5.8 },
  lantern: { x: 2.6, z: -1.4 },
  apple_tree: { x: 6.0, z: -8.2 },
  lt_viking_torch: { x: 2.4, z: -0.9 },
  lt_fountain: { x: -5.6, z: -8.2 },
  lt_gazebo: { x: 6.0, z: -4.4 },
};
