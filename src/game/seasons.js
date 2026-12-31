// Norske årstider og typiske norske høytider (beregnes automatisk ut fra dato!).
// På vinterstid kommer det snø og vinterstemning på fastlandet,
// mens Gulløya ALLTID beholder sol, varm sandstrand, turkis lagune og grønne palmer!

// Beregner 1. påskedag (gregoriansk kalender, Meeus/Jones/Butcher)
function getEasterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=mar, 4=apr
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function daysBetween(d1, d2) {
  const a = Date.UTC(d1.getFullYear(), d1.getMonth(), d1.getDate());
  const b = Date.UTC(d2.getFullYear(), d2.getMonth(), d2.getDate());
  return Math.round((a - b) / 86400000);
}

export const SEASON_THEMES = {
  winter: {
    id: 'winter',
    label: '❄️ Vinter',
    snow: true,
    sky: 0xcbe3f5,
    fog: 0xdcebf7,
    homeTop: 0xeef5fc,
    villageTop: 0xe4eef7,
    forestTop: 0xd5e8ed,
    sandEdge: 0xdce6f0,
    plazaColor: 0xdce1e8,
  },
  spring: {
    id: 'spring',
    label: '🌷 Vår',
    snow: false,
    sky: 0xbfe6fb,
    fog: 0xdcf4fc,
    homeTop: 0x82ca64,
    villageTop: 0x99cc74,
    forestTop: 0x5ca36a,
    sandEdge: 0xe6d29f,
    plazaColor: 0xe6dfd0,
  },
  summer: {
    id: 'summer',
    label: '☀️ Sommer',
    snow: false,
    sky: 0xbfe6fb,
    fog: 0xd8f0fc,
    homeTop: 0x78be5d,
    villageTop: 0x91c46d,
    forestTop: 0x529963,
    sandEdge: 0xe6d29f,
    plazaColor: 0xe3dccb,
  },
  autumn: {
    id: 'autumn',
    label: '🍂 Høst',
    snow: false,
    sky: 0xd4e2f0,
    fog: 0xf2e4ce,
    homeTop: 0x9eb85d,
    villageTop: 0xb2b862,
    forestTop: 0x7a9652,
    sandEdge: 0xd9b882,
    plazaColor: 0xded4c3,
  },
};

export const HOLIDAY_OVERRIDES = [
  { id: 'auto', label: 'Automatisk (etter dato)' },
  { id: 'newyear', label: '🎆 Nyttårsaften / Godt nyttår' },
  { id: 'christmas', label: '🎄 God jul (vinter)' },
  { id: 'easter', label: '🐣 God påske (vår)' },
  { id: 'may17', label: '🇳🇴 Gratulerer med dagen (17. mai)' },
  { id: 'sankthans', label: '🔥 God sankthans (sommer)' },
  { id: 'halloween', label: '🎃 God halloween (høst)' },
  { id: 'winter', label: '❄️ Vanlig vinter' },
  { id: 'summer', label: '☀️ Vanlig sommer' },
];

export function getSeasonForMonth(monthIndex) {
  // 0=jan .. 11=des
  if (monthIndex === 11 || monthIndex === 0 || monthIndex === 1) return 'winter';
  if (monthIndex >= 2 && monthIndex <= 4) return 'spring';
  if (monthIndex >= 5 && monthIndex <= 7) return 'summer';
  return 'autumn';
}

export function getHolidayInfo(date = new Date(), override = 'auto') {
  if (override && override !== 'auto') {
    if (override === 'newyear') {
      return {
        season: SEASON_THEMES.winter,
        holidayId: 'newyear',
        icon: '🎆',
        greeting: 'Godt nyttår!',
        sub: 'Vinter på fastlandet · Alltid sol & palmer på Gulløya',
        colors: ['#ffd43b', '#38bdf8', '#f472b6', '#ffffff'],
        celebrate: true,
        bannerTheme: 'is-newyear',
      };
    }
    if (override === 'christmas') {
      return {
        season: SEASON_THEMES.winter,
        holidayId: 'christmas',
        icon: '🎄',
        greeting: 'God jul!',
        sub: 'Nyt snøen i byen — eller ta ferjen til solfylte Gulløya!',
        colors: ['#ef4444', '#22c55e', '#ffd43b', '#ffffff'],
        celebrate: true,
        bannerTheme: 'is-christmas',
      };
    }
    if (override === 'easter') {
      return {
        season: SEASON_THEMES.spring,
        holidayId: 'easter',
        icon: '🐣',
        greeting: 'God påske!',
        sub: 'Vårsol i byen og masse skatter å finne!',
        colors: ['#facc15', '#fef08a', '#fb923c', '#ffffff'],
        celebrate: true,
        bannerTheme: 'is-easter',
      };
    }
    if (override === 'may17') {
      return {
        season: SEASON_THEMES.spring,
        holidayId: 'may17',
        icon: '🇳🇴',
        greeting: 'Gratulerer med dagen!',
        sub: 'Hurra for 17. mai! Hipp hipp hurra!',
        colors: ['#ba0c2f', '#ffffff', '#00205b'],
        celebrate: true,
        bannerTheme: 'is-may17',
      };
    }
    if (override === 'sankthans') {
      return {
        season: SEASON_THEMES.summer,
        holidayId: 'sankthans',
        icon: '🔥',
        greeting: 'God sankthans!',
        sub: 'Lys sommerkveld i byen og på Gulløya!',
        colors: ['#f97316', '#facc15', '#4ade80'],
        celebrate: false,
        bannerTheme: 'is-summer',
      };
    }
    if (override === 'halloween') {
      return {
        season: SEASON_THEMES.autumn,
        holidayId: 'halloween',
        icon: '🎃',
        greeting: 'God halloween!',
        sub: 'Høststemning i byen — god knask eller knep-jakt!',
        colors: ['#f97316', '#a855f7', '#1f2937'],
        celebrate: false,
        bannerTheme: 'is-halloween',
      };
    }
    if (override === 'winter') {
      return {
        season: SEASON_THEMES.winter,
        holidayId: null,
        icon: '❄️',
        greeting: 'Vinter i LootCoin',
        sub: 'Snø på fastlandet · Alltid sol, strand og palmer på Gulløya!',
        colors: ['#bae6fd', '#ffffff'],
        celebrate: false,
        bannerTheme: 'is-winter',
      };
    }
    if (override === 'summer') {
      return {
        season: SEASON_THEMES.summer,
        holidayId: null,
        icon: '☀️',
        greeting: 'Sommer i LootCoin',
        sub: 'God tur i sola!',
        colors: ['#facc15', '#4ade80'],
        celebrate: false,
        bannerTheme: 'is-summer',
      };
    }
  }

  const year = date.getFullYear();
  const month = date.getMonth() + 1; // 1..12
  const day = date.getDate();
  const seasonKey = getSeasonForMonth(date.getMonth());
  const season = SEASON_THEMES[seasonKey];
  const easter = getEasterSunday(year);
  const diffEaster = daysBetween(date, easter);

  if (month === 12 && day === 31) {
    return {
      season,
      holidayId: 'newyear',
      icon: '🎆',
      greeting: 'Godt nyttår!',
      sub: 'Takk for i år! Snø i byen · Alltid sol & palmer på Gulløya 🌴',
      colors: ['#ffd43b', '#38bdf8', '#f472b6', '#ffffff'],
      celebrate: true,
      bannerTheme: 'is-newyear',
    };
  }
  if (month === 1 && day === 1) {
    return {
      season,
      holidayId: 'newyear_day',
      icon: '🎆',
      greeting: 'Godt nytt år!',
      sub: 'Velkommen til et nytt år med eventyr og skatter!',
      colors: ['#ffd43b', '#38bdf8', '#ffffff'],
      celebrate: true,
      bannerTheme: 'is-newyear',
    };
  }
  if (month === 12 && day >= 24 && day <= 26) {
    return {
      season,
      holidayId: 'christmas',
      icon: '🎄',
      greeting: 'God jul!',
      sub: 'Nyt snøen i byen — eller ta ferjen til solfylte Gulløya!',
      colors: ['#ef4444', '#22c55e', '#ffd43b', '#ffffff'],
      celebrate: true,
      bannerTheme: 'is-christmas',
    };
  }
  if (month === 12 && day >= 27 && day <= 30) {
    return {
      season,
      holidayId: 'romjul',
      icon: '✨',
      greeting: 'God romjul!',
      sub: 'Snø på fastlandet · Alltid sol & palmer på Gulløya 🌴',
      colors: ['#ffd43b', '#bae6fd', '#ffffff'],
      celebrate: false,
      bannerTheme: 'is-winter',
    };
  }
  if (month === 12 && day >= 1 && day <= 23) {
    return {
      season,
      holidayId: 'advent',
      icon: '🕯️',
      greeting: 'God adventstid!',
      sub: 'Vinter og snø i byen · Sol og strand på Gulløya 🌴',
      colors: ['#a855f7', '#ffd43b', '#ffffff'],
      celebrate: false,
      bannerTheme: 'is-winter',
    };
  }
  if (diffEaster >= -7 && diffEaster <= 1) {
    return {
      season,
      holidayId: 'easter',
      icon: '🐣',
      greeting: 'God påske!',
      sub: 'Vårstemning i byen og masse skatter å finne!',
      colors: ['#facc15', '#fef08a', '#fb923c', '#ffffff'],
      celebrate: true,
      bannerTheme: 'is-easter',
    };
  }
  if (diffEaster === -49) {
    return {
      season,
      holidayId: 'fastelavn',
      icon: '🎈',
      greeting: 'God fastelavn!',
      sub: 'Håper det blir boller med krem i dag!',
      colors: ['#ec4899', '#facc15', '#38bdf8'],
      celebrate: false,
      bannerTheme: 'is-easter',
    };
  }
  if (month === 5 && day === 1) {
    return {
      season,
      holidayId: 'may1',
      icon: '🌷',
      greeting: 'Fin 1. mai!',
      sub: 'Våren er her!',
      colors: ['#4ade80', '#f472b6', '#facc15'],
      celebrate: false,
      bannerTheme: 'is-summer',
    };
  }
  if (month === 5 && day === 17) {
    return {
      season,
      holidayId: 'may17',
      icon: '🇳🇴',
      greeting: 'Gratulerer med dagen!',
      sub: 'Hurra for 17. mai! Hipp hipp hurra!',
      colors: ['#ba0c2f', '#ffffff', '#00205b'],
      celebrate: true,
      bannerTheme: 'is-may17',
    };
  }
  if (diffEaster === 39) {
    return {
      season,
      holidayId: 'ascension',
      icon: '🌤️',
      greeting: 'God Kristi himmelfartsdag!',
      sub: 'Nyt fridagen i solen!',
      colors: ['#38bdf8', '#fde047'],
      celebrate: false,
      bannerTheme: 'is-summer',
    };
  }
  if (diffEaster === 49 || diffEaster === 50) {
    return {
      season,
      holidayId: 'pentecost',
      icon: '🌿',
      greeting: 'God pinse!',
      sub: 'God langhelg i byen og på Gulløya!',
      colors: ['#4ade80', '#fde047'],
      celebrate: false,
      bannerTheme: 'is-summer',
    };
  }
  if (month === 6 && day === 23) {
    return {
      season,
      holidayId: 'sankthans',
      icon: '🔥',
      greeting: 'God sankthans!',
      sub: 'Lys sommerkveld i byen og på Gulløya!',
      colors: ['#f97316', '#facc15', '#4ade80'],
      celebrate: false,
      bannerTheme: 'is-summer',
    };
  }
  if (month === 10 && day === 31) {
    return {
      season,
      holidayId: 'halloween',
      icon: '🎃',
      greeting: 'God halloween!',
      sub: 'Høststemning i byen — god knask eller knep-jakt!',
      colors: ['#f97316', '#a855f7', '#1f2937'],
      celebrate: false,
      bannerTheme: 'is-halloween',
    };
  }

  return {
    season,
    holidayId: null,
    icon: season.id === 'winter' ? '❄️' : season.id === 'autumn' ? '🍂' : season.id === 'spring' ? '🌷' : '☀️',
    greeting: season.id === 'winter' ? 'Vinter i byen' : null,
    sub: season.id === 'winter' ? 'Snø på fastlandet · Alltid sol & palmer på Gulløya 🌴' : null,
    colors: [],
    celebrate: false,
    bannerTheme: `is-${season.id}`,
  };
}
