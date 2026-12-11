import { MediaItem } from "@/types/media";
import { searchTMDB } from "@/lib/tmdb";
import { searchAnime } from "@/lib/anilist";

/**
 * Curated knowledge base of popular Movies, TV Shows, Anime, and Bollywood titles
 * for rapid client-side typo correction and phonetic matching.
 */
export const POPULAR_TITLES_DICTIONARY = [
  // Anime
  "Attack on Titan",
  "Demon Slayer: Kimetsu no Yaiba",
  "Jujutsu Kaisen",
  "Solo Leveling",
  "Chainsaw Man",
  "Naruto Shippuden",
  "One Piece",
  "Bleach: Thousand-Year Blood War",
  "Death Note",
  "Fullmetal Alchemist: Brotherhood",
  "Hunter x Hunter",
  "My Hero Academia",
  "Dragon Ball Super",
  "Dragon Ball Z",
  "Tokyo Ghoul",
  "Sword Art Online",
  "Spirited Away",
  "Your Name",
  "Cyberpunk: Edgerunners",
  "Cowboy Bebop",
  "Neon Genesis Evangelion",
  "Steins;Gate",
  "Vinland Saga",
  "Frieren: Beyond Journey's End",
  "Black Clover",
  "Mob Psycho 100",
  "One Punch Man",
  "Code Geass",
  "Spy x Family",
  "Bocchi the Rock!",
  "Blue Lock",
  "Haikyuu!!",
  "Mushoku Tensei",
  "Hell's Paradise",
  "Kaiju No. 8",
  "Dandadan",

  // Movies
  "Inception",
  "Interstellar",
  "Oppenheimer",
  "The Dark Knight",
  "The Dark Knight Rises",
  "Batman Begins",
  "Avengers: Endgame",
  "Avengers: Infinity War",
  "Avatar: The Way of Water",
  "Avatar",
  "Titanic",
  "Gladiator",
  "Gladiator II",
  "Dune: Part Two",
  "Dune",
  "Fight Club",
  "The Matrix",
  "Pulp Fiction",
  "Forrest Gump",
  "The Shawshank Redemption",
  "The Godfather",
  "The Lord of the Rings: The Fellowship of the Ring",
  "The Lord of the Rings: The Return of the King",
  "Spider-Man: Across the Spider-Verse",
  "Spider-Man: No Way Home",
  "Deadpool & Wolverine",
  "Joker",
  "Joker: Folie à Deux",
  "Everything Everywhere All at Once",
  "Parasite",
  "Top Gun: Maverick",
  "John Wick: Chapter 4",
  "Guardians of the Galaxy",
  "Transformers",
  "Jurassic World",
  "Fast & Furious",

  // TV Shows
  "Breaking Bad",
  "Better Call Saul",
  "Stranger Things",
  "Game of Thrones",
  "House of the Dragon",
  "The Boys",
  "The Last of Us",
  "Wednesday",
  "Squid Game",
  "Loki",
  "Peaky Blinders",
  "Sherlock",
  "The Mandalorian",
  "The Witcher",
  "Severance",
  "Succession",
  "Dark",
  "Chernobyl",
  "The Crown",
  "Vikings",
  "The Walking Dead",
  "Money Heist",
  "The Bear",
  "Shogun",
  "True Detective",

  // Bollywood
  "RRR",
  "Pathaan",
  "Jawan",
  "Animal",
  "KGF Chapter 2",
  "Dangal",
  "Baahubali: The Beginning",
  "Baahubali: The Conclusion",
  "3 Idiots",
  "Kantara",
  "Stree 2",
  "Brahmastra",
  "Sholay",
  "Gangs of Wasseypur",
  "Dilwale Dulhania Le Jayenge",
  "Kabir Singh",
  "Bajrangi Bhaijaan",
  "PK",
  "Lagaan",
  "Drishyam",
  "Drishyam 2",
  "Pushpa: The Rise",
  "Pushpa 2: The Rule",
  "Singham",
  "Kalki 2898 AD",

  // Indian serials & dramas
  "Kyunki Saas Bhi Kabhi Bahu Thi",
  "Kasautii Zindagii Kay",
  "Anupamaa",
  "Yeh Rishta Kya Kehlata Hai",
  "Bade Achhe Lagte Hain",
  "Ishqbaaaz",
  "Naagin",
  "Diya Aur Baati Hum",
  "Balika Vadhu",
  "Kumkum Bhagya",
  "Kundali Bhagya",
  "Imlie",
  "Ghum Hai Kisikey Pyaar Meiin",
  "Taarak Mehta Ka Ooltah Chashmah",
  "C.I.D.",
  "Saath Nibhaana Saathiya",
  "Iss Pyaar Ko Kya Naam Doon",
  "RadhaKrishn",
  "Mahabharat",
  "Ramayan",

  // Pakistani dramas
  "Tere Bin",
  "Kabhi Main Kabhi Tum",
  "Mere Humsafar",
  "Humsafar",
  "Zindagi Gulzar Hai",
  "Ishq Murshid",
  "Sinf-e-Aahan",
  "Parizaad",
  "Ehd-e-Wafa",
  "Suno Chanda",
  "Jaan Nisar",
  "Fairy Tale",
  "Mann Mayal",
  "Hum Kahan Ke Sachay Thay",
  "Meray Paas Tum Ho",
  "Alif Allah Aur Insaan",
  "Dastaan",
  "Chupke Chupke",
  "Qissa Meherbano Ka",
  "Yunhi",
  "Khaie",
  "Kaisi Teri Khudgharzi",
  "Sang-e-Mah",
  "Mere Paas Tum Ho",
  "Dil-e-Momin",
];

/**
 * Standard Levenshtein distance metric
 */
export function levenshteinDistance(s1: string, s2: string): number {
  const a = s1.toLowerCase();
  const b = s2.toLowerCase();
  const costs = [];
  for (let i = 0; i <= a.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= b.length; j++) {
      if (i === 0) {
        costs[j] = j;
      } else if (j > 0) {
        let newValue = costs[j - 1];
        if (a.charAt(i - 1) !== b.charAt(j - 1)) {
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        }
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[b.length] = lastValue;
  }
  return costs[b.length];
}

/**
 * Normalizes string for fuzzy comparison
 */
function cleanString(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

/**
 * Calculates similarity coefficient between 0 and 1
 */
export function calculateSimilarity(s1: string, s2: string): number {
  const clean1 = cleanString(s1);
  const clean2 = cleanString(s2);
  if (clean1 === clean2) return 1.0;
  if (!clean1 || !clean2) return 0.0;

  // Substring inclusion bonus
  if (clean2.includes(clean1) || clean1.includes(clean2)) {
    const minLen = Math.min(clean1.length, clean2.length);
    const maxLen = Math.max(clean1.length, clean2.length);
    return 0.7 + (minLen / maxLen) * 0.3;
  }

  const dist = levenshteinDistance(clean1, clean2);
  const maxLen = Math.max(clean1.length, clean2.length);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Finds the closest matching title in our dictionary for misspelled inputs
 */
export function getTypoSuggestion(inputQuery: string): {
  suggestion: string | null;
  confidence: number;
} {
  const query = cleanString(inputQuery);
  if (query.length < 3) return { suggestion: null, confidence: 0 };

  let bestMatch: string | null = null;
  let highestScore = 0;

  for (const title of POPULAR_TITLES_DICTIONARY) {
    const cleanTitle = cleanString(title);
    const score = calculateSimilarity(query, cleanTitle);

    if (score > highestScore) {
      highestScore = score;
      bestMatch = title;
    }
  }

  // Threshold: only suggest if similarity >= 0.58
  if (highestScore >= 0.58 && bestMatch && cleanString(bestMatch) !== query) {
    return { suggestion: bestMatch, confidence: highestScore };
  }

  return { suggestion: null, confidence: 0 };
}

export interface SmartSearchResult {
  results: MediaItem[];
  suggestion: string | null;
  searchedTerm: string;
}

/**
 * Splits a string into clean lowercase tokens.
 */
function tokenize(str: string): string[] {
  return cleanString(str).split(/\s+/).filter(Boolean);
}

/**
 * Partial-word matcher: "attack tit" matches "Attack on Titan" because every typed
 * word is the beginning of a word in the title.
 * Returns 0 when it doesn't qualify.
 */
export function tokenPrefixScore(query: string, title: string): number {
  const q = tokenize(query);
  const t = tokenize(title);
  if (q.length === 0 || t.length === 0) return 0;

  let matched = 0;
  for (const qt of q) {
    if (t.some((tt) => tt === qt || (qt.length >= 2 && tt.startsWith(qt)))) matched++;
  }
  if (matched < q.length) return 0;

  const coverage = q.length / t.length;
  return 0.72 + Math.min(1, coverage) * 0.28;
}

/**
 * Best score of a query against a title, combining exact, substring, partial-word and typo similarity.
 */
export function titleRelevance(query: string, title: string | undefined | null): number {
  if (!title) return 0;
  return Math.max(calculateSimilarity(query, title), tokenPrefixScore(query, title));
}

/**
 * Top dictionary candidates for a query (handles typos AND half-typed titles).
 */
export function getTopDictionaryMatches(
  inputQuery: string,
  limit = 3,
  minScore = 0.58
): Array<{ title: string; score: number }> {
  const query = cleanString(inputQuery);
  if (query.length < 2) return [];

  return POPULAR_TITLES_DICTIONARY.map((title) => ({
    title,
    score: titleRelevance(query, title),
  }))
    .filter((m) => m.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Smart Typo-Tolerant Search:
 *  - Searches TMDB + AniList with the typed text AND the closest known titles in parallel
 *  - Works with partial words ("attack tit"), typos ("atack on titan"), spacing ("spiderman")
 *  - Re-ranks everything by how closely the title matches what was typed
 */
export async function executeSmartSearch(query: string): Promise<SmartSearchResult> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { results: [], suggestion: null, searchedTerm: query };
  }

  const normalized = trimmed.replace(/&/g, " and ").replace(/\s+/g, " ").trim();
  const dictMatches = getTopDictionaryMatches(normalized, 3, 0.6);

  // Build unique search variants
  const variants: string[] = [trimmed];
  const pushVariant = (v: string) => {
    const clean = v.trim();
    if (clean && !variants.some((x) => x.toLowerCase() === clean.toLowerCase())) variants.push(clean);
  };

  if (normalized.toLowerCase() !== trimmed.toLowerCase()) pushVariant(normalized);
  // Hyphen / spacing variants: "spider man" <-> "spiderman" <-> "spider-man"
  if (/\s/.test(trimmed)) pushVariant(trimmed.replace(/\s+/g, ""));
  if (/-/.test(trimmed)) pushVariant(trimmed.replace(/-/g, " "));
  dictMatches.forEach((m) => pushVariant(m.title));

  const searched = await Promise.all(
    variants.slice(0, 5).flatMap((v) => [
      searchTMDB(v).catch(() => [] as MediaItem[]),
      searchAnime(v).catch(() => [] as MediaItem[]),
    ])
  );
  let combined = deduplicateMedia(searched.flat());

  // Fallback: nothing found at all → try each meaningful word on its own
  if (combined.length === 0) {
    const words = tokenize(trimmed)
      .filter((w) => w.length >= 3)
      .sort((a, b) => b.length - a.length)
      .slice(0, 2);
    if (words.length > 0) {
      const wordResults = await Promise.all(
        words.flatMap((w) => [
          searchTMDB(w).catch(() => [] as MediaItem[]),
          searchAnime(w).catch(() => [] as MediaItem[]),
        ])
      );
      combined = deduplicateMedia(wordResults.flat());
    }
  }

  // Re-rank by relevance to what the user typed (and closest known title), then popularity
  const targets = [trimmed, ...dictMatches.slice(0, 1).map((m) => m.title)];
  const scored = combined.map((item) => {
    let relevance = 0;
    for (const t of targets) {
      relevance = Math.max(
        relevance,
        titleRelevance(t, item.title),
        titleRelevance(t, item.originalTitle)
      );
    }
    const popBoost = Math.min(12, Math.log10((item.popularity ?? 0) + 1) * 4);
    return { item, rank: relevance * 100 + popBoost };
  });
  scored.sort((a, b) => b.rank - a.rank);
  const results = scored.map((s) => s.item);

  const topDict = dictMatches[0];
  const topResultRelevance = scored[0] ? scored[0].rank : 0;
  const suggestion =
    topDict &&
    cleanString(topDict.title) !== cleanString(trimmed) &&
    topResultRelevance < 92 &&
    results.length > 0
      ? topDict.title
      : null;

  return { results, suggestion, searchedTerm: trimmed };
}

function deduplicateMedia(items: MediaItem[]): MediaItem[] {
  const seen = new Set<string>();
  const out: MediaItem[] = [];
  for (const item of items) {
    const key = `${item.mediaType}-${item.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}
