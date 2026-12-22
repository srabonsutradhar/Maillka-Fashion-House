// অ্যাডমিন প্যানেলের বাংলা / English ভাষা পরিবর্তনের ডিকশনারি
export type AdminLang = 'bn' | 'en';

export const ADMIN_LANG_STORAGE_KEY = 'mfh_admin_lang_v1';

export function loadSavedAdminLang(): AdminLang {
  try {
    const val = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
    return val === 'en' ? 'en' : 'bn';
  } catch {
    return 'bn';
  }
}

export function saveAdminLang(lang: AdminLang): void {
  try {
    window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, lang);
  } catch {
    // স্টোরেজ বন্ধ থাকলেও অ্যাপ চলবে
  }
}

// সংখ্যা বাংলা বা ইংরেজি ফরম্যাটে দেখানোর হেল্পার
export function fmtAdminNum(value: number, lang: AdminLang): string {
  return value.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US');
}

export function fmtAdminBDT(value: number, lang: AdminLang): string {
  return `৳${Math.round(Number(value) || 0).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}`;
}

export const ADMIN_SHELL_TEXT: Record<
  AdminLang,
  {
    studioSubtitle: string;
    adminMenuAria: string;
    backToProfile: string;
    profileShort: string;
    logout: string;
    unsavedPreview: string;
    saveDraft: string;
    publishLive: string;
    publishing: string;
    close: string;
    closeAria: string;
    loginTitle: string;
    loginSubtitle: string;
    loginBtn: string;
    signingIn: string;
    restrictedTitle: string;
    restrictedSubtitle: string;
    switchBtnLabel: string;
    groups: {
      dashboardOrders: string;
      productsMarketing: string;
      financeOps: string;
      designSeo: string;
    };
    items: Record<string, string>;
  }
> = {
  bn: {
    studioSubtitle: 'অ্যাডমিন স্টুডিও',
    adminMenuAria: 'অ্যাডমিন মেনু',
    backToProfile: 'প্রোফাইলে ফিরে যান',
    profileShort: 'প্রোফাইল',
    logout: 'লগআউট করুন',
    unsavedPreview: 'প্রিভিউ পরিবর্তন (অপ্রকাশিত)',
    saveDraft: 'ড্রাফট সেভ',
    publishLive: 'লাইভ পাবলিশ করুন',
    publishing: 'পাবলিশ হচ্ছে...',
    close: 'বন্ধ করুন',
    closeAria: 'অ্যাডমিন প্যানেল বন্ধ করুন',
    loginTitle: 'অ্যাডমিন স্টুডিও লগইন',
    loginSubtitle:
      'ওয়েবসাইটের ঠিকানা, মোবাইল, ইমেইল, পণ্য ও ডিজাইন পরিবর্তন করতে অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।',
    loginBtn: 'Google দিয়ে লগইন করুন',
    signingIn: 'লগইন হচ্ছে...',
    restrictedTitle: 'অ্যাডমিন অ্যাক্সেস সংরক্ষিত',
    restrictedSubtitle: 'এই অ্যাকাউন্টটি অ্যাডমিন প্যানেলের জন্য অনুমোদিত নয়।',
    switchBtnLabel: 'EN',
    groups: {
      dashboardOrders: 'ড্যাশবোর্ড ও অর্ডার',
      productsMarketing: 'পণ্য ও মার্কেটিং',
      financeOps: 'হিসাব ও অপারেশনস',
      designSeo: 'ওয়েবসাইট ডিজাইন ও SEO',
    },
    items: {
      dashboard: 'সারাংশ ড্যাশবোর্ড',
      orders: 'অর্ডার ম্যানেজমেন্ট',
      incomplete: 'অসম্পূর্ণ অর্ডার',
      customers: 'কাস্টমার CRM',
      'cash-memo': 'ক্যাশ মেমো ও PDF',
      products: 'পণ্য, রেট ও ছবি',
      'stock-search': 'স্মার্ট স্টক ও সার্চ',
      sellers: 'সেলার ও শপ অনুমোদন',
      campaigns: 'বিশেষ ডিসকাউন্ট ও অফার',
      quizzes: 'কুইজ ও কুপন পুরস্কার',
      marketing: 'মার্কেটিং ও ল্যান্ডিং পেজ',
      reviews: 'ক্রেতার রিভিউ ও ভিজিটর',
      'seller-ledger': 'সেলার লেজার ও পেআউট',
      finance: 'লাভ-ক্ষতি ও খরচ',
      'monthly-report': 'মাসিক হিসাব ও PDF সিট',
      operations: 'সেটিংস ও ব্যাকআপ',
      notes: 'নোট ও রিমাইন্ডার',
      'admin-access': 'অ্যাডমিন জিমেইল ও রোল',
      contact: 'নাম, ঠিকানা ও যোগাযোগ',
      banner: 'চলমান ব্যানার ও মাঝের স্ট্রিপ',
      hero: 'হিরো সেকশন ও ছবি',
      theme: 'কালার থিম ও প্যালেট',
      layout: 'কার্ড ও গ্রিড লেআউট',
      seo: 'SEO ও গুগল সার্চ',
    },
  },
  en: {
    studioSubtitle: 'Admin Studio',
    adminMenuAria: 'Admin Menu',
    backToProfile: 'Back to Profile',
    profileShort: 'Profile',
    logout: 'Sign Out',
    unsavedPreview: 'Unsaved Preview',
    saveDraft: 'Save Draft',
    publishLive: 'Publish Live',
    publishing: 'Publishing...',
    close: 'Close',
    closeAria: 'Close Admin Panel',
    loginTitle: 'Admin Studio Sign In',
    loginSubtitle:
      'Sign in with an authorized admin Google account to manage store details, products, orders, payouts, and design.',
    loginBtn: 'Sign in with Google',
    signingIn: 'Signing in...',
    restrictedTitle: 'Admin Access Restricted',
    restrictedSubtitle: 'This account is not authorized to access the admin panel.',
    switchBtnLabel: 'বাংলা',
    groups: {
      dashboardOrders: 'Dashboard & Orders',
      productsMarketing: 'Products & Marketing',
      financeOps: 'Ledger & Operations',
      designSeo: 'Design & SEO',
    },
    items: {
      dashboard: 'Overview Dashboard',
      orders: 'Order Management',
      incomplete: 'Incomplete Orders',
      customers: 'Customer CRM',
      'cash-memo': 'Cash Memo & PDF',
      products: 'Products & Pricing',
      'stock-search': 'Smart Stock & Search',
      sellers: 'Sellers & Shop Approval',
      campaigns: 'Discounts & Campaigns',
      quizzes: 'Quiz & Coupon Rewards',
      marketing: 'Marketing & Landing Pages',
      reviews: 'Reviews & Visitors',
      'seller-ledger': 'Seller Ledger & Payouts',
      finance: 'Profit, Loss & Expenses',
      'monthly-report': 'Monthly Report & PDF',
      operations: 'Settings & Backup',
      notes: 'Notes & Reminders',
      'admin-access': 'Admin Access & Roles',
      contact: 'Store Contact & Info',
      banner: 'Marquee & Banner',
      hero: 'Hero Section & Media',
      theme: 'Color Theme & Palette',
      layout: 'Card & Grid Layout',
      seo: 'SEO & Search Engines',
    },
  },
};
