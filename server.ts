import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { PRODUCTS } from './src/data/products.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const serverTranslationCache = new Map<string, string>();

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const raw = fs.readFileSync(
      path.resolve(__dirname, 'firebase-applet-config.json'),
      'utf8',
    );
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

const FIREBASE_CONFIG = loadFirebaseConfig();
const BOOTSTRAP_ADMIN_EMAIL = 'srabon10010@gmail.com';
const CATEGORY_SLUGS = [
  'saree-threepiece',
  'tshirt-pant',
  'apparel-orna',
  'kids',
  'bedsheet',
  'electronics',
  'accessories',
  'beauty-care',
  'home-living',
  'other',
] as const;

interface SeoProductEntry {
  id: string;
  name: string;
  price: number;
  image: string;
  shortDescription: string;
  categoryLabel: string;
  stockStatus: string;
}

interface SeoSnapshot {
  storeName: string;
  storeAddress: string;
  storePhone: string;
  storeEmail: string;
  heroImage: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  googleSiteVerification: string;
  googleVerificationFile: string;
  products: SeoProductEntry[];
  fetchedAtMs: number;
}

const DEFAULT_SEO_SNAPSHOT: SeoSnapshot = {
  storeName: 'Mallika Fashion House A to Z',
  storeAddress: 'House 24, Road 11, Banani, Dhaka-1213',
  storePhone: '+880 1711-004455',
  storeEmail: 'concierge@mallikafashion.com',
  heroImage: '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg',
  seoTitle: 'Mallika Fashion House A to Z – Online Marketplace Bangladesh',
  seoDescription:
    'Shop handwoven Dhakai Jamdani sarees, embroidered 3-piece sets, Panjabis, kids clothing & toys, electronics, beauty, bags, and cotton bedsheets at Mallika Fashion House A to Z.',
  seoKeywords:
    'Mallika Fashion House A to Z, Mallika Fashion House, Mallika Fashion House A to Z, online shopping Bangladesh, Dhakai Jamdani saree, three piece Bangladesh, kids wear, electronics, Panjabi, cotton bedsheet',
  googleSiteVerification: '',
  googleVerificationFile: '',
  products: PRODUCTS.filter((p) => p.published !== false).map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    image: p.image,
    shortDescription: p.shortDescription,
    categoryLabel: p.categoryLabel,
    stockStatus: p.stockStatus,
  })),
  fetchedAtMs: 0,
};

let seoCache: SeoSnapshot | null = null;
const SEO_CACHE_TTL_MS = 20_000;

function readFirestoreString(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
  fallback = '',
): string {
  const val = fields?.[key]?.stringValue;
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function readFirestoreNumber(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string,
  fallback = 0,
): number {
  const field = fields?.[key];
  if (!field) return fallback;
  if (typeof field.integerValue === 'string' || typeof field.integerValue === 'number') {
    return Number(field.integerValue) || fallback;
  }
  if (typeof field.doubleValue === 'number') {
    return field.doubleValue;
  }
  return fallback;
}

async function getPublishedSeoSnapshot(): Promise<SeoSnapshot> {
  const now = Date.now();
  if (seoCache && now - seoCache.fetchedAtMs < SEO_CACHE_TTL_MS) {
    return seoCache;
  }

  if (!FIREBASE_CONFIG?.projectId || !FIREBASE_CONFIG?.firestoreDatabaseId) {
    return DEFAULT_SEO_SNAPSHOT;
  }

  const baseFirestore = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_CONFIG.projectId,
  )}/databases/${encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId)}/documents`;

  let next: SeoSnapshot = { ...DEFAULT_SEO_SNAPSHOT, fetchedAtMs: now };

  try {
    const [designRes, productsRes] = await Promise.all([
      fetch(`${baseFirestore}/storeSettings/published`, {
        signal: AbortSignal.timeout(3500),
      }),
      fetch(`${baseFirestore}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(3500),
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'products' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'published' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 100,
          },
        }),
      }),
    ]);

    if (designRes.ok) {
      const designJson = (await designRes.json()) as {
        fields?: Record<string, Record<string, unknown>>;
      };
      const f = designJson.fields;
      if (f) {
        next = {
          ...next,
          storeName: readFirestoreString(f, 'storeName', next.storeName),
          storeAddress: readFirestoreString(f, 'storeAddress', next.storeAddress),
          storePhone: readFirestoreString(f, 'storePhone', next.storePhone),
          storeEmail: readFirestoreString(f, 'storeEmail', next.storeEmail),
          heroImage: readFirestoreString(f, 'heroImage', next.heroImage),
          seoTitle: readFirestoreString(f, 'seoTitle', next.seoTitle),
          seoDescription: readFirestoreString(f, 'seoDescription', next.seoDescription),
          seoKeywords: readFirestoreString(f, 'seoKeywords', next.seoKeywords),
          googleSiteVerification: readFirestoreString(f, 'googleSiteVerification', ''),
          googleVerificationFile: readFirestoreString(f, 'googleVerificationFile', ''),
        };
      }
    }

    if (productsRes.ok) {
      const rows = (await productsRes.json()) as {
        document?: {
          name?: string;
          fields?: Record<string, Record<string, unknown>>;
        };
      }[];
      const remoteProducts: SeoProductEntry[] = [];
      for (const row of rows) {
        const docFields = row.document?.fields;
        if (!docFields) continue;
        const docIdFromName = row.document?.name?.split('/').pop() || '';
        const id = readFirestoreString(docFields, 'id', docIdFromName);
        const name = readFirestoreString(docFields, 'name', '');
        if (!id || !name) continue;
        remoteProducts.push({
          id,
          name,
          price: readFirestoreNumber(docFields, 'price', 0),
          image: readFirestoreString(docFields, 'image', next.heroImage),
          shortDescription: readFirestoreString(docFields, 'shortDescription', ''),
          categoryLabel: readFirestoreString(docFields, 'categoryLabel', 'Apparel'),
          stockStatus: readFirestoreString(docFields, 'stockStatus', 'InStock'),
        });
      }
      if (remoteProducts.length > 0) {
        next.products = remoteProducts;
      }
    }
  } catch {
    // Gracefully keep default snapshot when Firestore REST is unreachable
  }

  seoCache = next;
  return next;
}

const SAFE_HOST_RE = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

function resolveBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {
      // Fall through to validated request host
    }
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const proto =
    forwardedProto === 'http' || forwardedProto === 'https'
      ? forwardedProto
      : req.protocol === 'http'
        ? 'http'
        : 'https';
  const rawHost = String(
    req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000',
  )
    .split(',')[0]
    .trim();
  const safeHost = SAFE_HOST_RE.test(rawHost) ? rawHost : 'localhost:3000';
  return `${proto}://${safeHost}`;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toAbsoluteUrl(baseUrl: string, maybeRelative: string): string {
  const fallback = `${baseUrl}/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg`;
  const val = (maybeRelative || '').trim();
  if (!val) return fallback;
  if (/^\/(?!\/)[^\s<>"]*$/.test(val)) {
    return `${baseUrl}${val}`;
  }
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function injectSeoIntoHtml(
  rawHtml: string,
  req: express.Request,
  snapshot: SeoSnapshot,
): string {
  const baseUrl = resolveBaseUrl(req);
  const productParam = typeof req.query.product === 'string' ? req.query.product.trim() : '';
  const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';

  const matchedProduct = productParam
    ? snapshot.products.find((p) => p.id === productParam)
    : undefined;

  let canonicalUrl = `${baseUrl}/`;
  let title = snapshot.seoTitle || `${snapshot.storeName} – Couture & Heritage Apparel`;
  let description = snapshot.seoDescription;
  let imageUrl = toAbsoluteUrl(baseUrl, '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg');

  if (matchedProduct) {
    canonicalUrl = `${baseUrl}/?product=${encodeURIComponent(matchedProduct.id)}`;
    title = `${matchedProduct.name} | ${snapshot.storeName}`;
    description =
      matchedProduct.shortDescription ||
      `${matchedProduct.name} — Shop authentic couture & heritage apparel at ${snapshot.storeName}.`;
    imageUrl = toAbsoluteUrl(baseUrl, matchedProduct.image);
  } else if (
    categoryParam &&
    CATEGORY_SLUGS.includes(categoryParam as (typeof CATEGORY_SLUGS)[number])
  ) {
    canonicalUrl = `${baseUrl}/?category=${encodeURIComponent(categoryParam)}`;
  }

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ClothingStore',
        name: snapshot.storeName,
        alternateName: [
          'Mallika Fashion House A to Z',
          'Mallika Fashion House A to Z',
          'Mallika Fashion House',
          'Mallika Fashion House',
        ],
        url: baseUrl,
        logo: toAbsoluteUrl(baseUrl, '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg'),
        image: imageUrl,
        description: snapshot.seoDescription,
        telephone: snapshot.storePhone,
        email: snapshot.storeEmail,
        priceRange: '৳৳',
        address: {
          '@type': 'PostalAddress',
          streetAddress: snapshot.storeAddress,
          addressLocality: 'Dhaka',
          addressCountry: 'BD',
        },
      },
      {
        '@type': 'WebSite',
        name: snapshot.storeName,
        alternateName: [
          'Mallika Fashion House A to Z',
          'Mallika Fashion House A to Z',
          'Mallika Fashion House',
        ],
        url: baseUrl,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${baseUrl}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'ItemList',
        name: `${snapshot.storeName} Featured Catalog`,
        itemListElement: snapshot.products.slice(0, 12).map((p, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          item: {
            '@type': 'Product',
            name: p.name,
            description: p.shortDescription,
            image: toAbsoluteUrl(baseUrl, p.image),
            url: `${baseUrl}/?product=${encodeURIComponent(p.id)}`,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'BDT',
              price: p.price,
              availability: p.stockStatus.includes('Ended')
                ? 'https://schema.org/OutOfStock'
                : 'https://schema.org/InStock',
            },
          },
        })),
      },
    ],
  };

  const headTags = [
    `<title>${escapeHtmlAttr(title)}</title>`,
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="keywords" content="${escapeHtmlAttr(snapshot.seoKeywords)}" />`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`,
    snapshot.googleSiteVerification
      ? `<meta name="google-site-verification" content="${escapeHtmlAttr(snapshot.googleSiteVerification)}" />`
      : '',
    `<meta property="og:type" content="${matchedProduct ? 'product' : 'website'}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(snapshot.storeName)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(`${snapshot.storeName} Logo`)}" />`,
    `<meta property="og:locale" content="bn_BD" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(imageUrl)}" />`,
    `<script type="application/ld+json">${JSON.stringify(structuredData).replace(/</g, '\\u003c')}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  // Strip static title/description/og/twitter tags we are dynamically replacing cleanly
  const cleaned = rawHtml
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+[^>]*name=["'](?:description|keywords|robots|google-site-verification|twitter:[^"']+)["'][^>]*>/gi, '')
    .replace(/<meta\s+[^>]*property=["']og:(?:type|url|site_name|title|description|image|image:alt|locale)["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, '');

  return cleaned.replace(/<\/head>/i, () => `    ${headTags}\n  </head>`);
}

async function verifyAdminIdToken(
  authHeader: string | undefined,
): Promise<
  | { ok: true; uid: string; email: string; isMainOwner: boolean }
  | { ok: false; error: string }
> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Admin authorization token not found.' };
  }
  if (!FIREBASE_CONFIG?.apiKey) {
    return { ok: false, error: 'Firebase Configuration not found.' };
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { ok: false, error: 'Invalid token.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ idToken }),
      },
    );

    if (!lookupRes.ok) {
      return { ok: false, error: 'Unable to verify admin session. Please log in again.' };
    }

    const lookupData = (await lookupRes.json()) as {
      users?: {
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }[];
    };

    const user = lookupData.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return { ok: false, error: 'Login with verified email is required.' };
    }

    const normalizedEmail = (user.email || '').trim().toLowerCase();
    const isMain = normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    if (isMain) {
      return { ok: true, uid: user.localId, email: normalizedEmail, isMainOwner: true };
    }

    if (normalizedEmail) {
      const adminEmailUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}/databases/${encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId)}/documents/adminEmails/${encodeURIComponent(normalizedEmail)}`;
      const adminEmailRes = await fetch(adminEmailUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (adminEmailRes.ok) {
        return { ok: true, uid: user.localId, email: normalizedEmail, isMainOwner: false };
      }
    }

    // Check /admins/{uid} document using caller's verified ID token
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}/databases/${encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(user.localId)}`;
    const adminCheckRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (adminCheckRes.ok) {
      return { ok: true, uid: user.localId, email: normalizedEmail, isMainOwner: false };
    }

    return { ok: false, error: 'This account does not have admin privileges.' };
  } catch {
    return { ok: false, error: 'An error occurred during admin verification.' };
  }
}

async function verifyAdminOrSellerIdToken(
  authHeader: string | undefined,
): Promise<{ ok: true; uid: string; role: 'admin' | 'seller' } | { ok: false; error: string }> {
  const adminCheck = await verifyAdminIdToken(authHeader);
  if (adminCheck.ok) {
    return { ok: true, uid: adminCheck.uid, role: 'admin' };
  }
  if (!authHeader || !authHeader.startsWith('Bearer ') || !FIREBASE_CONFIG?.apiKey) {
    return { ok: false, error: 'Admin or authorized seller login required.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupRes.ok) {
      return { ok: false, error: 'Unable to verify login session.' };
    }
    const lookupData = (await lookupRes.json()) as {
      users?: { localId?: string; emailVerified?: boolean }[];
    };
    const user = lookupData.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return { ok: false, error: 'Login with verified email is required.' };
    }
    const sellerDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}/databases/${encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId)}/documents/sellers/${encodeURIComponent(user.localId)}`;
    const sellerRes = await fetch(sellerDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!sellerRes.ok) {
      return { ok: false, error: 'An authorized seller or admin account is required to upload images.' };
    }
    const sellerDoc = (await sellerRes.json()) as {
      fields?: Record<string, { stringValue?: string }>;
    };
    const status = sellerDoc.fields?.status?.stringValue;
    if (status === 'approved') {
      return { ok: true, uid: user.localId, role: 'seller' };
    }
    return { ok: false, error: 'Your boutique has not been approved by the admin yet.' };
  } catch {
    return { ok: false, error: 'An error occurred during seller verification.' };
  }
}

function detectImageExtension(buffer: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    return candidate;
  }
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return '{}';
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const now = Date.now();
    // Periodically prune stale buckets to prevent unbounded memory growth
    if (hits.size > 5000) {
      for (const [k, v] of hits.entries()) {
        if (v.resetAt <= now) hits.delete(k);
      }
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const current = hits.get(key);
    if (!current || current.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (current.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests sent. Please try again shortly.',
      });
      return;
    }
    current.count += 1;
    next();
  };
}

const aiRateLimiter = createRateLimiter(25, 60_000);
const uploadRateLimiter = createRateLimiter(20, 60_000);
const orderRateLimiter = createRateLimiter(15, 60_000);
const adminCheckRateLimiter = createRateLimiter(40, 60_000);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline browser security headers (iframe-compatible for preview environments)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Never cache dynamic API responses
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Compact JSON limit globally; image upload uses its own auth-gated parser
  const defaultJsonParser = express.json({ limit: '256kb' });
  const uploadJsonParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/upload-image') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Serve uploaded product pictures securely inside a sandbox CSP
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      dotfiles: 'ignore',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/seo/refresh-cache', adminCheckRateLimiter, async (req, res) => {
    try {
      const authCheck = await verifyAdminIdToken(req.headers.authorization);
      if (!authCheck.ok) {
        res.status(403).json({ error: authCheck.error });
        return;
      }
      seoCache = null;
      await getPublishedSeoSnapshot();
      res.json({ ok: true });
    } catch (err) {
      console.error('SEO cache refresh error:', err);
      res.status(500).json({ error: 'SEO Unable to refresh cache.' });
    }
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveBaseUrl(req);
    res
      .type('text/plain; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /api/',
          '',
          `Sitemap: ${baseUrl}/sitemap.xml`,
          '',
        ].join('\n'),
      );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = resolveBaseUrl(req);
      const snapshot = await getPublishedSeoSnapshot();
      const todayIso = new Date().toISOString().split('T')[0];

      const urlEntries: string[] = [
        `  <url>\n    <loc>${escapeXml(`${baseUrl}/`)}</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
        ...CATEGORY_SLUGS.map(
          (slug) =>
            `  <url>\n    <loc>${escapeXml(`${baseUrl}/?category=${slug}`)}</loc>\n    <lastmod>${todayIso}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.85</priority>\n  </url>`,
        ),
        ...snapshot.products.map((product) => {
          const loc = `${baseUrl}/?product=${encodeURIComponent(product.id)}`;
          const imgLoc = toAbsoluteUrl(baseUrl, product.image);
          return [
            '  <url>',
            `    <loc>${escapeXml(loc)}</loc>`,
            `    <lastmod>${todayIso}</lastmod>`,
            '    <changefreq>weekly</changefreq>',
            '    <priority>0.8</priority>',
            '    <image:image>',
            `      <image:loc>${escapeXml(imgLoc)}</image:loc>`,
            `      <image:title>${escapeXml(product.name)}</image:title>`,
            '    </image:image>',
            '  </url>',
          ].join('\n');
        }),
      ];

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
        ...urlEntries,
        '</urlset>',
        '',
      ].join('\n');

      res
        .type('application/xml; charset=utf-8')
        .setHeader('Cache-Control', 'public, max-age=1800')
        .send(xml);
    } catch (err) {
      console.error('Sitemap generation error:', err);
      res.status(500).type('text/plain; charset=utf-8').send('Sitemap unavailable');
    }
  });

  // Google Search Console HTML File Verification support
  app.get(/^\/(google[a-zA-Z0-9_-]{4,64}\.html)$/, async (req, res, next) => {
    try {
      const requestedFile = req.params[0];
      const snapshot = await getPublishedSeoSnapshot();
      if (snapshot.googleVerificationFile && requestedFile === snapshot.googleVerificationFile) {
        res
          .type('text/html; charset=utf-8')
          .send(`google-site-verification: ${requestedFile}`);
        return;
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/verify', adminCheckRateLimiter, async (req, res) => {
    try {
      const authCheck = await verifyAdminIdToken(req.headers.authorization);
      if (!authCheck.ok) {
        res.json({ isAdmin: false });
        return;
      }
      res.json({
        isAdmin: true,
        isMainOwner: authCheck.isMainOwner,
        mainOwnerEmail: BOOTSTRAP_ADMIN_EMAIL.toLowerCase(),
      });
    } catch (err) {
      console.error('Admin verify API error:', err);
      res.json({ isAdmin: false });
    }
  });

  app.post('/api/translate', aiRateLimiter, async (req, res) => {
    try {
      const { targetLanguage, strings } = req.body as {
        targetLanguage?: unknown;
        strings?: unknown;
      };

      const rawLang =
        typeof targetLanguage === 'string' ? targetLanguage.trim().slice(0, 60) : '';
      const cleanLang = rawLang.replace(/[^a-zA-Z0-9\s()\-.,]/g, '').trim();
      if (!cleanLang) {
        res.status(400).json({ error: 'Target language is required.' });
        return;
      }

      if (!strings || typeof strings !== 'object' || Array.isArray(strings)) {
        res.status(400).json({ error: 'Strings map is required.' });
        return;
      }

      const entries = Object.entries(strings)
        .filter(([k, v]) => typeof k === 'string' && typeof v === 'string' && v.trim().length > 0)
        .slice(0, 160)
        .map(([k, v]) => [k.slice(0, 120), v.slice(0, 1500)] as const);

      if (entries.length === 0) {
        res.json({ translations: {} });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'To run the translation service GEMINI_API_KEY Not configured.',
        });
        return;
      }

      const itemsList = entries.map(([key, text], idx) => ({
        idx,
        key,
        text,
      }));

      // Reuse server-side per-(lang, text) translations when available
      const translations: Record<string, string> = {};
      const uncachedItems: { idx: number; key: string; text: string }[] = [];
      const langCacheKeyPrefix = cleanLang.toLowerCase();

      for (const item of itemsList) {
        const cached = serverTranslationCache.get(`${langCacheKeyPrefix}\u0000${item.text}`);
        if (cached) {
          translations[item.key] = cached;
        } else {
          uncachedItems.push(item);
        }
      }

      if (uncachedItems.length === 0) {
        res.json({ translations });
        return;
      }

      const compactInput = uncachedItems.map((it, i) => ({ i, s: it.text }));

      let responseText = '{}';
      let lastError: unknown = null;
      const modelsToTry = [
        { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' as const },
        { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' as const },
        { model: 'gemini-4-hydrogen', thinkingLevel: 'low' as const },
      ] as const;

      for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
        const { model: modelName, thinkingLevel } = modelsToTry[attempt];
        try {
          const interaction = await withTimeout(
            ai.interactions.create({
              model: modelName,
              input: `Translate each item's "s" text into ${cleanLang} for a luxury fashion boutique storefront. Preserve the exact numeric "i" index for every item, keep numbers and currency symbols appropriate, and return all ${compactInput.length} items.\n\nInput:\n${JSON.stringify(compactInput)}`,
              system_instruction:
                'You are an expert luxury fashion copy translator. Translate every provided item accurately into the requested target language while returning matching index numbers in strict JSON.',
              generation_config: { thinking_level: thinkingLevel },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          i: { type: 'integer' },
                          t: { type: 'string' },
                        },
                        required: ['i', 't'],
                      },
                    },
                  },
                  required: ['items'],
                },
              },
              store: false,
            }),
            25_000,
            `Translate(${modelName})`,
          );
          responseText = (interaction.output_text ?? '{}').trim();
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
          if (attempt === modelsToTry.length - 1) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }

      if (lastError) {
        throw lastError;
      }

      const parsed = JSON.parse(extractJsonObject(responseText)) as {
        items?: { i?: number; t?: string }[];
      };

      if (Array.isArray(parsed.items)) {
        for (const out of parsed.items) {
          if (
            typeof out.i === 'number' &&
            Number.isInteger(out.i) &&
            out.i >= 0 &&
            out.i < uncachedItems.length &&
            typeof out.t === 'string' &&
            out.t.trim().length > 0
          ) {
            const orig = uncachedItems[out.i];
            translations[orig.key] = out.t;
            if (serverTranslationCache.size > 6000) {
              serverTranslationCache.clear();
            }
            serverTranslationCache.set(
              `${langCacheKeyPrefix}\u0000${orig.text}`,
              out.t,
            );
          }
        }
      }

      res.json({ translations });
    } catch (err) {
      console.error('Translation API error:', err);
      const rawMessage = err instanceof Error ? err.message : '';
      const isBusy =
        rawMessage.includes('503') ||
        rawMessage.includes('UNAVAILABLE') ||
        rawMessage.includes('429') ||
        rawMessage.includes('timed out');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'Translation server is temporarily busy, please try again shortly.'
          : 'An error occurred during the translation process.',
      });
    }
  });

  app.post(
    '/api/upload-image',
    uploadRateLimiter,
    async (req, res, next) => {
      // Authenticate caller BEFORE parsing the larger 4MB image JSON payload
      const authCheck = await verifyAdminOrSellerIdToken(req.headers.authorization);
      if (!authCheck.ok) {
        res.status(403).json({ error: authCheck.error });
        return;
      }
      next();
    },
    uploadJsonParser,
    async (req, res) => {
      try {
        const { dataUrl } = (req.body || {}) as { dataUrl?: string };
        if (!dataUrl || typeof dataUrl !== 'string') {
          res.status(400).json({ error: 'Image data not found.' });
          return;
        }

        const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
          dataUrl.trim(),
        );
        if (!match) {
          res.status(400).json({
            error: 'Only JPG, PNG or WebP Image can be uploaded.',
          });
          return;
        }

        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
          res.status(400).json({
            error: 'Image size must be within 2.5 MB.',
          });
          return;
        }

        const ext = detectImageExtension(buffer);
        if (!ext) {
          res.status(400).json({ error: 'Invalid image format.' });
          return;
        }

        const filename = `mfh-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
        const resolvedPath = path.resolve(UPLOADS_DIR, filename);
        if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          res.status(400).json({ error: 'Invalid file path.' });
          return;
        }

        await fs.promises.writeFile(resolvedPath, buffer);
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (err) {
        console.error('Upload image API error:', err);
        res.status(500).json({ error: 'Failed to save image.' });
      }
    },
  );

  app.post('/api/style-advice', aiRateLimiter, async (req, res) => {
    try {
      const { occasion, budget, preference, catalog, languageName } = req.body as {
        occasion?: unknown;
        budget?: unknown;
        preference?: unknown;
        languageName?: unknown;
        catalog?: {
          id: string;
          name: string;
          category: string;
          subCategory: string;
          priceBDT: number;
          fabric: string;
          colors: string[];
          shortDescription: string;
        }[];
      };

      const safeOccasion =
        typeof occasion === 'string' ? occasion.trim().slice(0, 240) : '';
      const safeBudget =
        typeof budget === 'string' ? budget.trim().slice(0, 100) : '';
      const safePreference =
        typeof preference === 'string' ? preference.trim().slice(0, 400) : '';

      const rawTargetLang =
        typeof languageName === 'string' ? languageName.trim().slice(0, 60) : '';
      const targetLang =
        rawTargetLang.replace(/[^a-zA-Z0-9\s()\-.,]/g, '').trim() || 'Bengali';

      if (!safeOccasion && !safePreference) {
        res.status(400).json({
          error: 'Please provide at least the occasion or preference details.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'To run the AI consultant GEMINI_API_KEY Not configured. Settings > Secrets Verify the key from the panel.',
        });
        return;
      }

      const catalogSummary =
        Array.isArray(catalog) && catalog.length > 0
          ? catalog.slice(0, 40).map((p) => ({
              id: String(p.id).slice(0, 128),
              name: String(p.name).slice(0, 120),
              category: String(p.category).slice(0, 60),
              subCategory: String(p.subCategory).slice(0, 60),
              priceBDT: Number(p.priceBDT) || 0,
              fabric: String(p.fabric).slice(0, 120),
              colors: Array.isArray(p.colors)
                ? p.colors.slice(0, 10).map((c) => String(c).slice(0, 40))
                : [],
              shortDescription: String(p.shortDescription).slice(0, 240),
            }))
          : PRODUCTS.map((p) => ({
              id: p.id,
              name: p.name,
              category: p.categoryLabel,
              subCategory: p.subCategory,
              priceBDT: p.price,
              fabric: p.fabric,
              colors: p.colors.map((c) => c.name),
              shortDescription: p.shortDescription,
            }));

      const userQuery = `
Customer request (Reply strictly in ${targetLang}):
- Occasion: ${safeOccasion || 'Not specified'}
- Budget: ${safeBudget || 'Flexible'}
- Preferences: ${safePreference || 'Not specified'}

Current "Mallika Fashion House A to Z" (Mallika Fashion House A to Z) catalog:
${JSON.stringify(catalogSummary, null, 2)}
`;

      const advisorModelsToTry = [
        { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' as const },
        { model: 'gemini-4-hydrogen', thinkingLevel: 'low' as const },
        { model: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' as const },
      ] as const;

      let rawText = '{}';
      let lastAdvisorError: unknown = null;

      for (let attempt = 0; attempt < advisorModelsToTry.length; attempt++) {
        const { model, thinkingLevel } = advisorModelsToTry[attempt];
        try {
          const interaction = await withTimeout(
            ai.interactions.create({
              model,
              input: userQuery,
              system_instruction: `You are a refined, experienced fashion & marketplace stylist for "Mallika Fashion House A to Z" (Mallika Fashion House A to Z). Select 2 to 3 best-matching products strictly from the provided catalog (productId must match an exact catalog id). Write your entire response naturally and fluently in ${targetLang}, including realistic color, fabric, and pairing tips.`,
              generation_config: { thinking_level: thinkingLevel },
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: {
                  type: 'object',
                  properties: {
                    summary: {
                      type: 'string',
                      description: `2-3 sentence overall style advice tailored to the customer's occasion and budget in ${targetLang}.`,
                    },
                    stylingTips: {
                      type: 'array',
                      items: { type: 'string' },
                      description: `3 concise, practical outfit and styling tips in ${targetLang}.`,
                    },
                    recommendations: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          productId: {
                            type: 'string',
                            description: 'Exact catalog product id.',
                          },
                          reason: {
                            type: 'string',
                            description: `1-2 sentence explanation of why this item fits the occasion and budget in ${targetLang}.`,
                          },
                        },
                        required: ['productId', 'reason'],
                      },
                      description: '2 to 3 recommended products.',
                    },
                  },
                  required: ['summary', 'stylingTips', 'recommendations'],
                },
              },
              store: false,
            }),
            25_000,
            `StyleAdvice(${model})`,
          );
          rawText = (interaction.output_text ?? '{}').trim();
          lastAdvisorError = null;
          break;
        } catch (err) {
          lastAdvisorError = err;
          if (attempt === advisorModelsToTry.length - 1) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }

      if (lastAdvisorError) {
        throw lastAdvisorError;
      }

      const parsed = JSON.parse(extractJsonObject(rawText));

      const validIds = new Set(catalogSummary.map((p) => p.id));
      const cleanRecommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter(
            (r: { productId?: string; reason?: string }) =>
              r.productId && validIds.has(r.productId),
          )
        : [];

      res.json({
        summary: parsed.summary || '',
        stylingTips: Array.isArray(parsed.stylingTips) ? parsed.stylingTips : [],
        recommendations: cleanRecommendations,
      });
    } catch (err) {
      console.error('Style advice API error:', err);
      const rawMessage = err instanceof Error ? err.message : '';
      const isBusy =
        rawMessage.includes('503') ||
        rawMessage.includes('UNAVAILABLE') ||
        rawMessage.includes('429') ||
        rawMessage.includes('timed out');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'The AI consultant server is currently busy, please try again in a few seconds.'
          : 'Unable to generate AI recommendations at this moment, please try again shortly.',
      });
    }
  });

  app.post('/api/orders', orderRateLimiter, (req, res) => {
    const {
      customerName,
      phone,
      area,
      address,
      deliveryNote,
      items,
    } = req.body as {
      customerName?: unknown;
      phone?: unknown;
      area?: unknown;
      address?: unknown;
      deliveryNote?: unknown;
      items?: {
        productId?: unknown;
        size?: unknown;
        colorName?: unknown;
        quantity?: unknown;
      }[];
    };

    const safeName =
      typeof customerName === 'string' ? customerName.trim().slice(0, 100) : '';
    const safePhone =
      typeof phone === 'string' ? phone.trim().slice(0, 24) : '';
    const safeAddress =
      typeof address === 'string' ? address.trim().slice(0, 300) : '';
    const safeNote =
      typeof deliveryNote === 'string' ? deliveryNote.trim().slice(0, 240) : '';
    const safeArea: 'dhaka' | 'outside' = area === 'outside' ? 'outside' : 'dhaka';

    if (safeName.length < 2 || safePhone.length < 6 || safeAddress.length < 4) {
      res.status(400).json({
        error: 'Customer name, phone number, and complete address are required.',
      });
      return;
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 25) {
      res.status(400).json({ error: 'Invalid quantity of items in cart (1 to 25).' });
      return;
    }

    const productMap = new Map(PRODUCTS.map((p) => [p.id, p]));
    const verifiedItems = [];
    let subtotal = 0;

    for (const item of items) {
      if (!item || typeof item.productId !== 'string') {
        res.status(400).json({ error: 'Invalid product found.' });
        return;
      }
      const product = productMap.get(item.productId);
      const qty = Math.max(1, Math.min(50, Math.floor(Number(item.quantity) || 1)));
      if (!product) {
        res.status(400).json({ error: 'Invalid product found.' });
        return;
      }
      const safeSize =
        typeof item.size === 'string' && item.size.trim()
          ? item.size.trim().slice(0, 50)
          : product.sizes[0];
      const safeColor =
        typeof item.colorName === 'string' && item.colorName.trim()
          ? item.colorName.trim().slice(0, 40)
          : product.colors[0].name;
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      verifiedItems.push({
        productId: product.id,
        name: product.name,
        size: safeSize,
        colorName: safeColor,
        quantity: qty,
        unitPrice: product.price,
        lineTotal,
      });
    }

    const freeDeliveryThreshold = 2500;
    const baseDeliveryFee = safeArea === 'outside' ? 130 : 70;
    const deliveryFee = subtotal >= freeDeliveryThreshold ? 0 : baseDeliveryFee;
    const total = subtotal + deliveryFee;

    const orderNum = crypto.randomInt(1000, 10000);
    const confirmation = {
      orderId: `MFH-${orderNum}`,
      createdAt: new Date().toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      customerName: safeName,
      phone: safePhone,
      areaLabel: safeArea === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka',
      address: safeAddress,
      deliveryNote: safeNote,
      paymentMethod: 'Cash on Delivery',
      subtotal,
      deliveryFee,
      total,
      items: verifiedItems,
    };

    res.status(201).json(confirmation);
  });

  // In-memory hourly order-limit tracker (per normalized phone & per IP)
  const phoneHourlyOrders = new Map<string, number[]>();
  const ipHourlyOrders = new Map<string, number[]>();
  const HOUR_MS = 60 * 60 * 1000;

  function pruneAndCountHourly(
    store: Map<string, number[]>,
    key: string,
    now: number,
  ): number[] {
    if (store.size > 4000) {
      for (const [k, list] of store.entries()) {
        const fresh = list.filter((t) => now - t < HOUR_MS);
        if (fresh.length === 0) store.delete(k);
        else store.set(k, fresh);
      }
    }
    const existingList = (store.get(key) || []).filter((t) => now - t < HOUR_MS);
    store.set(key, existingList);
    return existingList;
  }

  function escapeTelegramHtml(val: string): string {
    return val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function normalizePhoneDigits(raw: string): string {
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('880') && digits.length >= 13) return `0${digits.slice(3)}`;
    if (digits.startsWith('88') && digits.length >= 12) return digits.slice(2);
    return digits;
  }

  async function sendTelegramMessage(htmlText: string): Promise<{ sent: boolean; configured: boolean; error?: string }> {
    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();
    if (!token || !chatId) {
      return { sent: false, configured: false };
    }
    try {
      const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlText,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });
      if (!resp.ok) {
        return { sent: false, configured: true, error: `Telegram HTTP ${resp.status}` };
      }
      return { sent: true, configured: true };
    } catch {
      return { sent: false, configured: true, error: 'Telegram network error' };
    }
  }

  app.post('/api/orders/check-limit', orderRateLimiter, (req, res) => {
    const { phone, maxOrdersPerHour, record } = (req.body || {}) as {
      phone?: unknown;
      maxOrdersPerHour?: unknown;
      record?: unknown;
    };
    const rawPhone = typeof phone === 'string' ? phone : '';
    const phoneKey = normalizePhoneDigits(rawPhone);
    const capRaw = Number(maxOrdersPerHour);
    const maxCap = Number.isFinite(capRaw)
      ? Math.max(1, Math.min(20, Math.floor(capRaw)))
      : 5;

    const now = Date.now();
    const ipKey = req.ip || req.socket.remoteAddress || 'unknown';
    const ipHits = pruneAndCountHourly(ipHourlyOrders, ipKey, now);
    const phoneHits =
      phoneKey.length >= 8 ? pruneAndCountHourly(phoneHourlyOrders, phoneKey, now) : [];

    // Hard IP safety net allows slightly more than per-phone cap for shared Wi-Fi
    const ipCap = Math.max(maxCap * 3, 12);

    if (phoneHits.length >= maxCap) {
      res.json({
        allowed: false,
        reason: 'phone-limit',
        message: 'Maximum order limit reached for this mobile number in the past hour. Please try again shortly.',
        count: phoneHits.length,
        limit: maxCap,
      });
      return;
    }

    if (ipHits.length >= ipCap) {
      res.json({
        allowed: false,
        reason: 'ip-limit',
        message: 'Excessive order requests detected. Please try again shortly.',
        count: ipHits.length,
        limit: ipCap,
      });
      return;
    }

    if (record !== false) {
      ipHits.push(now);
      ipHourlyOrders.set(ipKey, ipHits);
      if (phoneKey.length >= 8) {
        phoneHits.push(now);
        phoneHourlyOrders.set(phoneKey, phoneHits);
      }
    }

    res.json({ allowed: true, count: phoneHits.length, limit: maxCap });
  });

  app.post('/api/orders/notify', orderRateLimiter, async (req, res) => {
    const body = (req.body || {}) as {
      orderId?: unknown;
      customerName?: unknown;
      phone?: unknown;
      areaLabel?: unknown;
      total?: unknown;
      itemCount?: unknown;
      source?: unknown;
    };

    const orderId = typeof body.orderId === 'string' ? body.orderId.trim().slice(0, 32) : '';
    const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 80) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 24) : '';
    const areaLabel = typeof body.areaLabel === 'string' ? body.areaLabel.trim().slice(0, 40) : '';
    const source = typeof body.source === 'string' ? body.source.trim().slice(0, 30) : 'website';
    const total = Math.max(0, Math.round(Number(body.total) || 0));
    const itemCount = Math.max(0, Math.min(99, Math.round(Number(body.itemCount) || 1)));

    if (!orderId || !customerName) {
      res.status(400).json({ sent: false, error: 'Invalid order payload' });
      return;
    }

    const message = [
      `<b>🛍️ New Order — Mallika Fashion House</b>`,
      `Order ID: <b>${escapeTelegramHtml(orderId)}</b>`,
      `Customer: ${escapeTelegramHtml(customerName)}`,
      `Phone: <code>${escapeTelegramHtml(phone || 'N/A')}</code>`,
      `Region: ${escapeTelegramHtml(areaLabel || 'N/A')}`,
      `Item: ${itemCount} items | Total Bill: <b>৳${total.toLocaleString('en-US')}</b>`,
      `Source: ${escapeTelegramHtml(source)}`,
    ].join('\n');

    const result = await sendTelegramMessage(message);
    res.json(result);
  });

  app.post('/api/orders/notify-test', adminCheckRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ ok: false, error: authCheck.error });
      return;
    }
    const result = await sendTelegramMessage(
      `<b>✅ Test alert successful!</b>\nMallika Fashion House A to Z Telegram notifications are successfully connected from the admin panel.`,
    );
    res.json({ ok: result.sent, ...result });
  });

  app.get('/api/ops/integrations-status', adminCheckRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error });
      return;
    }
    const telegramConfigured = Boolean(
      (process.env.TELEGRAM_BOT_TOKEN || '').trim() &&
      (process.env.TELEGRAM_CHAT_ID || '').trim(),
    );
    const steadfastConfigured = Boolean(
      (process.env.STEADFAST_API_KEY || '').trim() &&
      (process.env.STEADFAST_SECRET_KEY || '').trim(),
    );
    res.json({ telegramConfigured, steadfastConfigured });
  });

  app.post('/api/orders/courier-book', adminCheckRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ ok: false, error: authCheck.error });
      return;
    }

    const apiKey = (process.env.STEADFAST_API_KEY || '').trim();
    const secretKey = (process.env.STEADFAST_SECRET_KEY || '').trim();
    if (!apiKey || !secretKey) {
      res.json({
        ok: false,
        configured: false,
        mode: 'manual',
        message: 'Steadfast API Key is not configured in server settings. Enter tracking code manually.',
      });
      return;
    }

    const body = (req.body || {}) as {
      invoice?: unknown;
      recipientName?: unknown;
      recipientPhone?: unknown;
      recipientAddress?: unknown;
      codAmount?: unknown;
      note?: unknown;
    };

    const invoice = typeof body.invoice === 'string' ? body.invoice.trim().slice(0, 40) : '';
    const recipientName = typeof body.recipientName === 'string' ? body.recipientName.trim().slice(0, 100) : '';
    const recipientPhone = normalizePhoneDigits(typeof body.recipientPhone === 'string' ? body.recipientPhone : '');
    const recipientAddress = typeof body.recipientAddress === 'string' ? body.recipientAddress.trim().slice(0, 250) : '';
    const codAmount = Math.max(0, Math.round(Number(body.codAmount) || 0));
    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '';

    if (!invoice || !recipientName || recipientPhone.length < 10 || recipientAddress.length < 5) {
      res.status(400).json({ ok: false, configured: true, error: 'Order invoice, name, valid phone, and address are required.' });
      return;
    }

    try {
      const resp = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          invoice,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          recipient_address: recipientAddress,
          cod_amount: codAmount,
          note,
        }),
      });
      const json = (await resp.json()) as {
        status?: number;
        message?: string;
        consignment?: { consignment_id?: number | string; tracking_code?: string; status?: string };
      };
      if (!resp.ok || (json.status && json.status !== 200)) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: json.message || 'Steadfast Booking failed.',
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        courierName: 'Steadfast',
        consignmentId: String(json.consignment?.consignment_id || ''),
        trackingCode: String(json.consignment?.tracking_code || json.consignment?.consignment_id || ''),
      });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Could not connect to the courier server.',
      });
    }
  });

  // =========================================================
  // Seller Ready to Ship + Steadfast Courier API + Webhook Sync
  // Render or AI Studio-Only in Environment Variable Entering this will make it live
  // =========================================================
  const WEBHOOK_QUEUE_FILE = path.resolve(UPLOADS_DIR, '.steadfast-webhook-events.json');
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  interface SteadfastWebhookEvent {
    id: string;
    invoice: string;
    consignmentId: string;
    trackingCode: string;
    status: 'delivered' | 'returned' | 'cancelled';
    rawStatus: string;
    deliveredAtMs: number;
    holdUntilMs: number;
    receivedAtMs: number;
    acked: boolean;
  }

  function loadWebhookEvents(): SteadfastWebhookEvent[] {
    try {
      if (!WEBHOOK_QUEUE_FILE.startsWith(UPLOADS_DIR + path.sep)) return [];
      if (!fs.existsSync(WEBHOOK_QUEUE_FILE)) return [];
      const raw = fs.readFileSync(WEBHOOK_QUEUE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SteadfastWebhookEvent[]).slice(-200) : [];
    } catch {
      return [];
    }
  }

  function saveWebhookEvents(events: SteadfastWebhookEvent[]): void {
    try {
      if (!WEBHOOK_QUEUE_FILE.startsWith(UPLOADS_DIR + path.sep)) return;
      const tmp = `${WEBHOOK_QUEUE_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(events.slice(-200), null, 2), 'utf8');
      fs.renameSync(tmp, WEBHOOK_QUEUE_FILE);
    } catch {
      // The server will not crash even if local disk write fails
    }
  }

  // Seller/Admin's Ready-to-Ship Request rate limit
  const sellerShipRateLimiter = createRateLimiter(30, 60_000);
  const webhookRateLimiter = createRateLimiter(120, 60_000);

  // 1. From the seller panel "Ready to Ship" Clicking the button triggers this API Call is made
  app.post('/api/seller/ready-to-ship', sellerShipRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminOrSellerIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ ok: false, error: authCheck.error });
      return;
    }

    const body = (req.body || {}) as {
      orderId?: unknown;
      recipientName?: unknown;
      recipientPhone?: unknown;
      recipientAddress?: unknown;
      pickupAddress?: unknown;
      sellerName?: unknown;
      codAmount?: unknown;
      note?: unknown;
    };

    const rawInvoice = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const invoice = rawInvoice.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    const recipientName = typeof body.recipientName === 'string' ? body.recipientName.trim().slice(0, 100) : '';
    const recipientPhone = normalizePhoneDigits(typeof body.recipientPhone === 'string' ? body.recipientPhone : '');
    const recipientAddress = typeof body.recipientAddress === 'string' ? body.recipientAddress.trim().slice(0, 250) : '';
    const pickupAddress = typeof body.pickupAddress === 'string' ? body.pickupAddress.trim().slice(0, 200) : '';
    const sellerName = typeof body.sellerName === 'string' ? body.sellerName.trim().slice(0, 80) : '';
    const codAmount = Math.max(0, Math.round(Number(body.codAmount) || 0));
    const userNote = typeof body.note === 'string' ? body.note.trim().slice(0, 140) : '';

    if (!invoice || !recipientName || recipientPhone.length < 10 || recipientAddress.length < 5) {
      res.status(400).json({
        ok: false,
        error: 'Order ID, customer name, valid phone, and delivery address are required.',
      });
      return;
    }

    // Pickup address is added inside the note so that Steadfast The rider can collect the parcel from the seller's address
    const combinedNote = [
      sellerName ? `Seller: ${sellerName}` : '',
      pickupAddress ? `Pickup: ${pickupAddress}` : '',
      userNote,
    ]
      .filter(Boolean)
      .join(' | ')
      .slice(0, 240);

    const apiKey = (process.env.STEADFAST_API_KEY || '').trim();
    const secretKey = (process.env.STEADFAST_SECRET_KEY || '').trim();
    const defaultCommissionPercent = Math.max(
      0,
      Math.min(50, Number(process.env.DEFAULT_COMMISSION_PERCENT ?? 10) || 10),
    );

    // If Render/On the server still Steadfast API If the key is not set, the ledger will still be created securely with a pending reference
    if (!apiKey || !secretKey) {
      res.json({
        ok: true,
        configured: false,
        mode: 'pending-manual',
        courierName: 'Steadfast',
        consignmentId: '',
        trackingCode: `PENDING-${invoice}`,
        defaultCommissionPercent,
        message:
          'On the server Steadfast API Key has not been set yet. The order Ready to Ship Saved in the ledger as.',
      });
      return;
    }

    try {
      const uniqueInvoice = `${invoice}-${authCheck.uid.slice(0, 6)}`.slice(0, 48);
      const resp = await fetch('https://portal.packzy.com/api/v1/create_order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': apiKey,
          'Secret-Key': secretKey,
        },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          invoice: uniqueInvoice,
          recipient_name: recipientName,
          recipient_phone: recipientPhone,
          recipient_address: recipientAddress,
          cod_amount: codAmount,
          note: combinedNote,
        }),
      });
      const json = (await resp.json()) as {
        status?: number;
        message?: string;
        consignment?: { consignment_id?: number | string; tracking_code?: string; status?: string };
      };
      if (!resp.ok || (json.status && json.status !== 200)) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: json.message || 'Steadfast Courier booking failed.',
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        mode: 'steadfast-live',
        courierName: 'Steadfast',
        consignmentId: String(json.consignment?.consignment_id || ''),
        trackingCode: String(
          json.consignment?.tracking_code || json.consignment?.consignment_id || `SF-${invoice}`,
        ),
        defaultCommissionPercent,
        message: 'Steadfast Parcel booking with courier successful! The rider will collect the item from the seller\'s address.',
      });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Steadfast Could not connect to the server. Please try again in a moment.',
      });
    }
  });

  // 2. Steadfast Delivery Signal (Webhook): The 7-day countdown begins upon product delivery
  app.post('/api/webhooks/steadfast', webhookRateLimiter, (req, res) => {
    const configuredToken = (process.env.STEADFAST_WEBHOOK_TOKEN || '').trim();
    if (!configuredToken) {
      // Webhooks are disabled for security if the token is not set (fail-closed)
      res.status(503).json({ ok: false, error: 'Webhook token is not configured on server.' });
      return;
    }

    const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
    const altHeader = typeof req.headers['x-webhook-token'] === 'string' ? req.headers['x-webhook-token'].trim() : '';
    const providedToken = bearerToken || altHeader;

    const expectedHash = crypto.createHash('sha256').update(configuredToken).digest();
    const providedHash = crypto.createHash('sha256').update(providedToken).digest();
    if (!providedToken || !crypto.timingSafeEqual(expectedHash, providedHash)) {
      res.status(401).json({ ok: false, error: 'Unauthorized webhook request.' });
      return;
    }

    const payload = (req.body || {}) as {
      invoice?: unknown;
      consignment_id?: unknown;
      consignmentId?: unknown;
      tracking_code?: unknown;
      trackingCode?: unknown;
      status?: unknown;
    };

    const rawInvoice = String(payload.invoice || '').trim().slice(0, 64);
    const rawConsignment = String(payload.consignment_id ?? payload.consignmentId ?? '').trim().slice(0, 64);
    const rawTracking = String(payload.tracking_code ?? payload.trackingCode ?? '').trim().slice(0, 80);
    const rawStatus = String(payload.status || '').trim().toLowerCase().slice(0, 40);

    if (!rawInvoice && !rawConsignment && !rawTracking) {
      res.status(400).json({ ok: false, error: 'Missing invoice or tracking reference.' });
      return;
    }

    let normalizedStatus: 'delivered' | 'returned' | 'cancelled' | null = null;
    if (
      rawStatus === 'delivered' ||
      rawStatus === 'delivered_approval_pending' ||
      rawStatus === 'partial_delivered' ||
      rawStatus === 'partial_delivered_approval_pending'
    ) {
      normalizedStatus = 'delivered';
    } else if (rawStatus === 'cancelled' || rawStatus === 'cancelled_approval_pending') {
      normalizedStatus = 'cancelled';
    } else if (rawStatus === 'returned' || rawStatus === 'return' || rawStatus === 'hold') {
      normalizedStatus = 'returned';
    }

    if (!normalizedStatus) {
      // Other intermediate statuses (e.g. in_review, pending) Only accept and return 200
      res.json({ ok: true, ignored: true, rawStatus });
      return;
    }

    const nowMs = Date.now();
    const events = loadWebhookEvents();
    const event: SteadfastWebhookEvent = {
      id: `wh-${nowMs.toString(36)}-${crypto.randomBytes(4).toString('hex')}`,
      invoice: rawInvoice,
      consignmentId: rawConsignment,
      trackingCode: rawTracking,
      status: normalizedStatus,
      rawStatus,
      deliveredAtMs: nowMs,
      holdUntilMs: nowMs + SEVEN_DAYS_MS,
      receivedAtMs: nowMs,
      acked: false,
    };
    events.push(event);
    saveWebhookEvents(events);

    res.json({
      ok: true,
      eventId: event.id,
      status: normalizedStatus,
      holdUntilMs: normalizedStatus === 'delivered' ? event.holdUntilMs : null,
    });
  });

  // 3. Pending from the admin panel Steadfast To sync delivery signals API
  app.get('/api/admin/webhook-events', adminCheckRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ ok: false, error: authCheck.error });
      return;
    }
    const events = loadWebhookEvents();
    res.json({
      ok: true,
      webhookConfigured: Boolean((process.env.STEADFAST_WEBHOOK_TOKEN || '').trim()),
      steadfastConfigured: Boolean(
        (process.env.STEADFAST_API_KEY || '').trim() &&
          (process.env.STEADFAST_SECRET_KEY || '').trim(),
      ),
      pendingEvents: events.filter((e) => !e.acked),
      recentCount: events.length,
    });
  });

  app.post('/api/admin/webhook-events/ack', adminCheckRateLimiter, async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ ok: false, error: authCheck.error });
      return;
    }
    const body = (req.body || {}) as { eventIds?: unknown };
    const ids = Array.isArray(body.eventIds)
      ? new Set(body.eventIds.filter((x): x is string => typeof x === 'string'))
      : new Set<string>();
    if (ids.size === 0) {
      res.json({ ok: true, updated: 0 });
      return;
    }
    const events = loadWebhookEvents();
    let updated = 0;
    for (const ev of events) {
      if (ids.has(ev.id) && !ev.acked) {
        ev.acked = true;
        updated += 1;
      }
    }
    saveWebhookEvents(events);
    res.json({ ok: true, updated });
  });

  // Return clean 404 JSON for unknown /api/* endpoints in both dev and production
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve Web App Manifest with the standard MIME type on all browsers/phones
  app.get('/manifest.webmanifest', (_req, res, next) => {
    const publicManifest = path.resolve(__dirname, 'public', 'manifest.webmanifest');
    const distManifest = path.resolve(__dirname, 'dist', 'manifest.webmanifest');
    const manifestPath = fs.existsSync(distManifest) ? distManifest : publicManifest;
    if (!fs.existsSync(manifestPath)) {
      next();
      return;
    }
    res
      .status(200)
      .setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
      .setHeader('Cache-Control', 'public, max-age=3600')
      .sendFile(manifestPath);
  });

  const httpServer = http.createServer(app);
  // Prevent reverse-proxy 502 Bad Gateway drops caused by Node's 5s default keepAliveTimeout
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  httpServer.requestTimeout = 60_000;

  if (process.env.NODE_ENV !== 'production') {
    const isHmrDisabled =
      process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled ? false : true,
        ws: isHmrDisabled ? false : { server: httpServer },
        watch: isHmrDisabled ? null : {},
      },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      const accept = String(req.headers.accept || '');
      const wantsNonHtml =
        accept.length > 0 &&
        !accept.includes('text/html') &&
        !accept.includes('*/*');
      if (
        req.method === 'GET' &&
        (req.path === '/' || req.path === '/index.html') &&
        !wantsNonHtml
      ) {
        try {
          const indexPath = path.resolve(__dirname, 'index.html');
          const rawTemplate = await fs.promises.readFile(indexPath, 'utf8');
          const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
          const snapshot = await getPublishedSeoSnapshot();
          const finalHtml = injectSeoIntoHtml(transformed, req, snapshot);
          res
            .status(200)
            .set({
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .send(finalHtml);
          return;
        } catch (err) {
          vite.ssrFixStacktrace(err as Error);
          next(err);
          return;
        }
      }
      next();
    });

    if (isHmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const mod = await vite.transformRequest('/@vite/client');
          if (!mod?.code) {
            next();
            return;
          }
          const patched = mod.code
            .replace(
              'transport.connect(createHMRHandler(handleMessage));',
              '/* HMR WebSocket disabled in this environment */',
            )
            .replace(
              /async connect\(handlers\)\s*\{\s*try\s*\{\s*await wsTransport\.connect\(handlers\);/,
              'async connect(handlers) { return; try { await wsTransport.connect(handlers);',
            );
          res
            .status(200)
            .set({
              'Content-Type': 'text/javascript; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '7d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', async (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      try {
        const indexPath = path.join(distDir, 'index.html');
        const rawHtml = await fs.promises.readFile(indexPath, 'utf8');
        const snapshot = await getPublishedSeoSnapshot();
        const finalHtml = injectSeoIntoHtml(rawHtml, req, snapshot);
        res
          .status(200)
          .set({
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache',
          })
          .send(finalHtml);
      } catch {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  // Global Express error handler — prevents hung connections and gateway timeouts
  app.use(
    (
      err: { status?: number; statusCode?: number; type?: string; message?: string },
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (res.headersSent) return;
      const status =
        typeof err.status === 'number'
          ? err.status
          : typeof err.statusCode === 'number'
            ? err.statusCode
            : err.type === 'entity.parse.failed'
              ? 400
              : 500;
      if (status >= 500) {
        console.error('Server error:', err.message || err);
      }
      if (req.path.startsWith('/api/')) {
        res.status(status).json({
          error:
            err.type === 'entity.too.large'
              ? 'Request size exceeds the specified limit.'
              : err.type === 'entity.parse.failed'
                ? 'Invalid JSON Request sent.'
                : 'Temporary server issue. Please try again.',
        });
        return;
      }
      res.status(status).type('text/plain; charset=utf-8').send('Temporary server error');
    },
  );

  httpServer.on('error', (err: NodeJS.ErrnoException) => {
    console.error('HTTP server error:', err.message);
    if (err.code === 'EADDRINUSE') {
      process.exit(1);
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Mallika Fashion House A to Z (Mallika Fashion House A to Z) server listening on http://0.0.0.0:${PORT}`,
    );
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection on server:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception on server:', err);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
