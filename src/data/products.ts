import type {
  CategoryKey,
  Product,
  StoreDesignSettings,
} from '../types/store.ts';

export const HERO_IMAGE = '/src/assets/images/hero_mallika_editorial_1795259357572.jpg';

export const DEFAULT_DESIGN_SETTINGS: StoreDesignSettings = {
  storeName: 'Mallika Fashion House',
  storeAddress: 'House 24, Road 11, Banani, Dhaka-1213',
  storePhone: '+880 1711-004455 (10:00 AM – 9:00 PM)',
  storeEmail: 'concierge@mallikafashion.com',
  whatsappNumber: '+880 1711-004455',
  heroEyebrow: 'Mallika Atelier · Heritage Couture Collection',
  heroTitle: 'Handwoven Dhakai Heritage & Contemporary Tailoring',
  heroSubtitle:
    'Hand-loomed Dhakai Jamdani sarees, artisan-embroidered three-piece sets, breathable organic cotton tees, tailored Panjabis, muslin ornas, and combed cotton bedsheets—crafted with quiet precision.',
  heroImage: HERO_IMAGE,
  accentColor: '#7A1C32',
  canvasColor: '#F3ECE1',
  surfaceColor: '#E7DCC8',
  cardRadius: 'balanced',
  gridColumns: 3,
  cardImageRatio: '4:3',
  bannerEnabled: true,
  bannerMessages: [
    'Mallika Fashion House · New Heritage Jamdani & Festive Couture Edit Live Now',
    'Complimentary Nationwide Home Delivery on All Orders Over ৳ 2,500',
    '100% Authentic Handloom, Muslin & Combed Cotton · 7-Day Easy Exchange',
  ],
  bannerSpeed: 'normal',
  runwayEnabled: true,
  runwayMessages: [
    'Dhakai Jamdani Loom',
    '84-Count Pure Muslin',
    'Artisan Woodblock Indigo',
    '300TC Combed Cotton',
    'Hand-Embroidered Panjabi',
  ],
  runwaySpeed: 'normal',
  seoTitle: 'Mallika Fashion House – Couture & Heritage Apparel',
  seoDescription:
    'Shop handwoven Dhakai Jamdani sarees, embroidered 3-piece sets, Panjabis, cotton tees, muslin ornas, and cotton bedsheets at Mallika Fashion House.',
  seoKeywords:
    'Mallika Fashion House, মল্লিকা ফ্যাশন হাউস, Maillka Fashion House, Dhakai Jamdani saree, three piece Bangladesh, Panjabi, muslin orna, cotton bedsheet, boutique Dhaka',
  googleSiteVerification: '',
  googleVerificationFile: '',
};

export const THEME_PRESETS: {
  name: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
}[] = [
  {
    name: 'Royal Champagne & Burgundy (Default)',
    accentColor: '#7A1C32',
    canvasColor: '#F3ECE1',
    surfaceColor: '#E7DCC8',
  },
  {
    name: 'Obsidian Night & Antique Gold (Dark Luxury)',
    accentColor: '#C59B49',
    canvasColor: '#141210',
    surfaceColor: '#1E1A16',
  },
  {
    name: 'Midnight Emerald & Burnished Gold',
    accentColor: '#C9A45C',
    canvasColor: '#0F1C18',
    surfaceColor: '#172823',
  },
  {
    name: 'Antique Bronze & Warm Sandstone',
    accentColor: '#854D0E',
    canvasColor: '#EFE6D8',
    surfaceColor: '#E2D4BF',
  },
  {
    name: 'Satin Pearl & Royal Indigo',
    accentColor: '#1E3A5F',
    canvasColor: '#EAEFF5',
    surfaceColor: '#DCE4EE',
  },
  {
    name: 'Velvet Rose & Atelier Linen',
    accentColor: '#6D2849',
    canvasColor: '#F4EAEB',
    surfaceColor: '#E9D9DC',
  },
];

export const AVAILABLE_STUDIO_IMAGES: { label: string; url: string }[] = [
  { label: 'Atelier Editorial Showcase', url: HERO_IMAGE },
  {
    label: 'Dhakai Jamdani Saree',
    url: '/src/assets/images/product_jamdani_saree_1795259358146.jpg',
  },
  {
    label: 'Embroidered Cotton 3-Piece',
    url: '/src/assets/images/product_cotton_threepiece_1795259358627.jpg',
  },
  {
    label: 'Heavyweight Cotton T-Shirt',
    url: '/src/assets/images/product_cotton_tshirt_1795259359707.jpg',
  },
  {
    label: 'Three-Quarter Cargo Pant',
    url: '/src/assets/images/product_three_quarter_pant_1795259359105.jpg',
  },
  {
    label: 'Handloom Cotton Panjabi',
    url: '/src/assets/images/product_mens_panjabi_1795259359636.jpg',
  },
  {
    label: 'Indigo Block-Print Kurti',
    url: '/src/assets/images/product_womens_kurti_1795259362137.jpg',
  },
  {
    label: 'Hand-Painted Muslin Orna',
    url: '/src/assets/images/product_muslin_orna_1795259361691.jpg',
  },
  {
    label: 'Terracotta Cotton Bedsheet',
    url: '/src/assets/images/product_cotton_bedsheet_1795259362827.jpg',
  },
];

export const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'all', label: 'All Pieces' },
  { key: 'saree-threepiece', label: 'Saree & 3-Piece' },
  { key: 'tshirt-pant', label: 'T-Shirts & Pants' },
  { key: 'apparel-orna', label: 'Apparel & Orna' },
  { key: 'bedsheet', label: 'Bedsheets' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'mfh-jamdani-01',
    name: 'Dhakai Jamdani Saree — Crimson & Gold',
    englishKeywords: 'jamdani saree maroon gold traditional wedding festive',
    category: 'saree-threepiece',
    categoryLabel: 'Saree & 3-Piece',
    subCategory: 'Heritage Saree',
    price: 4850,
    originalPrice: 5400,
    image: '/src/assets/images/product_jamdani_saree_1795259358146.jpg',
    shortDescription:
      'Hand-loomed half-silk and 84-count cotton Jamdani finished with intricate gold zari borders.',
    description:
      'Masterfully handwoven by heritage weavers in Rupganj, this signature Dhakai Jamdani saree features delicate gold zari kalka and floral motifs across a deep crimson body. Effortlessly regal for weddings, receptions, and festive evenings. Includes a matching 12-cubit drape with unstitched blouse fabric.',
    fabric: 'Half-Silk & 84-Count Combed Cotton',
    careNote: 'Dry clean on first wash; dry gently in shade away from direct sunlight.',
    sizes: ['12 Haat (With Blouse Piece)'],
    colors: [
      { name: 'Deep Crimson', hex: '#7A1C24' },
      { name: 'Antique Gold', hex: '#B48A3E' },
    ],
    stockStatus: 'In Stock',
    featuredTag: 'Handwoven',
    published: true,
    sortOrder: 1,
  },
  {
    id: 'mfh-threepiece-01',
    name: 'Artisan Embroidered Cotton 3-Piece — Sage Mist',
    englishKeywords: 'three piece salwar kameez cotton embroidered green eid casual',
    category: 'saree-threepiece',
    categoryLabel: 'Saree & 3-Piece',
    subCategory: '3-Piece Ensemble',
    price: 2290,
    image: '/src/assets/images/product_cotton_threepiece_1795259358627.jpg',
    shortDescription:
      'Breathable 100% combed cotton ensemble with tonal needlework and woodblock-printed dupatta.',
    description:
      'Tailored from ultra-breathable 100% combed voile cotton designed for warm climates. Detailed with fine thread embroidery along the neckline and cuffs, paired with a generous 2.5-yard block-printed cotton dupatta and coordinated salwar fabric.',
    fabric: '100% Premium Voile & Lawn Cotton',
    careNote: 'Hand wash separately in cold water with mild detergent.',
    sizes: ['Unstitched (Free Size)', 'M (Ready)', 'L (Ready)', 'XL (Ready)'],
    colors: [
      { name: 'Sage Mist', hex: '#7D927D' },
      { name: 'Atelier Ivory', hex: '#EAE5D9' },
    ],
    stockStatus: 'In Stock',
    featuredTag: 'New Arrival',
    published: true,
    sortOrder: 2,
  },
  {
    id: 'mfh-tshirt-01',
    name: 'Heavyweight Organic Cotton Atelier Tee',
    englishKeywords: 't-shirt tshirt cotton men unisex casual charcoal olive',
    category: 'tshirt-pant',
    categoryLabel: 'T-Shirts & Pants',
    subCategory: 'T-Shirt',
    price: 680,
    originalPrice: 790,
    image: '/src/assets/images/product_cotton_tshirt_1795259359707.jpg',
    shortDescription:
      '200 GSM ring-spun organic cotton tee engineered for an elevated everyday silhouette.',
    description:
      'Crafted for year-round comfort from 200 GSM combed ring-spun cotton jersey. Features a structured high-recovery ribbed collar, bio-washed softness, and colorfast pigment dye that retains its drape wash after wash.',
    fabric: '100% Combed Organic Cotton (200 GSM)',
    careNote: 'Machine or hand wash cold with similar colors.',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    colors: [
      { name: 'Charcoal Slate', hex: '#44464A' },
      { name: 'Olive Moss', hex: '#6B7458' },
      { name: 'Warm Chalk', hex: '#F3EFE6' },
    ],
    stockStatus: 'In Stock',
    featuredTag: 'Bestseller',
    published: true,
    sortOrder: 3,
  },
  {
    id: 'mfh-pant-01',
    name: 'Stretch Twill Three-Quarter Utility Pant',
    englishKeywords: 'three quarter pant 3/4 pants cargo shorts khaki cotton men casual',
    category: 'tshirt-pant',
    categoryLabel: 'T-Shirts & Pants',
    subCategory: 'Three-Quarter Pant',
    price: 950,
    image: '/src/assets/images/product_three_quarter_pant_1795259359105.jpg',
    shortDescription:
      'Breathable cotton stretch twill cut below the knee with tailored 6-pocket utility.',
    description:
      'Built for travel, weekend walks, and relaxed styling in crisp cotton stretch twill. Finished with reinforced seams, buttoned cargo pockets, and a comfortable articulated waistband.',
    fabric: '98% Cotton Twill, 2% Elastane',
    careNote: 'Wash inside out; warm steam iron if needed.',
    sizes: ['30 (M)', '32 (L)', '34 (XL)', '36 (XXL)'],
    colors: [
      { name: 'Sand Khaki', hex: '#B49B74' },
      { name: 'Deep Navy', hex: '#243046' },
    ],
    stockStatus: 'In Stock',
    published: true,
    sortOrder: 4,
  },
  {
    id: 'mfh-panjabi-01',
    name: "Men's Handloom Khadi Embroidered Panjabi",
    englishKeywords: 'panjabi kurta mens wear eid wedding ivory white cotton',
    category: 'apparel-orna',
    categoryLabel: 'Apparel & Orna',
    subCategory: "Men's Wear",
    price: 1850,
    image: '/src/assets/images/product_mens_panjabi_1795259359636.jpg',
    shortDescription:
      'Mandarin-collar handloom Panjabi accented with subtle tonal placket embroidery.',
    description:
      'Designed for Eid mornings, family gatherings, and formal occasions in airy handloom khadi-cotton. The clean ivory weave pairs fine minimalist placket embroidery with an effortless tailored cut.',
    fabric: '100% Handloom Khadi Cotton',
    careNote: 'Gentle hand wash or dry clean recommended.',
    sizes: ['38 (S)', '40 (M)', '42 (L)', '44 (XL)'],
    colors: [
      { name: 'Ivory Cream', hex: '#F2EDE1' },
      { name: 'Desert Sand', hex: '#D8CCB8' },
    ],
    stockStatus: 'In Stock',
    featuredTag: 'Festive Edit',
    published: true,
    sortOrder: 5,
  },
  {
    id: 'mfh-kurti-01',
    name: "Women's Indigo Woodblock Artisan Kurti",
    englishKeywords: 'kurti womens wear indigo blue block print office casual',
    category: 'apparel-orna',
    categoryLabel: 'Apparel & Orna',
    subCategory: "Women's Wear",
    price: 1350,
    image: '/src/assets/images/product_womens_kurti_1795259362137.jpg',
    shortDescription:
      'Natural indigo hand-block print crafted on soft cotton-muslin with tassel accents.',
    description:
      'An understated silhouette tailored for office wear, university days, and daytime gatherings. Hand-stamped with carved wooden blocks on a breathable cotton-muslin blend.',
    fabric: 'Cotton-Muslin Blend',
    careNote: 'Wash separately in cold water for the first wash.',
    sizes: ['36 (S)', '38 (M)', '40 (L)', '42 (XL)', '44 (XXL)'],
    colors: [
      { name: 'Indigo Blue', hex: '#2B4C73' },
      { name: 'Charcoal Ink', hex: '#2A2927' },
    ],
    stockStatus: 'In Stock',
    published: true,
    sortOrder: 6,
  },
  {
    id: 'mfh-orna-01',
    name: 'Hand-Painted Blush Muslin Orna',
    englishKeywords: 'orna dupatta scarf muslin hand painted floral blush pink',
    category: 'apparel-orna',
    categoryLabel: 'Apparel & Orna',
    subCategory: 'Muslin Orna',
    price: 890,
    image: '/src/assets/images/product_muslin_orna_1795259361691.jpg',
    shortDescription:
      'Featherlight translucent half-silk muslin featuring botanical brushwork and gold weave borders.',
    description:
      'Drape any solid kurti or three-piece ensemble in soft blush rose elegance. Each muslin orna is hand-painted with delicate botanical strokes and finished with hand-knotted tassels.',
    fabric: 'Half-Silk Muslin',
    careNote: 'Dry clean only or ultra-gentle cold soak.',
    sizes: ['2.5 Yards (Standard)'],
    colors: [
      { name: 'Blush Rose', hex: '#E6C3BE' },
      { name: 'Soft Ivory', hex: '#F4EFE8' },
    ],
    stockStatus: 'In Stock',
    published: true,
    sortOrder: 7,
  },
  {
    id: 'mfh-bedsheet-01',
    name: 'Terracotta Botanical King Bedsheet Set',
    englishKeywords: 'bedsheet cotton king size terracotta floral pillow cover home',
    category: 'bedsheet',
    categoryLabel: 'Bedsheets',
    subCategory: 'King Size Bedsheet',
    price: 1650,
    originalPrice: 1850,
    image: '/src/assets/images/product_cotton_bedsheet_1795259362827.jpg',
    shortDescription:
      '300 thread-count 100% combed cotton king sheet with two coordinated pillow shams.',
    description:
      'Bring warm sanctuary calm to your bedroom with our 300 thread-count king bedsheet set (7.5 × 8.5 ft). Engineered from long-staple combed cotton twill for lasting color vibrancy and crisp softness.',
    fabric: '100% Combed Cotton (300 Thread Count)',
    careNote: 'Machine wash warm; avoid harsh chlorine bleach.',
    sizes: ['King (7.5 × 8.5 ft) + 2 Pillow Covers', 'Semi-Double (7 × 8 ft)'],
    colors: [
      { name: 'Terracotta Cream', hex: '#BC7B6A' },
      { name: 'Sage Botanical', hex: '#889B87' },
    ],
    stockStatus: 'In Stock',
    featuredTag: 'Home Sanctuary',
    published: true,
    sortOrder: 8,
  },
  {
    id: 'mfh-saree-02',
    name: 'Tangail Handloom Cotton Everyday Saree',
    englishKeywords: 'cotton saree tant casual office wear daily bengali saree',
    category: 'saree-threepiece',
    categoryLabel: 'Saree & 3-Piece',
    subCategory: 'Cotton Saree',
    price: 1580,
    image: '/src/assets/images/hero_mallika_editorial_1795259357572.jpg',
    shortDescription:
      'Airy Tangail handloom cotton in warm off-white framed by timeless burgundy borders.',
    description:
      'Woven on traditional Tangail pit looms for crisp drape and effortless all-day breathability. Ideal for studio, office, and refined daytime celebrations.',
    fabric: '100% Tangail Handloom Cotton',
    careNote: 'Soak briefly in salted cold water before first wash to lock dye.',
    sizes: ['12 Haat (Standard)'],
    colors: [{ name: 'Off-White & Burgundy', hex: '#881337' }],
    stockStatus: 'In Stock',
    published: true,
    sortOrder: 9,
  },
  {
    id: 'mfh-tshirt-02',
    name: 'Relaxed Fit Everyday Cotton Tee Duo',
    englishKeywords: 'olive t-shirt daily wear pack cotton casual summer',
    category: 'tshirt-pant',
    categoryLabel: 'T-Shirts & Pants',
    subCategory: 'T-Shirt',
    price: 1250,
    image: '/src/assets/images/product_cotton_tshirt_1795259359707.jpg',
    shortDescription:
      'Curated two-piece pack pairing Charcoal Slate and Olive Moss enzyme-washed cotton tees.',
    description:
      'An effortless wardrobe foundation offering two soft-washed single-jersey organic cotton tees—one in Charcoal Slate and one in Olive Moss.',
    fabric: '100% Organic Single-Jersey Cotton',
    careNote: 'Machine wash cold; tumble dry low.',
    sizes: ['M', 'L', 'XL', 'XXL'],
    colors: [{ name: 'Charcoal + Olive Pack', hex: '#565F4F' }],
    stockStatus: 'In Stock',
    published: true,
    sortOrder: 10,
  },
];

export interface QuizSeedInput {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  rewardTitle: string;
  couponCode: string;
  discountType: 'fixed' | 'percent';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  sortOrder: number;
}

export const DEFAULT_QUIZ_SEEDS: QuizSeedInput[] = [
  {
    id: 'quiz-jamdani-heritage',
    question:
      'Which traditional Bangladeshi handloom textile earned UNESCO Intangible Cultural Heritage recognition?',
    options: ['Dhakai Jamdani', 'Silk Georgette', 'Synthetic Crepe', 'Velvet'],
    correctOptionIndex: 0,
    rewardTitle: 'Heritage Reward: ৳ 150 Off',
    couponCode: 'JAMDANI150',
    discountType: 'fixed',
    discountValue: 150,
    minOrderAmount: 1500,
    active: true,
    sortOrder: 1,
  },
  {
    id: 'quiz-cotton-comfort',
    question:
      'Which natural fabric weave delivers maximum breathability and all-day comfort in warm weather?',
    options: [
      '100% Polyester',
      '100% Combed Cotton & Handloom',
      'Nylon Blend',
      'Heavy Satin',
    ],
    correctOptionIndex: 1,
    rewardTitle: 'Cotton Connoisseur: 10% Off',
    couponCode: 'COTTON10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 1000,
    active: true,
    sortOrder: 2,
  },
  {
    id: 'quiz-free-delivery',
    question:
      'What minimum order amount unlocks complimentary nationwide home delivery at Mallika Fashion House?',
    options: ['৳ 1,000', '৳ 5,000', '৳ 2,500', '৳ 10,000'],
    correctOptionIndex: 2,
    rewardTitle: 'Atelier VIP Coupon: ৳ 200 Off',
    couponCode: 'MALLIKA200',
    discountType: 'fixed',
    discountValue: 200,
    minOrderAmount: 2000,
    active: true,
    sortOrder: 3,
  },
];

const BENGALI_CHAR_REGEX = /[\u0980-\u09FF]/;

export function containsBengaliScript(text: string | undefined | null): boolean {
  if (!text) return false;
  return BENGALI_CHAR_REGEX.test(text);
}

export const PRODUCT_BY_ID_MAP = new Map(PRODUCTS.map((p) => [p.id, p]));
export const QUIZ_BY_ID_MAP = new Map(DEFAULT_QUIZ_SEEDS.map((q) => [q.id, q]));

export function formatBDT(amount: number, langCode = 'en'): string {
  const locale = langCode === 'bn' ? 'bn-BD' : 'en-US';
  return `৳ ${amount.toLocaleString(locale)}`;
}

export function formatCount(value: number, langCode = 'en'): string {
  const locale = langCode === 'bn' ? 'bn-BD' : 'en-US';
  return value.toLocaleString(locale);
}
