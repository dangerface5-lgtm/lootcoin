// Barnevennlig ord- og sikkerhetsfilter for chat og spillernavn (norsk + engelsk).
// - Filtrerer banning, seksuelle/eksplisitte ord og grove skjellsord (erstattes med "***").
// - Beskytter også barn mot å dele personlig kontaktinfo (telefonnumre / e-post) i offentlig chat.
// Merk: I fremtiden (med backend/Supabase) bør samme filter også kjøres på serversiden.

const BLOCKED_WORDS_EXACT = [
  // Norske banneord og grove ord
  'faen', 'fanken', 'fan', 'satan', 'helvete', 'helvetes', 'jævel', 'jævla', 'jævlig',
  'javla', 'jaevla', 'jaevlig', 'javel', 'dritt', 'drit', 'drittsekk', 'drittunge',
  'pikk', 'pikken', 'kuk', 'kuken', 'fitte', 'fitta', 'fittehøl', 'ræv', 'ræva', 'rævhøl',
  'raev', 'raeva', 'rompe', 'rompehøl', 'pule', 'puling', 'pul', 'knulle', 'knull', 'knullet',
  'sperm', 'sæd', 'runke', 'runk', 'ronke', 'ronk', 'balle', 'baller', 'pupper', 'puppen',
  'tiss', 'tissen', 'bæsj', 'bæsje', 'hora', 'hore', 'horeunge', 'tispe', 'fitte', 'kåt',
  'kåte', 'sex', 'sexy', 'porno', 'porn', 'orgasme', 'kondom', 'dildo', 'penis', 'vagina',
  'anal', 'blowjob', 'suge', 'sugmeg', 'idiot', 'tulling', 'dust', 'mongo', 'hemma',
  'retard', 'neger', 'nigger', 'homo', 'homse', 'søppel', 'dø', 'drep', 'selvmord',

  // Engelske banneord, seksuelle ord og grove skjellsord
  'fuck', 'fucking', 'fucker', 'motherfucker', 'fuk', 'shit', 'bullshit', 'bitch',
  'asshole', 'arsehole', 'dick', 'dickhead', 'cock', 'pussy', 'cunt', 'whore', 'slut',
  'bastard', 'damn', 'crap', 'nude', 'nudes', 'naked', 'boobs', 'boob', 'tits', 'titty',
  'horny', 'cum', 'jizz', 'boner', 'erection', 'milf', 'nsfw', 'hentai', 'xxx',
  'onlyfans', 'rape', 'rapist', 'molest', 'pedo', 'pedophile', 'kys', 'kill yourself',
  'faggot', 'fag', 'nigga', 'nigger', 'retard', 'retarded',
];

// Enkle mønstre som fanger opp vanlige omskrivninger (f.eks. f*ck, p0rn, s3x)
const BLOCKED_PATTERNS = [
  /\bf[\W_]*[uüv*@]+[\W_]*[ckq]+/gi,
  /\bp[\W_]*[o0*]+[\W_]*r[\W_]*n/gi,
  /\bs[\W_]*[e3*]+[\W_]*x/gi,
  /\bh[\W_]*[e3*]+[\W_]*l[\W_]*v[\W_]*[e3*]+[\W_]*t/gi,
  /\bj[\W_]*[æaäe*]+[\W_]*v[\W_]*l/gi,
  /\bk[\W_]*n[\W_]*u[\W_]*l/gi,
  /\bf[\W_]*[i1*]+[\W_]*t[\W_]*t/gi,
  /\bn[\W_]*[i1*]+[\W_]*g[\W_]*g/gi,
  /\bk[\W_]*y[\W_]*s\b/gi,
  /\bd[\W_]*[i1*]+[\W_]*c[\W_]*k/gi,
  /\bp[\W_]*[u*]+[\W_]*s[\W_]*s[\W_]*y/gi,
  /\bc[\W_]*[u*]+[\W_]*n[\W_]*t/gi,
  /\bb[\W_]*[i1*]+[\W_]*t[\W_]*c[\W_]*h/gi,
  /\bs[\W_]*h[\W_]*[i1*]+[\W_]*t/gi,
  /\ba[\W_]*s[\W_]*s[\W_]*h[\W_]*o[\W_]*l[\W_]*e/gi,
];

const EXACT_SET = new Set(BLOCKED_WORDS_EXACT.map((w) => w.toLowerCase()));

function normalizeToken(word) {
  return word
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[5$]/g, 's')
    .replace(/[^\p{L}]/gu, '')
    .replace(/(.)\1{2,}/g, '$1$1');
}

function maskStars(len) {
  return '*'.repeat(Math.max(3, Math.min(len, 6)));
}

// Filtrerer tekst for ufine ord samt telefonnumre/e-postadresser
export function censorText(rawText) {
  const input = String(rawText || '');
  if (!input) return { text: '', censored: false, privacyMasked: false };

  let text = input;
  let censored = false;
  let privacyMasked = false;

  // Masker e-post og lange telefonnumre (barnesikkerhet)
  const emailRegex = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
  if (emailRegex.test(text)) {
    text = text.replace(emailRegex, '[e-post skjult]');
    privacyMasked = true;
  }

  const phoneRegex = /\b(?:\+?\d[\s-]?){8,}\b/g;
  if (phoneRegex.test(text)) {
    text = text.replace(phoneRegex, '[nummer skjult]');
    privacyMasked = true;
  }

  // Flerords-fraser først
  const lowerCheck = text.toLowerCase();
  if (lowerCheck.includes('kill yourself')) {
    text = text.replace(/kill\s+yourself/gi, '***');
    censored = true;
  }

  // Enkeltord (inkl. enkel omskrivning / gjentatte bokstaver)
  text = text.replace(/[\p{L}\d@!$*]+/gu, (token) => {
    const clean = token.toLowerCase();
    const norm = normalizeToken(token);
    const dedup = norm.replace(/(.)\1+/g, '$1');
    if (EXACT_SET.has(clean) || EXACT_SET.has(norm) || EXACT_SET.has(dedup)) {
      censored = true;
      return maskStars(token.length);
    }
    return token;
  });

  // Regex-mønstre for omskrivninger med mellomrom/symboler
  for (const pattern of BLOCKED_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      pattern.lastIndex = 0;
      text = text.replace(pattern, '***');
      censored = true;
    }
  }

  return { text, censored, privacyMasked };
}

export function sanitizeDisplayName(rawName, fallback = 'Gjest') {
  const trimmed = String(rawName || '').trim().slice(0, 16);
  if (!trimmed) return fallback;
  const result = censorText(trimmed);
  const cleaned = result.text.replace(/\[.*?\]/g, '').trim();
  return cleaned || fallback;
}
