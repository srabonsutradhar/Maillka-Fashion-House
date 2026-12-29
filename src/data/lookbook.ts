// Client-only dressed doll lookbook presets (imports bundled studio .jpg assets).
// Do NOT import this file from server.ts or shared modules executed by tsx.
import dollJamdaniSaree from '../assets/images/doll_jamdani_saree_1798536780637.jpg';
import dollSageThreePiece from '../assets/images/doll_sage_threepiece_v2_1798536797357.jpg';
import dollCottonTee from '../assets/images/doll_cotton_tee_1798536782441.jpg';
import dollMensPanjabi from '../assets/images/doll_mens_panjabi_v2_1798536797442.jpg';
import dollKidsPanjabi from '../assets/images/doll_kids_panjabi_v2_1798536798976.jpg';
import dollKidsFrock from '../assets/images/doll_kids_frock_1798536784153.jpg';
import type { LookbookDollItem } from '../types/store';

export interface DollPresetMeta {
  id: string;
  token: string;
  labelEn: string;
  labelBn: string;
  image: string;
  accentHex: string;
  defaultProductId: string;
  fallbackCategory: string;
}

export const BUILT_IN_DOLL_PRESETS: DollPresetMeta[] = [
  {
    id: 'jamdani',
    token: '/dolls/jamdani',
    labelEn: 'Jamdani Saree',
    labelBn: 'জামদানি শাড়ি',
    image: dollJamdaniSaree,
    accentHex: '#9F1239',
    defaultProductId: 'mfh-jamdani-01',
    fallbackCategory: 'saree-threepiece',
  },
  {
    id: 'threepiece',
    token: '/dolls/threepiece',
    labelEn: 'Embroidered 3-Piece',
    labelBn: 'এমব্রয়ডারি থ্রি-পিস',
    image: dollSageThreePiece,
    accentHex: '#4D7C5D',
    defaultProductId: 'mfh-threepiece-01',
    fallbackCategory: 'saree-threepiece',
  },
  {
    id: 'tshirt',
    token: '/dolls/tshirt',
    labelEn: 'Cotton Tee & Pant',
    labelBn: 'কটন টি-শার্ট ও প্যান্ট',
    image: dollCottonTee,
    accentHex: '#6B7458',
    defaultProductId: 'mfh-tshirt-01',
    fallbackCategory: 'tshirt-pant',
  },
  {
    id: 'panjabi',
    token: '/dolls/panjabi',
    labelEn: "Men's Panjabi",
    labelBn: 'ছেলেদের পাঞ্জাবি',
    image: dollMensPanjabi,
    accentHex: '#B48A3E',
    defaultProductId: 'mfh-panjabi-01',
    fallbackCategory: 'apparel-orna',
  },
  {
    id: 'kids-panjabi',
    token: '/dolls/kids-panjabi',
    labelEn: 'Kids Panjabi',
    labelBn: 'শিশুদের পাঞ্জাবি',
    image: dollKidsPanjabi,
    accentHex: '#C25934',
    defaultProductId: 'mfh-kids-panjabi-01',
    fallbackCategory: 'kids',
  },
  {
    id: 'kids-frock',
    token: '/dolls/kids-frock',
    labelEn: 'Baby Floral Frock',
    labelBn: 'বেবি ফ্লোরাল ফ্রক',
    image: dollKidsFrock,
    accentHex: '#BE6C7C',
    defaultProductId: 'mfh-kids-frock-01',
    fallbackCategory: 'kids',
  },
];

const PRESET_BY_TOKEN = new Map<string, DollPresetMeta>(
  BUILT_IN_DOLL_PRESETS.map((p) => [p.token, p]),
);

export const DEFAULT_LOOKBOOK_ITEMS: LookbookDollItem[] = BUILT_IN_DOLL_PRESETS.map(
  (preset) => ({
    id: preset.id,
    productId: preset.defaultProductId,
    labelEn: preset.labelEn,
    labelBn: preset.labelBn,
    dollImage: preset.token,
    accentColor: preset.accentHex,
    enabled: true,
  }),
);

export const DEFAULT_LOOKBOOK_TITLE_EN = 'Outfit Lookbook Showcase';
export const DEFAULT_LOOKBOOK_TITLE_BN = 'পোশাক পরা পুতুল লুকবুক';
export const DEFAULT_LOOKBOOK_SUBTITLE_EN =
  'Drag to rotate · Click any dressed figure to switch colors, sizes, or view the real photo';
export const DEFAULT_LOOKBOOK_SUBTITLE_BN =
  'ড্র্যাগ করে ঘোরান · যেকোনো পুতুলে ক্লিক করে রঙ, সাইজ ও আসল পোশাকের ছবি দেখুন';

export function resolveLookbookImage(imageUrl: string, fallbackId?: string): string {
  const trimmed = (imageUrl || '').trim();
  const preset = PRESET_BY_TOKEN.get(trimmed);
  if (preset) return preset.image;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
    if (trimmed.startsWith('/dolls/')) {
      const byId = BUILT_IN_DOLL_PRESETS.find((p) => p.id === fallbackId);
      return byId?.image || BUILT_IN_DOLL_PRESETS[0].image;
    }
    return trimmed;
  }
  const byId = BUILT_IN_DOLL_PRESETS.find((p) => p.id === fallbackId);
  return byId?.image || BUILT_IN_DOLL_PRESETS[0].image;
}

export function getPresetByToken(token: string): DollPresetMeta | undefined {
  return PRESET_BY_TOKEN.get((token || '').trim());
}
