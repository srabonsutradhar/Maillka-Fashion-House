import { useEffect, useRef, useState, type RefObject } from 'react';
import { translateStringsBatch } from './i18n';
import type { AdminLang } from './adminI18n';

// =========================================================
// Admin Panel Optional English -> Bengali DOM Translator
// Source UI is pure native English: when adminLang === 'en',
// this hook is a zero-cost no-op (restoring any previously
// translated nodes back to their original English text).
// When the user explicitly selects 'bn', visible English
// text is translated to natural Bengali.
// =========================================================

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const BENGALI_CHAR_RE = /[\u0980-\u09FF]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;

export function bnToEnDigits(text: string): string {
  return text.replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)));
}

export function enToBnDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

// Instant English -> Bengali dictionary for common admin UI labels
const EN_TO_BN_DICT: Record<string, string> = {
  'New Order': 'নতুন অর্ডার',
  Processing: 'প্রসেসিং',
  'Ready to Ship': 'রেডি টু শিপ',
  'On Hold': 'হোল্ড',
  'In Transit': 'ডেলিভারির পথে',
  Completed: 'সম্পন্ন',
  Cancelled: 'বাতিল',
  Returned: 'রিটার্ন',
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
  'Paid (Locked)': 'পরিশোধিত (লকড)',
  'Permanently Locked': 'স্থায়ীভাবে লকড',
  Unpaid: 'অপরিশোধিত',
  Disputed: 'অভিযোগে লকড',
  'Disputed (Locked)': 'লক / অভিযোগ',
  Holding: '৭ দিনের হোল্ডে',
  'Holding (7 Days)': '৭ দিনের হোল্ডে',
  'Awaiting Delivery': 'ডেলিভারির অপেক্ষায়',
  'Ready for Payout': 'টাকা পাওয়ার যোগ্য',
  'Cash on Delivery': 'ক্যাশ অন ডেলিভারি',
  'Inside Dhaka': 'ঢাকার ভেতরে',
  'Outside Dhaka': 'ঢাকার বাইরে',
  bKash: 'বিকাশ',
  Nagad: 'নগদ',
  Rocket: 'রকেট',
  Bank: 'ব্যাংক',
  'Bank Transfer': 'ব্যাংক ট্রান্সফার',
  'Export CSV': 'CSV ডাউনলোড',
  'Download JSON': 'JSON ডাউনলোড',
  'Save Draft': 'ড্রাফট সেভ',
  'Publish Live': 'লাইভ পাবলিশ করুন',
  'Save Settings': 'সেটিংস সংরক্ষণ করুন',
  Save: 'সংরক্ষণ করুন',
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
  'Reset to Defaults': 'ডিফল্টে রিসেট',
  Unlock: 'লক খুলুন',
  Lock: 'লক',
  'Dispute Lock': 'ডিসপিউট লক',
  'Confirm Lock': 'অর্ডার লক করুন',
  Block: 'ব্লক করুন',
  Administrator: 'প্রধান অ্যাডমিনিস্ট্রেটর',
  Admin: 'অ্যাডমিন',
  Moderator: 'মডারেটর',
  'Overview Dashboard': 'সারাংশ ড্যাশবোর্ড',
  'Order Management': 'অর্ডার ব্যবস্থাপনা',
  'Incomplete Orders': 'অসম্পূর্ণ অর্ডার',
  'Customer CRM': 'ক্রেতা তালিকা',
  'Cash Memo': 'ক্যাশ মেমো',
  'Monthly Report': 'মাসিক প্রতিবেদন',
  'Notes & Reminders': 'নোট ও রিমাইন্ডার',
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
  'Seller Shop': 'সেলার শপ',
  'Official Store': 'অফিশিয়াল স্টোর',
  'Today\'s Orders': 'আজকের অর্ডার',
  'Today\'s Sales': 'আজকের বিক্রি',
  'Monthly Sales': 'এই মাসের বিক্রি',
  'Total Orders': 'মোট অর্ডার',
  'Total Sales': 'মোট বিক্রি',
  'Total Visitors': 'মোট ভিজিটর',
  'Total Products': 'মোট পণ্য',
  'Awaiting Confirmation': 'কনফার্মেশনের অপেক্ষায়',
  'Profit & Loss': 'লাভ-ক্ষতি',
};

const TR_CACHE_KEY_PREFIX = 'mfh_admin_tr_cache_v3_';
const memoryCache: Map<string, string> = new Map();

function loadBnCache(): Map<string, string> {
  if (memoryCache.size > 0) return memoryCache;
  try {
    const raw = window.localStorage.getItem(`${TR_CACHE_KEY_PREFIX}bn`);
    if (raw) {
      const obj = JSON.parse(raw) as Record<string, string>;
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && v.trim()) memoryCache.set(k, v);
      }
    }
  } catch {
    // Fallback to in-memory cache if localStorage is unavailable
  }
  return memoryCache;
}

let saveCacheTimer: number | null = null;
function schedulePersistCache(): void {
  if (saveCacheTimer !== null) window.clearTimeout(saveCacheTimer);
  saveCacheTimer = window.setTimeout(() => {
    try {
      const entries = Array.from(memoryCache.entries()).slice(-1200);
      window.localStorage.setItem(
        `${TR_CACHE_KEY_PREFIX}bn`,
        JSON.stringify(Object.fromEntries(entries)),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, 800);
}

// Skip strings that should never be translated (URLs, emails, IDs, hex colors, numbers)
function shouldSkipString(trimmed: string): boolean {
  if (!trimmed || trimmed.length < 2) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^\/[a-z0-9?=&/_-]+$/i.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return true;
  if (/^[+\d\s\-().,:/%৳$]+$/.test(trimmed)) return true;
  if (/^(MFH|SF|PENDING|ORD|TXN|WH)[-_][A-Za-z0-9-]+$/i.test(trimmed)) return true;
  if (
    /^(English|EN|PDF|CSV|JSON|API|SKU|SMS|OTP|COD|TxnID|ID|OK|FAQ|GA4|SEO|URL|bKash|Nagad|Rocket|Bank|Steadfast)$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  if (trimmed === 'Mallika Fashion House A to Z' || trimmed === 'Mallika Fashion House') {
    return true;
  }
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

function instantBnLookup(text: string): string | null {
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  const core = text.trim();
  if (!core) return null;

  const cache = loadBnCache();
  const cached = cache.get(core);
  if (cached) return `${leading}${cached}${trailing}`;

  const exactBn = EN_TO_BN_DICT[core];
  if (exactBn) return `${leading}${exactBn}${trailing}`;

  if (BENGALI_CHAR_RE.test(core)) {
    return text;
  }
  return null;
}

interface TextRecord {
  original: string;
  lastApplied: string;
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
  const touchedTextNodesRef = useRef<Set<Text>>(new Set());
  const touchedAttrsRef = useRef<Set<Element>>(new Set());

  useEffect(() => {
    if (!isOpen) return;
    const root = rootRef.current;
    if (!root) return;

    const textRecords = textRecordsRef.current;
    const attrRecords = attrRecordsRef.current;
    const touchedTextNodes = touchedTextNodesRef.current;
    const touchedAttrs = touchedAttrsRef.current;

    // Pure native English mode: zero DOM translation.
    // Only restore nodes that were previously translated to Bengali.
    if (adminLang === 'en') {
      setIsTranslating(false);
      touchedTextNodes.forEach((node) => {
        const rec = textRecords.get(node);
        if (rec && node.isConnected && node.data === rec.lastApplied && node.data !== rec.original) {
          node.data = rec.original;
        }
        textRecords.delete(node);
      });
      touchedTextNodes.clear();

      touchedAttrs.forEach((el) => {
        const map = attrRecords.get(el);
        if (map && el.isConnected) {
          map.forEach((rec, attr) => {
            if (el.getAttribute(attr) === rec.lastApplied && rec.lastApplied !== rec.original) {
              el.setAttribute(attr, rec.original);
            }
          });
        }
        attrRecords.delete(el);
      });
      touchedAttrs.clear();
      return;
    }

    // Optional Bengali mode: translate English UI nodes to Bengali
    const pendingStrings = new Set<string>();
    const pendingNodes = new Map<string, { type: 'text'; node: Text; raw: string }[]>();
    const pendingAttrs = new Map<string, { el: Element; attr: string; raw: string }[]>();
    const inflight = new Set<string>();
    let flushTimer: number | null = null;
    let isUnmounted = false;

    const enqueueRemote = (
      core: string,
      ref:
        | { type: 'text'; node: Text; raw: string }
        | { type: 'attr'; el: Element; attr: string; raw: string },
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
        const translated = await translateStringsBatch(
          'Bengali (natural clear Bangla script only, convert numbers to Bengali digits ০-৯ where appropriate)',
          payload,
        );
        if (isUnmounted) return;
        const cache = loadBnCache();

        batch.forEach((core, i) => {
          const rawResult = translated[`k${i}`];
          if (!rawResult || typeof rawResult !== 'string') return;
          const cleanResult = rawResult.trim();
          cache.set(core, cleanResult);

          const textTargets = pendingNodes.get(core);
          if (textTargets) {
            for (const target of textTargets) {
              const leading = target.raw.match(/^\s*/)?.[0] || '';
              const trailing = target.raw.match(/\s*$/)?.[0] || '';
              const nextVal = `${leading}${cleanResult}${trailing}`;
              if (target.node.isConnected) {
                target.node.data = nextVal;
                textRecords.set(target.node, { original: target.raw, lastApplied: nextVal });
                touchedTextNodes.add(target.node);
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
                touchedAttrs.add(target.el);
              }
            }
            pendingAttrs.delete(core);
          }
        });
        schedulePersistCache();
      } catch {
        // Keep instant dictionary translations when offline or rate-limited
      } finally {
        for (const s of batch) inflight.delete(s);
        if (!isUnmounted && inflight.size === 0) setIsTranslating(false);
      }
    };

    const processTextNode = (node: Text) => {
      if (shouldSkipElement(node.parentElement)) return;
      const current = node.data;
      const existing = textRecords.get(node);
      const original = existing && current === existing.lastApplied ? existing.original : current;
      const core = original.trim();
      if (shouldSkipString(core) || BENGALI_CHAR_RE.test(core) || !LATIN_WORD_RE.test(core)) {
        return;
      }

      const instantBn = instantBnLookup(original);
      if (instantBn !== null) {
        if (node.data !== instantBn) node.data = instantBn;
        textRecords.set(node, { original, lastApplied: instantBn });
        touchedTextNodes.add(node);
        return;
      }
      enqueueRemote(core, { type: 'text', node, raw: original });
    };

    const processElementAttrs = (el: Element) => {
      if (el.closest('[data-no-translate]')) return;
      for (const attr of ATTRS_TO_TRANSLATE) {
        const current = el.getAttribute(attr);
        if (!current) continue;
        let map = attrRecords.get(el);
        const existing = map?.get(attr);
        const original = existing && current === existing.lastApplied ? existing.original : current;
        const core = original.trim();
        if (shouldSkipString(core) || BENGALI_CHAR_RE.test(core) || !LATIN_WORD_RE.test(core)) {
          continue;
        }

        const instantBn = instantBnLookup(original);
        if (instantBn !== null) {
          if (current !== instantBn) el.setAttribute(attr, instantBn);
          if (!map) {
            map = new Map();
            attrRecords.set(el, map);
          }
          map.set(attr, { original, lastApplied: instantBn });
          touchedAttrs.add(el);
        } else {
          enqueueRemote(core, { type: 'attr', el, attr, raw: original });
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

    scanSubtree(root);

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

export function translateAdminToast(msg: string, lang: AdminLang): string {
  const core = msg.trim();
  if (!core || lang === 'en') return msg;
  const cache = loadBnCache();
  if (cache.has(core)) return cache.get(core)!;
  return EN_TO_BN_DICT[core] || core;
}
