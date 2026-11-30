/**
 * Search Utilities for Wina Juice Digital Menu
 * Provides fast, accurate, case-insensitive, bilingual (English & Amharic) search
 * with partial-name matching and clean alias resolution.
 */

export interface SearchableItem {
  nameEn: string;
  nameAm: string;
  aliases?: string[];
}

/**
 * Normalizes text for search matching:
 * - Converts to lowercase
 * - Strips zero-width characters and accents
 * - Normalizes Amharic punctuation (፡ ፣ ፤ ። ?) and standard punctuation (- / \ ( ) , . ' ") to spaces
 * - Collapses multiple whitespaces and trims
 */
export function normalizeSearchString(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[፣፤።፡]/g, ' ')
    .replace(/[-–—/\\(),.:;!?'"&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Common English/Amharic food name synonyms and phonetic aliases.
 */
const FOOD_ALIASES: Record<string, string[]> = {
  burger: ['በርገር', 'cheeseburger', 'hamburgers'],
  pizza: ['ፒዛ', 'pizzas'],
  juice: ['ጁስ', 'ጭማቂ'],
  smoothie: ['ስሙዚ', 'smoothies', 'ስሙዝ'],
  firfir: ['ፍርፍር', 'fitfit', 'ፍትፍት'],
  shiro: ['ሽሮ', 'shuro', 'ተጋቢኖ'],
  chicken: ['ዶሮ', 'chic', 'chick'],
  beef: ['ስጋ', 'የስጋ'],
  tuna: ['ቱና'],
  fish: ['አሳ'],
  spaghetti: ['ስፓጌቲ', 'ፓስታ', 'pasta'],
  rice: ['ሩዝ'],
  wrap: ['ራፕ', 'wraps'],
  sandwich: ['ሳንድዊች', 'sandwiches'],
  salad: ['ሰላጣ', 'salads'],
  egg: ['እንቁላል'],
  cheese: ['ቺዝ', 'chees', 'ሞዛሬላ'],
  fries: ['ቺፕስ', 'frice', 'chips', 'french fries'],
  mojito: ['ሞጂቶ', 'mojeto'],
  mango: ['ማንጎ'],
  avocado: ['አቮካዶ'],
  papaya: ['ፓፓያ'],
  pineapple: ['አናናስ'],
  orange: ['ብርቱካን'],
  lemon: ['ሎሚ'],
  strawberry: ['አስትሮበሪ', 'ስትሮበሪ'],
  watermelon: ['ሀብሀብ', 'watermellon'],
  banana: ['ሙዝ'],
  enjera: ['እንጀራ', 'injera'],
  bread: ['ዳቦ'],
};

/**
 * Checks if an item matches a search query:
 * 1. Matches against English and Amharic food names (case-insensitive & partial).
 * 2. Requires all query words to match somewhere in the item's names or aliases.
 * 3. Does not loosely match unrelated items.
 */
export function itemMatchesSearch(item: SearchableItem, rawQuery: string): boolean {
  const query = normalizeSearchString(rawQuery);
  if (!query) return true;

  const queryWords = query.split(' ').filter(Boolean);
  if (queryWords.length === 0) return true;

  // Build searchable text from English name, Amharic name, and aliases
  let searchable = `${normalizeSearchString(item.nameEn)} ${normalizeSearchString(item.nameAm)}`;
  if (item.aliases && item.aliases.length > 0) {
    searchable += ` ${normalizeSearchString(item.aliases.join(' '))}`;
  }

  // Every token in the search query must match
  return queryWords.every((qWord) => {
    // 1. Direct partial match in name (English or Amharic) or item's aliases
    if (searchable.includes(qWord)) {
      return true;
    }

    // 2. Check bilingual and spelling aliases
    for (const [key, synonyms] of Object.entries(FOOD_ALIASES)) {
      const allVariants = [key, ...synonyms];
      // Does query word match one of these variants?
      const queryMatchesVariant = allVariants.some((v) => {
        if (v === qWord) return true;
        if (qWord.length >= 2 && v.startsWith(qWord)) return true;
        if (v.length >= 3 && qWord.startsWith(v)) return true;
        return false;
      });

      if (queryMatchesVariant) {
        // Does item contain any of the variants in its searchable text?
        if (allVariants.some((v) => searchable.includes(v))) {
          return true;
        }
      }
    }

    return false;
  });
}
