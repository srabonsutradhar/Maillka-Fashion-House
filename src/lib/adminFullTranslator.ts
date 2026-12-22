import { useEffect, useRef, useState, type RefObject } from 'react';
import { translateStringsBatch } from './i18n';
import type { AdminLang } from './adminI18n';

// =========================================================
// অ্যাডমিন প্যানেলের সম্পূর্ণ বাংলা ↔ English অটো অনুবাদ ইঞ্জিন
// সব ট্যাব, বাটন, লেবেল, স্ট্যাটাস, প্লেসহোল্ডার, টুলটিপ ও সংখ্যা অনুবাদ করে
// =========================================================

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;

// বাংলা সংখ্যা → ইংরেজি সংখ্যা
export function bnToEnDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)));
}

// ইংরেজি সংখ্যা → বাংলা সংখ্যা (ইমেইল/URL/আইডি বাদে সাধারণ UI টেক্সটে)
export function enToBnDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

// দ্রুত অনুবাদের জন্য স্থায়ী বাংলা → ইংরেজি ডিকশনারি
const BN_TO_EN_DICT: Record<string, string> = {
  'নতুন অর্ডার': 'New Order',
  প্রসেসিং: 'Processing',
  'রেডি টু শিপ': 'Ready to Ship',
  হোল্ড: 'On Hold',
  'ডেলিভারির পথে': 'In Transit',
  সম্পন্ন: 'Completed',
  বাতিল: 'Cancelled',
  রিটার্ন: 'Returned',
  'ক্যাশ অন ডেলিভারি': 'Cash on Delivery',
  'ঢাকার ভেতরে': 'Inside Dhaka',
  'ঢাকার বাইরে': 'Outside Dhaka',
  বিকাশ: 'bKash',
  নগদ: 'Nagad',
  রকেট: 'Rocket',
  ব্যাংক: 'Bank',
  'স্টকে আছে': 'In Stock',
  'সীমিত স্টক': 'Low Stock',
  'অল্প স্টক': 'Low Stock',
  'স্টক শেষ': 'Out of Stock',
  'সেভ করুন': 'Save',
  'সংরক্ষণ করুন': 'Save',
  'সেটিংস সংরক্ষণ করুন': 'Save Settings',
  'বাতিল করুন': 'Cancel',
  মুছুন: 'Delete',
  'মুছে ফেলুন': 'Delete',
  এডিট: 'Edit',
  সম্পাদনা: 'Edit',
  বন্ধ: 'Off',
  চালু: 'On',
  সক্রিয়: 'Active',
  নিষ্ক্রিয়: 'Inactive',
  অনুমোদিত: 'Approved',
  অপেক্ষমাণ: 'Pending',
  প্রত্যাখ্যাত: 'Rejected',
  'প্রকাশিত': 'Published',
  ড্রাফট: 'Draft',
  খসড়া: 'Draft',
  সব: 'All',
  সবগুলো: 'All',
  হ্যাঁ: 'Yes',
  না: 'No',
  'পরিশোধিত (লকড)': 'Paid (Locked)',
  'স্থায়ীভাবে লকড': 'Permanently Locked',
  'টাকা পাওয়ার যোগ্য': 'Ready for Payout',
  '৭ দিনের হোল্ডে': 'Holding (7 Days)',
  'লক / অভিযোগ': 'Disputed (Locked)',
  'ডেলিভারির অপেক্ষায়': 'Awaiting Delivery',
  'ডিসপিউট লক': 'Dispute Lock',
  'লক খুলুন': 'Unlock',
  'অর্ডার লক করুন': 'Confirm Lock',
  'CSV ডাউনলোড': 'Export CSV',
  'ব্লক করুন': 'Block',
  'ডাউনলোড': 'Download',
  'প্রিন্ট': 'Print',
  'প্রিন্ট করুন': 'Print',
  'খুঁজুন': 'Search',
  'আজকের অর্ডার': "Today's Orders",
  'আজকের বিক্রি': "Today's Sales",
  'এই মাসের বিক্রি': 'Monthly Sales',
  'মোট অর্ডার': 'Total Orders',
  'মোট বিক্রি': 'Total Sales',
  'মোট ভিজিটর': 'Total Visitors',
  'মোট পণ্য': 'Total Products',
  'কনফার্মেশনের অপেক্ষায়': 'Awaiting Confirmation',
  'অসম্পূর্ণ অর্ডার': 'Incomplete Orders',
  'কম স্টক': 'Low Stock',
  'লাভ-ক্ষতি': 'Profit & Loss',
  'সারাংশ ড্যাশবোর্ড': 'Overview Dashboard',
  'অর্ডার ম্যানেজমেন্ট': 'Order Management',
  'নোট ও রিমাইন্ডার': 'Notes & Reminders',
  'নতুন নোট': 'New Note',
  'পরে কানেক্ট করতে হবে': 'Pending Connection',
  'কাজের তালিকা': 'To-Do List',
  'সাধারণ নোট': 'General Note',
  'ড্রাফট সেভ': 'Save Draft',
  'লাইভ পাবলিশ': 'Publish Live',
  'লাইভ পাবলিশ করুন': 'Publish Live',
  'পাবলিশ হচ্ছে...': 'Publishing...',
  'সংরক্ষণ হচ্ছে...': 'Saving...',
  'সেভ হচ্ছে...': 'Saving...',
  'অপেক্ষা করুন...': 'Please wait...',
  'ডিফল্টে রিসেট': 'Reset to Defaults',
  'সফল হয়েছে': 'Completed successfully',
  'ব্যর্থ': 'Failed',
};

// দ্রুত অনুবাদের জন্য স্থায়ী ইংরেজি → বাংলা ডিকশনারি
const EN_TO_BN_DICT: Record<string, string> = {
  'Ready to Ship': 'পাঠানোর জন্য প্রস্তুত',
  'In Stock': 'স্টকে আছে',
  'Low Stock': 'সীমিত স্টক',
  'Out of Stock': 'স্টক শেষ',
  Published: 'প্রকাশিত',
  Draft: 'খসড়া',
  Active: 'সক্রিয়',
  Inactive: 'নিষ্ক্রিয়',
  Approved: 'অনুমোদিত',
  Pending: 'অপেক্ষমাণ',
  Rejected: 'প্রত্যাখ্যাত',
  Paid: 'পরিশোধিত',
  Unpaid: 'অপরিশোধিত',
  Disputed: 'অভিযোগে লকড',
  Holding: '৭ দিনের হোল্ডে',
  'Awaiting Delivery': 'ডেলিভারির অপেক্ষায়',
  'Ready for Payout': 'টাকা পাওয়ার যোগ্য',
  'Cash on Delivery': 'ক্যাশ অন ডেলিভারি',
  bKash: 'বিকাশ',
  Nagad: 'নগদ',
  Rocket: 'রকেট',
  Bank: 'ব্যাংক',
  'Bank Transfer': 'ব্যাংক ট্রান্সফার',
  'Export CSV': 'সিএসভি ডাউনলোড',
  'Download JSON': 'জেএসওএন ডাউনলোড',
  'Save Draft': 'খসড়া সংরক্ষণ',
  'Publish Live': 'লাইভ প্রকাশ করুন',
  Save: 'সংরক্ষণ',
  Cancel: 'বাতিল',
  Delete: 'মুছুন',
  Edit: 'সম্পাদনা',
  Close: 'বন্ধ করুন',
  Search: 'খুঁজুন',
  Filter: 'ফিল্টার',
  All: 'সবগুলো',
  Print: 'প্রিন্ট',
  Download: 'ডাউনলোড',
  Upload: 'আপলোড',
  Copy: 'কপি',
  Copied: 'কপি হয়েছে',
  Reset: 'রিসেট',
  Unlock: 'লক খুলুন',
  Lock: 'লক',
  'Dispute Lock': 'অভিযোগ লক',
  'Administrator': 'প্রধান অ্যাডমিনিস্ট্রেটর',
  Admin: 'অ্যাডমিন',
  Moderator: 'মডারেটর',
  'Customer CRM': 'ক্রেতা তালিকা',
  'Cash Memo': 'ক্যাশ মেমো',
  'Monthly Report': 'মাসিক প্রতিবেদন',
  Dashboard: 'ড্যাশবোর্ড',
  Orders: 'অর্ডারসমূহ',
  Products: 'পণ্যসমূহ',
  Sellers: 'সেলারসমূহ',
  Customers: 'ক্রেতাসমূহ',
  Reviews: 'রিভিউসমূহ',
  Settings: 'সেটিংস',
  Backup: 'ব্যাকআপ',
  Notes: 'নোটসমূহ',
  Analytics: 'বিশ্লেষণ',
  Total: 'মোট',
  Subtotal: 'উপমোট',
  Discount: 'ছাড়',
  Delivery: 'ডেলিভারি',
  Commission: 'কমিশন',
  Profit: 'লাভ',
  Expense: 'খরচ',
  Revenue: 'আয়',
  Quantity: 'পরিমাণ',
  Price: 'মূল্য',
  Status: 'অবস্থা',
  Date: 'তারিখ',
  Phone: 'ফোন',
  Address: 'ঠিকানা',
  Email: 'ইমেইল',
  Name: 'নাম',
  Action: 'কার্যক্রম',
  Actions: 'কার্যক্রম',
  Details: 'বিস্তারিত',
  Description: 'বিবরণ',
  Category: 'বিভাগ',
  Image: 'ছবি',
  Images: 'ছবিসমূহ',
  Tracking: 'ট্র্যাকিং',
  Courier: 'কুরিয়ার',
  Featured: 'বিশেষ পণ্য',
  'Flash Deal': 'ফ্ল্যাশ অফার',
  'Flash Sale': 'ফ্ল্যাশ সেল',
  Verified: 'যাচাইকৃত',
  Enabled: 'চালু',
  Disabled: 'বন্ধ',
  Show: 'দেখান',
  Hide: 'লুকান',
  Yes: 'হ্যাঁ',
  No: 'না',
  Optional: 'ঐচ্ছিক',
  Required: 'আবশ্যক',
  None: 'কিছুই না',
  Empty: 'খালি',
  Loading: 'লোড হচ্ছে',
  Saving: 'সংরক্ষণ হচ্ছে',
  Syncing: 'সিঙ্ক হচ্ছে',
  'JSON Backup': 'জেএসওএন ব্যাকআপ',
  'PDF': 'পিডিএফ',
  'CSV': 'সিএসভি',
  'SEO': 'এসইও',
  'URL': 'লিঙ্ক',
  'WhatsApp': 'হোয়াটসঅ্যাপ',
  'Google': 'গুগল',
  'Facebook': 'ফেসবুক',
  'Telegram': 'টেলিগ্রাম',
  'Steadfast': 'স্টেডফাস্ট',
  'Seller Shop': 'সেলার শপ',
  'Official Store': 'অফিশিয়াল স্টোর',
};

const TR_CACHE_KEY_PREFIX = 'mfh_admin_tr_cache_v2_';
const memoryCache: Record<AdminLang, Map<string, string>> = {
  bn: new Map(),
  en: new Map(),
};

function loadCache(lang: AdminLang): Map<string, string> {
  const map = memoryCache[lang];
  if (map.size > 0) return map;
  try {
    const raw = window.localStorage.getItem(`${TR_CACHE_KEY_PREFIX}${lang}`);
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, string>;
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && v.trim()) map.set(k, v);
      }
    }
  } catch {
    // স্টোরেজ না থাকলে মেমরি ক্যাশ ব্যবহার হবে
  }
  return map;
}

let saveCacheTimer: number | null = null;
function schedulePersistCache(lang: AdminLang): void {
  if (saveCacheTimer !== null) window.clearTimeout(saveCacheTimer);
  saveCacheTimer = window.setTimeout(() => {
    try {
      const entries = Array.from(memoryCache[lang].entries()).slice(-1200);
      window.localStorage.setItem(
        `${TR_CACHE_KEY_PREFIX}${lang}`,
        JSON.stringify(Object.fromEntries(entries)),
      );
    } catch {
      // স্টোরেজ কোটা পূর্ণ হলে উপেক্ষা করবে
    }
  }, 800);
}

// যেগুলো অনুবাদ করা উচিত নয় (কোড, ইমেইল, URL, অর্ডার আইডি, হেক্স কালার, ফোন)
function shouldSkipString(trimmed: string): boolean {
  if (!trimmed || trimmed.length < 2) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^\/[a-z0-9?=&/_-]+$/i.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return true;
  if (/^[+\d\s\-().,:/%৳$]+$/.test(trimmed)) return true;
  if (/^(MFH|SF|PENDING|ORD|TXN|WH)[-_][A-Za-z0-9-]+$/i.test(trimmed)) return true;
  if (trimmed === 'Mallika Fashion House A to Z' || trimmed === 'Mallika Fashion House') return true;
  return false;
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'CODE' ||
    tag === 'PRE' ||
    tag === 'TEXTAREA' ||
    tag === 'SVG' ||
    tag === 'PATH'
  ) {
    return true;
  }
  if (el.closest('[data-no-translate], .font-mono, code, pre, svg')) {
    return true;
  }
  return false;
}

function instantLookup(text: string, targetLang: AdminLang): string | null {
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  const core = text.trim();
  if (!core) return null;

  const cache = loadCache(targetLang);
  const cached = cache.get(core);
  if (cached) return `${leading}${cached}${trailing}`;

  if (targetLang === 'en') {
    const exact = BN_TO_EN_DICT[core];
    if (exact) return `${leading}${exact}${trailing}`;
    // শুধু বাংলা সংখ্যা ও সাধারণ প্রতীক হলে সাথে সাথে কনভার্ট করা যায়
    if (/^[০-৯৳\s,.%\-+():/×–—#]+$/.test(core)) {
      return `${leading}${bnToEnDigits(core)}${trailing}`;
    }
    return null;
  }

  // targetLang === 'bn'
  const exactBn = EN_TO_BN_DICT[core];
  if (exactBn) return `${leading}${exactBn}${trailing}`;
  // বাংলা টেক্সট থাকলে সংখ্যা বাংলা করে দেখাই
  if (BENGALI_CHAR_RE.test(core)) {
    return text;
  }
  return null;
}

interface TextRecord {
  original: string;
  lastApplied: string;
  lastLang: AdminLang;
}

interface AttrRecord {
  original: string;
  lastApplied: string;
}

const ATTRS_TO_TRANSLATE = ['placeholder', 'title', 'aria-label'] as const;

export function useAdminDomTranslator(
  rootRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  adminLang: AdminLang,
): { isTranslating: boolean } {
  const [isTranslating, setIsTranslating] = useState(false);
  const textRecordsRef = useRef<WeakMap<Text, TextRecord>>(new WeakMap());
  const attrRecordsRef = useRef<WeakMap<Element, Map<string, AttrRecord>>>(new WeakMap());

  useEffect(() => {
    if (!isOpen) return;
    const root = rootRef.current;
    if (!root) return;

    const textRecords = textRecordsRef.current;
    const attrRecords = attrRecordsRef.current;
    const pendingStrings = new Set<string>();
    const pendingNodes = new Map<string, { type: 'text'; node: Text; raw: string }[]>();
    const pendingAttrs = new Map<string, { el: Element; attr: string; raw: string }[]>();
    const inflight = new Set<string>();
    let flushTimer: number | null = null;
    let isUnmounted = false;

    const enqueueRemote = (
      core: string,
      ref: { type: 'text'; node: Text; raw: string } | { type: 'attr'; el: Element; attr: string; raw: string },
    ) => {
      if (ref.type === 'text') {
        const list = pendingNodes.get(core) || [];
        list.push(ref);
        pendingNodes.set(core, list);
      } else {
        const list = pendingAttrs.get(core) || [];
        list.push({ el: ref.el, attr: ref.attr, raw: ref.raw });
        pendingAttrs.set(core, list);
      }
      if (!inflight.has(core)) {
        pendingStrings.add(core);
      }
      if (flushTimer !== null) window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(() => void flushBatch(), 120);
    };

    const flushBatch = async () => {
      if (isUnmounted || pendingStrings.size === 0) return;
      const batch = Array.from(pendingStrings).slice(0, 75);
      pendingStrings.clear();
      for (const s of batch) inflight.add(s);

      const payload: Record<string, string> = {};
      batch.forEach((s, i) => {
        payload[`k${i}`] = s;
      });

      setIsTranslating(true);
      try {
        const targetPrompt =
          adminLang === 'en'
            ? 'English (pure English, convert Bengali digits to 0-9)'
            : 'Bengali (Bangla script only, natural clear Bangla UI wording, convert numbers to Bengali digits ০-৯ where appropriate)';
        const translated = await translateStringsBatch(targetPrompt, payload);
        if (isUnmounted) return;
        const cache = loadCache(adminLang);

        batch.forEach((core, i) => {
          const rawResult = translated[`k${i}`];
          if (!rawResult || typeof rawResult !== 'string') return;
          const cleanResult =
            adminLang === 'en' ? bnToEnDigits(rawResult.trim()) : rawResult.trim();
          cache.set(core, cleanResult);

          const textTargets = pendingNodes.get(core);
          if (textTargets) {
            for (const target of textTargets) {
              const leading = target.raw.match(/^\s*/)?.[0] || '';
              const trailing = target.raw.match(/\s*$/)?.[0] || '';
              const nextVal = `${leading}${cleanResult}${trailing}`;
              if (target.node.isConnected) {
                target.node.data = nextVal;
                textRecords.set(target.node, {
                  original: target.raw,
                  lastApplied: nextVal,
                  lastLang: adminLang,
                });
              }
            }
            pendingNodes.delete(core);
          }

          const attrTargets = pendingAttrs.get(core);
          if (attrTargets) {
            for (const target of attrTargets) {
              const leading = target.raw.match(/^\s*/)?.[0] || '';
              const trailing = target.raw.match(/\s*$/)?.[0] || '';
              const nextVal = `${leading}${cleanResult}${trailing}`;
              if (target.el.isConnected) {
                target.el.setAttribute(target.attr, nextVal);
                let map = attrRecords.get(target.el);
                if (!map) {
                  map = new Map();
                  attrRecords.set(target.el, map);
                }
                map.set(target.attr, { original: target.raw, lastApplied: nextVal });
              }
            }
            pendingAttrs.delete(core);
          }
        });
        schedulePersistCache(adminLang);
      } catch {
        // অফলাইন বা সীমা অতিক্রম করলে ইনস্ট্যান্ট ডিকশনারি ফলাফল অক্ষুণ্ণ থাকবে
      } finally {
        for (const s of batch) inflight.delete(s);
        if (!isUnmounted && inflight.size === 0) setIsTranslating(false);
      }
    };

    const processTextNode = (node: Text) => {
      if (shouldSkipElement(node.parentElement)) return;
      const current = node.data;
      const existing = textRecords.get(node);
      const original =
        existing && current === existing.lastApplied ? existing.original : current;
      const core = original.trim();
      if (shouldSkipString(core)) return;

      if (adminLang === 'en') {
        const hasBn = BENGALI_CHAR_RE.test(core) || /[০-৯]/.test(core);
        if (!hasBn) {
          if (existing && current !== original) {
            node.data = original;
            textRecords.set(node, { original, lastApplied: original, lastLang: 'en' });
          }
          return;
        }
        const instant = instantLookup(original, 'en');
        if (instant !== null) {
          if (node.data !== instant) node.data = instant;
          textRecords.set(node, { original, lastApplied: instant, lastLang: 'en' });
          return;
        }
        // দ্রুত সংখ্যা বদলে রাখি, তারপর সার্ভার থেকে পূর্ণ ইংরেজি অনুবাদ বসাই
        const digitFallback = bnToEnDigits(original);
        if (digitFallback !== original && !BENGALI_CHAR_RE.test(digitFallback)) {
          node.data = digitFallback;
          textRecords.set(node, { original, lastApplied: digitFallback, lastLang: 'en' });
          return;
        }
        enqueueRemote(core, { type: 'text', node, raw: original });
      } else {
        // adminLang === 'bn': মূল বাংলা টেক্সট থাকলে অবিকৃত ফিরিয়ে দিই, ইংরেজি UI টেক্সট হলে বাংলা করি
        if (BENGALI_CHAR_RE.test(core)) {
          if (node.data !== original) node.data = original;
          textRecords.set(node, { original, lastApplied: original, lastLang: 'bn' });
          return;
        }
        if (!LATIN_WORD_RE.test(core)) {
          return;
        }
        const instantBn = instantLookup(original, 'bn');
        if (instantBn !== null) {
          if (node.data !== instantBn) node.data = instantBn;
          textRecords.set(node, { original, lastApplied: instantBn, lastLang: 'bn' });
          return;
        }
        // শুধু "EN / English / বাংলা" সুইচ বাটন বা সংক্ষিপ্ত টেকনিক্যাল টোকেন বাদে ইংরেজি বাংলায় অনুবাদ হবে
        if (/^(English|EN|PDF|CSV|JSON|API|SKU|SMS|OTP|COD|TxnID|ID|OK|FAQ|GA4|SEO|URL|bKash|Nagad|Rocket|Bank|Steadfast)$/i.test(core)) {
          return;
        }
        enqueueRemote(core, { type: 'text', node, raw: original });
      }
    };

    const processElementAttrs = (el: Element) => {
      if (el.closest('[data-no-translate]')) return;
      for (const attr of ATTRS_TO_TRANSLATE) {
        const current = el.getAttribute(attr);
        if (!current) continue;
        let map = attrRecords.get(el);
        const existing = map?.get(attr);
        const original =
          existing && current === existing.lastApplied ? existing.original : current;
        const core = original.trim();
        if (shouldSkipString(core)) continue;

        if (adminLang === 'en') {
          if (!BENGALI_CHAR_RE.test(core) && !/[০-৯]/.test(core)) continue;
          const instant = instantLookup(original, 'en');
          if (instant !== null) {
            if (current !== instant) el.setAttribute(attr, instant);
            if (!map) {
              map = new Map();
              attrRecords.set(el, map);
            }
            map.set(attr, { original, lastApplied: instant });
          } else {
            enqueueRemote(core, { type: 'attr', el, attr, raw: original });
          }
        } else {
          if (BENGALI_CHAR_RE.test(core)) {
            if (current !== original) el.setAttribute(attr, original);
            if (!map) {
              map = new Map();
              attrRecords.set(el, map);
            }
            map.set(attr, { original, lastApplied: original });
            continue;
          }
          if (!LATIN_WORD_RE.test(core)) continue;
          const instantBn = instantLookup(original, 'bn');
          if (instantBn !== null) {
            if (current !== instantBn) el.setAttribute(attr, instantBn);
            if (!map) {
              map = new Map();
              attrRecords.set(el, map);
            }
            map.set(attr, { original, lastApplied: instantBn });
          } else {
            enqueueRemote(core, { type: 'attr', el, attr, raw: original });
          }
        }
      }
    };

    const scanSubtree = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        processTextNode(node as Text);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as Element;
      if (shouldSkipElement(el)) return;
      processElementAttrs(el);
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      let curr: Node | null = walker.nextNode();
      while (curr) {
        if (curr.nodeType === Node.TEXT_NODE) {
          processTextNode(curr as Text);
        } else if (curr.nodeType === Node.ELEMENT_NODE) {
          processElementAttrs(curr as Element);
        }
        curr = walker.nextNode();
      }
    };

    // প্রথম স্ক্যান
    scanSubtree(root);

    // ট্যাব পরিবর্তন বা নতুন ডাইনামিক ডেটা এলে স্বয়ংক্রিয়ভাবে আবার অনুবাদ হবে
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
          const textNode = m.target as Text;
          const rec = textRecords.get(textNode);
          if (rec && textNode.data === rec.lastApplied) continue;
          processTextNode(textNode);
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((added) => scanSubtree(added));
        }
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      isUnmounted = true;
      observer.disconnect();
      if (flushTimer !== null) window.clearTimeout(flushTimer);
    };
  }, [rootRef, isOpen, adminLang]);

  return { isTranslating };
}

// টোস্ট / স্ট্যাটাস মেসেজ তাৎক্ষণিকভাবে বাংলা বা ইংরেজিতে দেখানোর হেল্পার
export function translateAdminToast(msg: string, lang: AdminLang): string {
  const core = msg.trim();
  if (!core) return msg;
  const cache = loadCache(lang);
  if (cache.has(core)) return cache.get(core)!;
  if (lang === 'en') {
    return BN_TO_EN_DICT[core] || (BENGALI_CHAR_RE.test(core) ? bnToEnDigits(core) : core);
  }
  return EN_TO_BN_DICT[core] || core;
}
