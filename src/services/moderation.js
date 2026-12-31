// Utvidet barnevennlig ord- og sikkerhetsfilter for chat og spillernavn (norsk + engelsk).
// - Filtrerer banning, seksuelle/eksplisitte ord, mobbing, hat, narkotika og grove skjellsord ("***").
// - Beskytter barn mot deling av telefonnumre, e-post og eksterne lenker i offentlig chat.
// Merk: Når backend/lagring kobles på senere bør samme filter også kjøres på serversiden.

const BLOCKED_WORDS_EXACT = [
  // Norske banneord og grove uttrykk
  'faen', 'faens', 'fanken', 'fan', 'fyfaen', 'satan', 'satans', 'helvete', 'helvetes',
  'jævel', 'jævla', 'jævlig', 'javla', 'jaevla', 'jaevlig', 'javel', 'jævelskap',
  'dritt', 'drit', 'drittsekk', 'drittunge', 'drittvær', 'drittspill', 'drittlei',
  'piss', 'pisse', 'pisspreik', 'kødd', 'kødde', 'kødden', 'ræv', 'ræva', 'rævhøl',
  'rævhull', 'raev', 'raeva', 'raevhull', 'rompe', 'rompehøl', 'rompehull', 'rasshøl',
  'rasshull', 'dildo', 'vibrator', 'glidemiddel', 'kondom', 'pikk', 'pikken', 'pikktryne',
  'kuk', 'kuken', 'kuktryne', 'fitte', 'fitta', 'fittehøl', 'fittehull', 'fittetryne',
  'pule', 'puling', 'pul', 'pulet', 'knulle', 'knull', 'knullet', 'knulling',
  'sperm', 'sæd', 'sprut', 'runke', 'runk', 'runking', 'ronke', 'ronk', 'fingre',
  'balle', 'baller', 'balla', 'pupp', 'pupper', 'puppen', 'puppene', 'brystvorte',
  'tiss', 'tissen', 'tisse', 'bæsj', 'bæsje', 'bæsjen', 'baesj', 'rumpesprekk',
  'hora', 'hore', 'horeunge', 'horebukk', 'tispe', 'luder', 'kåt', 'kåte', 'kåthet',
  'sex', 'sexy', 'sexi', 'porno', 'porn', 'orgasme', 'penis', 'vagina', 'klitoris',
  'anus', 'anal', 'blowjob', 'handjob', 'suge', 'suger', 'sugmeg', 'svelge', 'trekant',
  'naken', 'nakne', 'nakenbilde', 'nakenbilder', 'strippe', 'stripper', 'stripp',
  'voldtekt', 'voldta', 'pedo', 'pedofil', 'misbruk', 'incest', 'onani', 'onanere',
  'bitch', 'motherfucker', 'svin', 'drittstøvel', 'faenskap',

  // Mobbing, hets, vold og rusmidler (norsk)
  'idiot', 'idioten', 'tulling', 'dust', 'dusten', 'dustete', 'mongo', 'hemma',
  'tilbakestående', 'evneveik', 'mislykket', 'taper', 'tapern', 'stygg', 'styggen',
  'ekkel', 'ekling', 'feit', 'feiten', 'fettberg', 'feiting', 'dø', 'drep', 'drepe',
  'dreper', 'drap', 'myrde', 'morder', 'selvmord', 'kniv', 'pistol', 'skyt', 'skyte',
  'bombe', 'terror', 'terrorist', 'nazi', 'nazist', 'hitler', 'rasist', 'rasisme',
  'neger', 'nigger', 'pakkis', 'svarting', 'jævler', 'homo', 'homse', 'soper',
  'retard', 'søppel', 'verdiløs', 'kokain', 'heroin', 'amfetamin', 'hasj', 'cannabis',
  'marihuana', 'ecstasy', 'mdma', 'amf', 'rus', 'dop', 'knark', 'sniffe', 'sprøyte',
  'fylla', 'drita', 'alkis', 'whisky', 'vodka',

  // Engelske banneord, seksuelle ord og grove skjellsord
  'fuck', 'fucking', 'fucker', 'fucked', 'fuk', 'fck', 'fuq', 'stfu', 'gtfo', 'wtf',
  'omfg', 'lmfao', 'motherfucker', 'mofo', 'shit', 'shitty', 'bullshit', 'bitch',
  'bitches', 'bitching', 'ass', 'asshole', 'arse', 'arsehole', 'dumbass', 'jackass',
  'fatass', 'badass', 'dick', 'dickhead', 'dicks', 'cock', 'cocks', 'cunt', 'cunts',
  'pussy', 'twat', 'wanker', 'tosser', 'bollocks', 'prick', 'whore', 'slut', 'slutty',
  'skank', 'thot', 'hoe', 'bastard', 'damn', 'damnit', 'hell', 'crap', 'crappy',
  'piss', 'pissed', 'douche', 'douchebag', 'dipshit', 'moron', 'idiot', 'stupid',
  'loser', 'ugly', 'fatso', 'freak', 'weirdo', 'scum', 'trash',
  'sex', 'sexy', 'sexual', 'porn', 'porno', 'pornhub', 'xnxx', 'xvideos', 'xxx',
  'nsfw', 'hentai', 'onlyfans', 'nude', 'nudes', 'naked', 'boob', 'boobs', 'boobie',
  'boobies', 'tit', 'tits', 'titty', 'titties', 'horny', 'cum', 'cumming', 'jizz',
  'boner', 'erection', 'blowjob', 'handjob', 'footjob', 'rimjob', 'deepthroat',
  'dildo', 'vibrator', 'condom', 'clit', 'clitoris', 'penis', 'vagina', 'vulva',
  'orgasm', 'masturbate', 'masturbation', 'fap', 'fapping', 'milf', 'dilf', 'bdsm',
  'fetish', 'kink', 'kinky', 'anal', 'buttplug', 'creampie', 'threesome', 'gangbang',
  'strip', 'stripper', 'stripclub', 'brothel', 'hooker', 'escort', 'prostitute',
  'rape', 'rapist', 'molest', 'molester', 'groom', 'groomer', 'pedo', 'pedophile',
  'incest', 'necrophilia', 'beastiality',

  // Mobbing, hat, vold, selvskading og rusmidler (engelsk)
  'kys', 'suicide', 'selfharm', 'murder', 'murderer', 'stab', 'shoot', 'terrorist',
  'nazi', 'hitler', 'kkk', 'faggot', 'fag', 'dyke', 'tranny', 'nigga', 'nigger',
  'chink', 'spic', 'kike', 'retard', 'retarded', 'spastic', 'cripple', 'cunt',
  'cocaine', 'coke', 'heroin', 'meth', 'amphetamine', 'weed', 'marijuana', 'cannabis',
  'ecstasy', 'mdma', 'lsd', 'ketamine', 'crack', 'opioid', 'overdose', 'drunk',
];

// Flerords-fraser som ofte brukes i mobbing, trusler eller upassende kontakt mot barn
const BLOCKED_PHRASES = [
  'kill yourself',
  'go die',
  'kys',
  'send nudes',
  'send pics',
  'send pic',
  'send bilde',
  'send bilder',
  'naken bilde',
  'hvor bor du',
  'what is your address',
  'where do you live',
  'heng deg',
  'skyt deg',
  'dø i helvete',
  'dra til helvete',
  'sug meg',
  'suck my',
  'eat my',
  'lick my',
  'f off',
  'fuck off',
  'fuck you',
  'piece of shit',
  'son of a bitch',
  'go to hell',
];

// Mønstre for omskrivninger (f.eks. f*ck, f.u.c.k, p0rn, s3x, lenker og kontaktinfo)
const BLOCKED_PATTERNS = [
  /\bf[\W_]*[uüv*@]+[\W_]*[ckq]+/gi,
  /\bp[\W_]*[o0*]+[\W_]*r[\W_]*n/gi,
  /\bs[\W_]*[e3*]+[\W_]*x/gi,
  /\bh[\W_]*[e3*]+[\W_]*l[\W_]*v[\W_]*[e3*]+[\W_]*t/gi,
  /\bj[\W_]*[æaäe*]+[\W_]*v[\W_]*l/gi,
  /\bk[\W_]*n[\W_]*u[\W_]*l/gi,
  /\bf[\W_]*[i1*]+[\W_]*t[\W_]*t/gi,
  /\bn[\W_]*[i1*]+[\W_]*g[\W_]*g/gi,
  /\bd[\W_]*[i1*]+[\W_]*c[\W_]*k/gi,
  /\bc[\W_]*[o0*]+[\W_]*c[\W_]*k/gi,
  /\bp[\W_]*[u*]+[\W_]*s[\W_]*s[\W_]*y/gi,
  /\bc[\W_]*[u*]+[\W_]*n[\W_]*t/gi,
  /\bb[\W_]*[i1*]+[\W_]*t[\W_]*c[\W_]*h/gi,
  /\bs[\W_]*h[\W_]*[i1*]+[\W_]*t/gi,
  /\ba[\W_]*s[\W_]*s[\W_]*h[\W_]*o[\W_]*l[\W_]*e/gi,
  /\bw[\W_]*h[\W_]*[o0*]+[\W_]*r[\W_]*e/gi,
  /\bs[\W_]*l[\W_]*[u*]+[\W_]*t/gi,
  /\bp[\W_]*[e3*]+[\W_]*d[\W_]*[o0*]/gi,
  /\br[\W_]*[a4*@]+[\W_]*p[\W_]*[e3*]/gi,
  /\b[h][\W_]*[o0*]+[\W_]*r[\W_]*[a4e3*]\b/gi,
  /\bp[\W_]*[u*]+[\W_]*l[\W_]*[e3*]/gi,
  /\bd[\W_]*r[\W_]*[i1*]+[\W_]*t[\W_]*t/gi,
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

// Filtrerer tekst for ufine ord, telefonnumre, e-postadresser og eksterne lenker
export function censorText(rawText) {
  const input = String(rawText || '');
  if (!input) return { text: '', censored: false, privacyMasked: false };

  let text = input;
  let censored = false;
  let privacyMasked = false;

  // Masker e-post, eksterne lenker og lange telefonnumre (barnesikkerhet)
  const urlRegex = /(https?:\/\/\S+|www\.\S+|\b[\w-]+\.(com|no|net|org|io|gg|me|xyz|tv|app|se|dk)\b\S*)/gi;
  if (urlRegex.test(text)) {
    text = text.replace(urlRegex, '[lenke skjult]');
    privacyMasked = true;
  }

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
  for (const phrase of BLOCKED_PHRASES) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
    if (re.test(text)) {
      re.lastIndex = 0;
      text = text.replace(re, '***');
      censored = true;
    }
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
