import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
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
  'bedsheet',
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
  storeName: 'Mallika Fashion House',
  storeAddress: 'House 24, Road 11, Banani, Dhaka-1213',
  storePhone: '+880 1711-004455',
  storeEmail: 'concierge@mallikafashion.com',
  heroImage: '/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg',
  seoTitle: 'Mallika Fashion House – Couture & Heritage Apparel',
  seoDescription:
    'Shop handwoven Dhakai Jamdani sarees, embroidered 3-piece sets, Panjabis, cotton tees, muslin ornas, and cotton bedsheets at Mallika Fashion House.',
  seoKeywords:
    'Mallika Fashion House, মল্লিকা ফ্যাশন হাউস, Maillka Fashion House, Dhakai Jamdani saree, three piece Bangladesh, Panjabi, muslin orna, cotton bedsheet, boutique Dhaka',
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
      fetch(`${baseFirestore}/storeSettings/published`),
      fetch(`${baseFirestore}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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

function resolveBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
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
  if (!maybeRelative) return `${baseUrl}/assets/aistudio/FB_IMG_1796660949185_70f0e639.jpg`;
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  return `${baseUrl}${maybeRelative.startsWith('/') ? '' : '/'}${maybeRelative}`;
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
        alternateName: ['মল্লিকা ফ্যাশন হাউস', 'Maillka Fashion House', 'Mallika Fashion House'],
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
        alternateName: ['মল্লিকা ফ্যাশন হাউস', 'Maillka Fashion House'],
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
              availability: p.stockStatus.includes('শেষ')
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
    .replace(/<meta\s+[^>]*property=["']og:(?:type|url|site_name|title|description|image)["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>/gi, '');

  return cleaned.replace(/<\/head>/i, `    ${headTags}\n  </head>`);
}

async function verifyAdminIdToken(
  authHeader: string | undefined,
): Promise<
  | { ok: true; uid: string; email: string; isMainOwner: boolean }
  | { ok: false; error: string }
> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'অ্যাডমিন অনুমোদন টোকেন পাওয়া যায়নি।' };
  }
  if (!FIREBASE_CONFIG?.apiKey) {
    return { ok: false, error: 'Firebase কনফিগারেশন পাওয়া যায়নি।' };
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { ok: false, error: 'অবৈধ টোকেন।' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );

    if (!lookupRes.ok) {
      return { ok: false, error: 'অ্যাডমিন সেশন যাচাই করা যায়নি। পুনরায় লগইন করুন।' };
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
      return { ok: false, error: 'যাচাইকৃত ইমেইলসহ লগইন প্রয়োজন।' };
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
      });
      if (adminEmailRes.ok) {
        return { ok: true, uid: user.localId, email: normalizedEmail, isMainOwner: false };
      }
    }

    // Check /admins/{uid} document using caller's verified ID token
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_CONFIG.projectId)}/databases/${encodeURIComponent(FIREBASE_CONFIG.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(user.localId)}`;
    const adminCheckRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (adminCheckRes.ok) {
      return { ok: true, uid: user.localId, email: normalizedEmail, isMainOwner: false };
    }

    return { ok: false, error: 'এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।' };
  } catch {
    return { ok: false, error: 'অ্যাডমিন যাচাইকরণে সমস্যা হয়েছে।' };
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Serve uploaded product pictures securely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/seo/refresh-cache', async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error });
      return;
    }
    seoCache = null;
    await getPublishedSeoSnapshot();
    res.json({ ok: true });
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
  });

  // Google Search Console HTML File Verification support
  app.get(/^\/(google[a-zA-Z0-9_-]{4,64}\.html)$/, async (req, res, next) => {
    const requestedFile = req.params[0];
    const snapshot = await getPublishedSeoSnapshot();
    if (snapshot.googleVerificationFile && requestedFile === snapshot.googleVerificationFile) {
      res
        .type('text/html; charset=utf-8')
        .send(`google-site-verification: ${requestedFile}`);
      return;
    }
    next();
  });

  app.post('/api/admin/verify', async (req, res) => {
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
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const { targetLanguage, strings } = req.body as {
        targetLanguage?: string;
        strings?: Record<string, string>;
      };

      const cleanLang = typeof targetLanguage === 'string' ? targetLanguage.trim().slice(0, 60) : '';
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
          error: 'অনুবাদ সেবা চালানোর জন্য GEMINI_API_KEY কনফিগার করা নেই।',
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
        'gemini-3.5-flash-lite',
        'gemini-4-hydrogen',
        'gemini-3.5-flash-lite',
      ] as const;

      for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
        const modelName = modelsToTry[attempt];
        const thinkingLevel =
          modelName === 'gemini-3.5-flash-lite'
            ? ThinkingLevel.MINIMAL
            : ThinkingLevel.LOW;
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: `Translate each item's "s" text into ${cleanLang} for a luxury fashion boutique storefront. Preserve the exact numeric "i" index for every item, keep numbers/currency symbols appropriate, and return all ${compactInput.length} items.\n\nInput:\n${JSON.stringify(compactInput)}`,
            config: {
              thinkingConfig: { thinkingLevel },
              systemInstruction:
                'You are an expert luxury fashion copy translator. Translate every provided item accurately into the requested target language while returning matching index numbers.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        i: { type: Type.INTEGER },
                        t: { type: Type.STRING },
                      },
                      required: ['i', 't'],
                    },
                  },
                },
                required: ['items'],
              },
            },
          });
          responseText = (response.text ?? '{}').trim();
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
          if (attempt === modelsToTry.length - 1) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }

      if (lastError) {
        throw lastError;
      }

      const rawText = responseText;
      const parsed = JSON.parse(rawText) as {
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
        rawMessage.includes('429');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'অনুবাদ সার্ভার সাময়িকভাবে ব্যস্ত রয়েছে, অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।'
          : 'অনুবাদ প্রক্রিয়ায় সমস্যা হয়েছে।',
      });
    }
  });

  app.post('/api/upload-image', async (req, res) => {
    const authCheck = await verifyAdminIdToken(req.headers.authorization);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.error });
      return;
    }

    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'ছবির ডাটা পাওয়া যায়নি।' });
      return;
    }

    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl.trim(),
    );
    if (!match) {
      res.status(400).json({
        error: 'শুধুমাত্র JPG, PNG অথবা WebP ছবি আপলোড করা যাবে।',
      });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
      res.status(400).json({
        error: 'ছবির আকার ২.৫ মেগাবাইটের মধ্যে হতে হবে।',
      });
      return;
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      res.status(400).json({ error: 'অকার্যকর ছবির ফরম্যাট।' });
      return;
    }

    const filename = `mfh-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'অকার্যকর ফাইল পাথ।' });
      return;
    }

    await fs.promises.writeFile(resolvedPath, buffer);
    res.status(201).json({ url: `/uploads/${filename}` });
  });

  app.post('/api/style-advice', async (req, res) => {
    try {
      const { occasion, budget, preference, catalog, languageName } = req.body as {
        occasion?: string;
        budget?: string;
        preference?: string;
        languageName?: string;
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

      const targetLang =
        typeof languageName === 'string' && languageName.trim()
          ? languageName.trim().slice(0, 60)
          : 'Bengali';

      if (!occasion?.trim() && !preference?.trim()) {
        res.status(400).json({
          error: 'অনুগ্রহ করে অন্তত উপলক্ষ বা পছন্দের বিবরণ লিখুন।',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'এআই পরামর্শক চালানোর জন্য GEMINI_API_KEY কনফিগার করা নেই। Settings > Secrets প্যানেল থেকে কী যাচাই করুন।',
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
- Occasion: ${occasion?.trim() || 'Not specified'}
- Budget: ${budget?.trim() || 'Flexible'}
- Preferences: ${preference?.trim() || 'Not specified'}

Current "মল্লিকা ফ্যাশন হাউস" catalog:
${JSON.stringify(catalogSummary, null, 2)}
`;

      const advisorModelsToTry = [
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      ] as const;

      let rawText = '{}';
      let lastAdvisorError: unknown = null;

      for (let attempt = 0; attempt < advisorModelsToTry.length; attempt++) {
        const { model, thinkingLevel } = advisorModelsToTry[attempt];
        try {
          const response = await ai.models.generateContent({
            model,
            contents: userQuery,
            config: {
              thinkingConfig: { thinkingLevel },
              systemInstruction:
                `You are a refined, experienced luxury fashion & wardrobe stylist for "মল্লিকা ফ্যাশন হাউস" (Mallika Fashion House). Select 2 to 3 best-matching products strictly from the provided catalog (productId must match an exact catalog id). Write your entire response naturally and fluently in ${targetLang}, including realistic color, fabric, and pairing tips.`,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  summary: {
                    type: Type.STRING,
                    description:
                      `2-3 sentence overall style advice tailored to the customer's occasion and budget in ${targetLang}.`,
                  },
                  stylingTips: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description:
                      `3 concise, practical outfit and styling tips in ${targetLang}.`,
                  },
                  recommendations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        productId: {
                          type: Type.STRING,
                          description: 'Exact catalog product id.',
                        },
                        reason: {
                          type: Type.STRING,
                          description:
                            `1-2 sentence explanation of why this item fits the occasion and budget in ${targetLang}.`,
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
          });
          rawText = (response.text ?? '{}').trim();
          lastAdvisorError = null;
          break;
        } catch (err) {
          lastAdvisorError = err;
          if (attempt === advisorModelsToTry.length - 1) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
        }
      }

      if (lastAdvisorError) {
        throw lastAdvisorError;
      }

      const parsed = JSON.parse(rawText);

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
        rawMessage.includes('429');
      res.status(isBusy ? 503 : 500).json({
        error: isBusy
          ? 'এআই পরামর্শক সার্ভার এই মুহূর্তে অতিরিক্ত ব্যস্ত রয়েছে, অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
          : 'এই মুহূর্তে এআই পরামর্শ তৈরি করা যায়নি, অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।',
      });
    }
  });

  app.post('/api/orders', (req, res) => {
    const {
      customerName,
      phone,
      area,
      address,
      deliveryNote,
      items,
    } = req.body as {
      customerName?: string;
      phone?: string;
      area?: 'dhaka' | 'outside';
      address?: string;
      deliveryNote?: string;
      items?: {
        productId: string;
        size: string;
        colorName: string;
        quantity: number;
      }[];
    };

    if (!customerName?.trim() || !phone?.trim() || !address?.trim()) {
      res.status(400).json({
        error: 'ক্রেতার নাম, ফোন নম্বর এবং সম্পূর্ণ ঠিকানা আবশ্যক।',
      });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'কার্টে কোনো পণ্য নেই।' });
      return;
    }

    const productMap = new Map(PRODUCTS.map((p) => [p.id, p]));
    const verifiedItems = [];
    let subtotal = 0;

    for (const item of items) {
      const product = productMap.get(item.productId);
      const qty = Math.max(1, Math.min(50, Math.floor(Number(item.quantity) || 1)));
      if (!product) {
        res.status(400).json({ error: 'অকার্যকর পণ্য পাওয়া গেছে।' });
        return;
      }
      const lineTotal = product.price * qty;
      subtotal += lineTotal;
      verifiedItems.push({
        productId: product.id,
        name: product.name,
        size: item.size || product.sizes[0],
        colorName: item.colorName || product.colors[0].name,
        quantity: qty,
        unitPrice: product.price,
        lineTotal,
      });
    }

    const freeDeliveryThreshold = 2500;
    const baseDeliveryFee = area === 'outside' ? 130 : 70;
    const deliveryFee = subtotal >= freeDeliveryThreshold ? 0 : baseDeliveryFee;
    const total = subtotal + deliveryFee;

    const orderNum = Math.floor(1000 + Math.random() * 9000);
    const confirmation = {
      orderId: `MFH-${orderNum}`,
      createdAt: new Date().toLocaleString('bn-BD', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      customerName: customerName.trim(),
      phone: phone.trim(),
      areaLabel: area === 'outside' ? 'ঢাকার বাইরে' : 'ঢাকার ভেতরে',
      address: address.trim(),
      deliveryNote: deliveryNote?.trim() || '',
      paymentMethod: 'ক্যাশ অন ডেলিভারি',
      subtotal,
      deliveryFee,
      total,
      items: verifiedItems,
    };

    res.status(201).json(confirmation);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      if (
        req.method === 'GET' &&
        (req.path === '/' || req.path === '/index.html') &&
        req.headers.accept?.includes('text/html')
      ) {
        try {
          const indexPath = path.resolve(__dirname, 'index.html');
          const rawTemplate = await fs.promises.readFile(indexPath, 'utf8');
          const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
          const snapshot = await getPublishedSeoSnapshot();
          const finalHtml = injectSeoIntoHtml(transformed, req, snapshot);
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
          return;
        } catch (err) {
          vite.ssrFixStacktrace(err as Error);
          next(err);
          return;
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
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
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(finalHtml);
      } catch {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`মল্লিকা ফ্যাশন হাউস (Mallika Fashion House) server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
