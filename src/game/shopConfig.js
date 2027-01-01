// Felles liste over kjæledyr (låses opp med nivå) og utstyr (kjøpes i Utstyrsbutikken).
// Eide ting lagres i entitlements via db.js, slik at dette passer rett inn i Supabase/MySQL
// og fremtidige LT-kjøp senere.

export const PETS = [
  {
    id: 'none',
    name: 'Ingen',
    icon: '—',
    requiredLevel: 1,
    description: 'Ingen følgesvenn valgt',
  },
  {
    id: 'cat',
    name: 'Katt',
    icon: '🐈',
    requiredLevel: 10,
    priceCoins: 200,
    bonusSummary: 'Lang selv-loot (rekkevidde 24), +10 % XP, 15 % ekstra funn og kistesniffing',
    description: 'En kvikk katt som løper langt ut for å hente vanlig loot til deg.',
  },
  {
    id: 'dog',
    name: 'Hund',
    icon: '🐕',
    requiredLevel: 20,
    priceCoins: 450,
    bonusSummary: 'Super selv-loot (rekkevidde 42 + kister!), +10 % XP, 25 % ekstra funn og lang kistesniffing',
    description: 'En lynrask hund som henter loot over nesten hele kartet – også skattekister og oppdragsting!',
  },
];

// Utstyr som kjøpes for mynter i Utstyrsbutikken (pris + nivåkrav gir god langtidsprogresjon!)
export const GEAR_ITEMS = [
  {
    id: 'scarf_red',
    name: 'Varmt skjerf',
    slot: 'neck',
    icon: '🧣',
    priceCoins: 75,
    requiredLevel: 2,
    speedMultiplier: 1.0,
    description: 'Et koselig rødt skjerf rundt halsen.',
  },
  {
    id: 'glasses_cool',
    name: 'Solbriller',
    slot: 'face',
    icon: '🕶️',
    priceCoins: 80,
    requiredLevel: 2,
    speedMultiplier: 1.0,
    description: 'Stilige mørke solbriller til karakteren din.',
  },
  {
    id: 'skates',
    name: 'Rulleskøyter',
    slot: 'feet',
    icon: '🛼',
    priceCoins: 300,
    requiredLevel: 4,
    speedMultiplier: 1.06,
    description: 'Fine rulleskøyter med +6 % ekstra fart.',
  },
  {
    id: 'skateboard',
    name: 'Skateboard',
    slot: 'feet',
    icon: '🛹',
    priceCoins: 450,
    requiredLevel: 5,
    speedMultiplier: 1.1,
    description: 'Et kult skateboard med +10 % ekstra fart.',
  },
  {
    id: 'horse',
    name: 'Hest',
    slot: 'feet',
    icon: '🐴',
    priceCoins: 1500,
    requiredLevel: 30,
    speedMultiplier: 1.32,
    isAnimal: true,
    description: 'En flott ridehest på Nivå 30 som erstatter rulleskøyter og skateboard (+32 % fart)!',
  },
];

export function getGearById(id) {
  return GEAR_ITEMS.find((item) => item.id === id) || null;
}

export function getPetById(id) {
  return PETS.find((pet) => pet.id === id) || PETS[0];
}

export function getUnlockedPets(playerLevel = 1) {
  return PETS.filter((pet) => pet.id !== 'none' && playerLevel >= pet.requiredLevel);
}

export const PET_HUNGER_DRAIN_PER_RUN = 12;
export const PET_HAPPY_THRESHOLD = 25;

// Kjæledyrmat som kan kjøpes for mynter i Utstyrsbutikken
export const PET_FOOD_ITEMS = [
  {
    id: 'pet_snack',
    name: 'Liten matbit',
    icon: '🍖',
    priceCoins: 8,
    restoreHunger: 35,
    description: 'Gir +35 % metthet til kjæledyret ditt.',
  },
  {
    id: 'pet_feast',
    name: 'God middag',
    icon: '🥣',
    priceCoins: 18,
    restoreHunger: 100,
    description: 'Fyller mettheten helt opp til 100 %!',
  },
];

// Bonusene kjæledyret gir når det er glad og mett (>= 25 % metthet)
export function getPetBonus(petId, hunger = 0) {
  if (!petId || petId === 'none' || hunger < PET_HAPPY_THRESHOLD) {
    return {
      active: false,
      xpMultiplier: 1.0,
      bonusFindChance: 0,
      pickupBoost: 0,
      sniffRange: 0,
      autoLoot: null,
    };
  }
  if (petId === 'dog') {
    return {
      active: true,
      xpMultiplier: 1.1,
      bonusFindChance: 0.25,
      pickupBoost: 0.9,
      sniffRange: 34,
      // Hunden løper over nesten hele kartet og henter også kister & oppdragsting!
      autoLoot: {
        range: 42,
        speed: 16.5,
        cooldown: 0.65,
        canLootSpecial: true,
      },
    };
  }
  if (petId === 'cat') {
    return {
      active: true,
      xpMultiplier: 1.1,
      bonusFindChance: 0.15,
      pickupBoost: 0.5,
      sniffRange: 20,
      // Katten løper langt ut og henter vanlig loot på stiene rundt deg!
      autoLoot: {
        range: 24,
        speed: 11.8,
        cooldown: 1.6,
        canLootSpecial: false,
      },
    };
  }
  return {
    active: false,
    xpMultiplier: 1.0,
    bonusFindChance: 0,
    pickupBoost: 0,
    sniffRange: 0,
    autoLoot: null,
  };
}

export function getEquippedSpeedMultiplier(equippedFeetId) {
  const item = getGearById(equippedFeetId);
  return item ? item.speedMultiplier : 1.0;
}
