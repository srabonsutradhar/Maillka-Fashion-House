import type { Product, SearchSynonymEntry } from '../types/store';

/**
 * Curated Banglish / Bangla / English synonym groups for Bangladesh e-commerce.
 * Typing any word in a group expands matches across all synonyms in that group
 * (e.g., typing "ghori" finds "watch", "clock", "ঘড়ি", "অ্যালার্ম ক্লক").
 */
export const DEFAULT_SYNONYM_GROUPS: string[][] = [
  ['saree', 'sari', 'sharee', 'shari', 'শাড়ি', 'শাড়ী', 'jamdani', 'জামদানি', 'katan', 'কাতান', 'tant', 'তাঁত', 'muslin', 'মসলিন'],
  ['threepiece', 'three piece', '3 piece', '3piece', 'salwar', 'kameez', 'kamij', 'থ্রি-পিস', 'থ্রি পিস', 'সালোয়ার', 'কামিজ', 'ড্রেস', 'dress'],
  ['panjabi', 'punjabi', 'panjaby', 'পাঞ্জাবি', 'পাঞ্জাবী', 'jubba', 'জুব্বা', 'kurta', 'কুর্তা'],
  ['kurti', 'karti', 'tops', 'tunic', 'কুর্তি', 'টপস'],
  ['orna', 'dupatta', 'odna', 'ওড়না', 'ওড়না', 'দোপাট্টা', 'scarf', 'স্কার্ফ', 'hijab', 'হিজাব'],
  ['tshirt', 't-shirt', 'tee', 'polo', 'টিশার্ট', 'টি-শার্ট', 'গেঞ্জি', 'genji', 'shirt', 'শার্ট'],
  ['pant', 'pants', 'jeans', 'jins', 'trouser', 'jogger', 'chino', 'প্যান্ট', 'জিন্স', 'ট্রাউজার', 'জগার'],
  ['kids', 'kid', 'baby', 'baccha', 'baccader', 'child', 'children', 'boy', 'girl', 'বাচ্চা', 'বাচ্চাদের', 'শিশু', 'বেবি'],
  ['toy', 'toys', 'khelna', 'খেলনা', 'doll', 'পুতুল', 'car toy', 'গাড়ি'],
  ['bedsheet', 'bed sheet', 'chador', 'chadar', 'চাদর', 'খাটের চাদর', 'বিছানার চাদর', 'pillow', 'বালিশ', 'comforter', 'কমফোর্টার', 'blanket', 'কম্বল'],
  ['watch', 'ghori', 'ghori', 'clock', 'alarm', 'smartwatch', 'smart watch', 'ঘড়ি', 'ঘড়ি', 'অ্যালার্ম', 'ক্লক'],
  ['phone', 'mobile', 'smartphone', 'ফোন', 'মোবাইল', 'charger', 'চার্জার', 'cable', 'ক্যাবল', 'headphone', 'earphone', 'earbud', 'tws', 'হেডফোন', 'ইয়ারফোন', 'ইয়ারবাড'],
  ['light', 'lamp', 'bulb', 'led', 'লাইট', 'বাতি', 'ল্যাম্প', 'বাল্ব', 'torch', 'টর্চ'],
  ['fan', 'pakha', 'ফ্যান', 'পাখা', 'cooler', 'কুলার'],
  ['bag', 'bags', 'handbag', 'purse', 'backpack', 'ব্যাগ', 'ভ্যানিটি', 'পার্স', 'ব্যাকপ্যাক', 'wallet', 'মানিব্যাগ'],
  ['shoe', 'shoes', 'juta', 'juto', 'sandal', 'slipper', 'sneaker', 'জুতা', 'স্যান্ডেল', 'স্লিপার', 'স্নিকার'],
  ['perfume', 'ator', 'attar', 'spray', 'body spray', 'পারফিউম', 'আতর', 'বডি স্প্রে', 'সেন্ট'],
  ['beauty', 'makeup', 'lipstick', 'cream', 'serum', 'lotion', 'shampoo', 'soap', 'facewash', 'cosmetic', 'ক্রিম', 'লিপস্টিক', 'সিরাম', 'লোশন', 'শ্যাম্পু', 'সাবান', 'ফেসওয়াশ', 'মেকআপ', 'বিউটি'],
  ['jewelry', 'jewellery', 'goyna', 'necklace', 'earring', 'ring', 'bracelet', 'bangle', 'churi', 'গয়না', 'নেকলেস', 'দুল', 'আংটি', 'চুড়ি', 'ব্রেসলেট'],
  ['sunglass', 'sunglasses', 'glass', 'choshma', 'চশমা', 'সানগ্লাস'],
  ['kitchen', 'rannaghor', 'blender', 'mixer', 'bottle', 'flask', 'kettle', 'plate', 'cup', 'mug', 'কিচেন', 'রান্নাঘর', 'বোতল', 'ফ্লাস্ক', 'কাপ', 'মগ'],
  ['home', 'decor', 'decoration', 'curtain', 'porda', 'mat', 'rug', 'towel', 'gamcha', 'পর্দা', 'তোয়ালে', 'গামছা', 'পাপোশ', 'ডেকোর'],
  ['electronics', 'gadget', 'electronic', 'speaker', 'mic', 'mouse', 'keyboard', 'trimmer', 'ইলেকট্রনিক্স', 'গ্যাজেট', 'স্পিকার', 'ট্রিমার', 'মাউস'],
  ['cotton', 'suti', 'সুতি', 'কটন', 'silk', 'সিল্ক', 'linen', 'লিনেন', 'georgette', 'জর্জেট'],
  ['eid', 'wedding', 'biye', 'party', 'festival', 'ঈদ', 'বিয়ে', 'পার্টি', 'উৎসব'],
  ['combo', 'set', 'bundle', 'gift', 'কম্বো', 'সেট', 'গিফট', 'উপহার'],
  ['winter', 'sheet', 'hoodie', 'jacket', 'sweater', 'shawl', 'শীত', 'হুডি', 'জ্যাকেট', 'সোয়েটার', 'শাল'],
  ['summer', 'gorom', 'গরম', 'হালকা'],
];

function normalizeText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Lightweight Levenshtein edit distance (Safari 14 safe, bounded for speed). */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (al === 0) return bl;
  if (bl === 0) return al;
  if (Math.abs(al - bl) > 2) return 3;

  const prev: number[] = [];
  const curr: number[] = [];
  for (let j = 0; j <= bl; j++) prev[j] = j;

  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= bl; j++) prev[j] = curr[j];
  }
  return prev[bl];
}

function expandTokenWithSynonyms(
  token: string,
  customSynonyms: SearchSynonymEntry[],
): string[] {
  const expanded = new Set<string>([token]);
  const allGroups: string[][] = [
    ...DEFAULT_SYNONYM_GROUPS,
    ...customSynonyms.map((entry) => [
      entry.keyword,
      ...entry.matches,
    ]),
  ];

  for (const group of allGroups) {
    const normalizedGroup = group.map(normalizeText).filter(Boolean);
    const matchesGroup = normalizedGroup.some(
      (term) =>
        term === token ||
        (token.length >= 3 && (term.includes(token) || token.includes(term))) ||
        (token.length >= 4 && editDistance(token, term) <= 1),
    );
    if (matchesGroup) {
      normalizedGroup.forEach((term) => expanded.add(term));
    }
  }
  return Array.from(expanded);
}

export function scoreProductMatch(
  product: Product,
  rawQuery: string,
  customSynonyms: SearchSynonymEntry[] = [],
): number {
  const cleanQuery = normalizeText(rawQuery);
  if (!cleanQuery) return 1;

  const haystack = normalizeText(
    [
      product.name,
      product.categoryLabel,
      product.subCategory,
      product.shortDescription,
      product.fabric,
      product.englishKeywords,
      product.sellerName || '',
      product.featuredTag || '',
      product.ageGroup || '',
    ].join(' '),
  );
  const titleNorm = normalizeText(product.name);
  const hayWords = haystack.split(' ').filter((w) => w.length >= 2);

  // Direct exact phrase match gets highest score
  if (titleNorm.includes(cleanQuery)) return 100;
  if (haystack.includes(cleanQuery)) return 80;

  const tokens = cleanQuery.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return haystack.includes(cleanQuery) ? 50 : 0;

  let totalScore = 0;
  let matchedTokenCount = 0;

  for (const token of tokens) {
    const variants = expandTokenWithSynonyms(token, customSynonyms);
    let bestTokenScore = 0;

    for (const v of variants) {
      const isOriginal = v === token;
      if (titleNorm.includes(v)) {
        bestTokenScore = Math.max(bestTokenScore, isOriginal ? 45 : 32);
      } else if (haystack.includes(v)) {
        bestTokenScore = Math.max(bestTokenScore, isOriginal ? 30 : 22);
      } else if (v.length >= 4) {
        // Typo-tolerant word check
        for (const hw of hayWords) {
          if (Math.abs(hw.length - v.length) <= 1 && editDistance(v, hw) <= 1) {
            bestTokenScore = Math.max(bestTokenScore, isOriginal ? 20 : 14);
            break;
          }
        }
      }
    }

    if (bestTokenScore > 0) {
      matchedTokenCount += 1;
      totalScore += bestTokenScore;
    }
  }

  // Require all tokens to match for multi-word queries, or strong single match
  if (tokens.length >= 2 && matchedTokenCount < Math.ceil(tokens.length * 0.6)) {
    return 0;
  }
  return matchedTokenCount > 0 ? totalScore : 0;
}

export function smartFilterProducts(
  products: Product[],
  rawQuery: string,
  customSynonyms: SearchSynonymEntry[] = [],
): Product[] {
  const cleanQuery = normalizeText(rawQuery);
  if (!cleanQuery) return products;

  const scored: { product: Product; score: number }[] = [];
  for (const product of products) {
    const score = scoreProductMatch(product, cleanQuery, customSynonyms);
    if (score > 0) {
      scored.push({ product, score });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((item) => item.product);
}
