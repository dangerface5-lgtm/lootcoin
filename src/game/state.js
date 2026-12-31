// Lokal spilltilstand og enkle spillregler.
// Dette er «husken» til spillet mens du spiller.

// Lager startverdier for en ny gjestespiller
export function createInitialState() {
  return {
    player: {
      id: 'guest',
      username: 'gjest',
      displayName: 'Gjest',
      coins: 0,
      level: 1,
      xp: 0,
    },
    inventory: {
      wood: 0,
      stone: 0,
      copper: 0,
    },
    buildings: [
      {
        id: 'cabin-1',
        type: 'cabin',
        name: 'Liten hytte',
        level: 1,
      },
    ],
    entitlements: [],
  };
}

// Regner ut hva det koster å oppgradere boligen fra nåværende nivå
// Fra nivå 2 (hytte -> hus) trengs det også kobber fra Gruvedalen
export function getUpgradeCost(currentLevel) {
  return {
    wood: currentLevel * 5,
    stone: currentLevel * 3,
    copper: currentLevel >= 2 ? (currentLevel - 1) * 2 : 0,
  };
}

// Lager lesbar tekst av oppgraderingskostnaden
export function formatUpgradeCost(cost) {
  const parts = [`${cost.wood} tre`, `${cost.stone} stein`];
  if (cost.copper > 0) {
    parts.push(`${cost.copper} kobber`);
  }
  return parts.join(', ');
}

// Velger riktig navn på boligen slik det faktisk ser ut i 3D
export function getBuildingName(level) {
  if (level >= 5) return 'Slott';
  if (level === 4) return 'Herregård';
  if (level === 3) return 'Hus';
  if (level === 2) return 'Hytte';
  return 'Telt';
}

// Velger en tydelig knappetekst for neste oppgradering
export function getUpgradeButtonLabel(currentLevel) {
  const nextLevel = currentLevel + 1;
  const currentName = getBuildingName(currentLevel).toLowerCase();
  const nextName = getBuildingName(nextLevel).toLowerCase();

  if (currentName === nextName) {
    return `Oppgrader ${currentName}`;
  }
  return `Oppgrader til ${nextName}`;
}

// Velger et enkelt symbol som viser hvor langt boligen har kommet
export function getBuildingVisual(level) {
  if (level >= 5) return '🏰';
  if (level === 4) return '🏡';
  if (level === 3) return '🏠';
  if (level === 2) return '🛖';
  return '⛺';
}
