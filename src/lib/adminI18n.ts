// Admin panel English / Bengali language dictionary
export type AdminLang = 'en' | 'bn';

export const ADMIN_LANG_STORAGE_KEY = 'mfh_admin_lang_v2';

export function loadSavedAdminLang(): AdminLang {
  try {
    const val = window.localStorage.getItem(ADMIN_LANG_STORAGE_KEY);
    return val === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

export function saveAdminLang(lang: AdminLang): void {
  try {
    window.localStorage.setItem(ADMIN_LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors when localStorage is unavailable
  }
}

// Helper for formatting numbers in English or Bengali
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
    translating: string;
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
      'ওয়েবসাইটের ঠিকানা, মোবাইল, ইমেইল, পণ্য ও ডিজাইন পরিবর্তন করতে অনুমোদিত অ্যাডমিন গুগল অ্যাকাউন্ট দিয়ে সাইন-ইন করুন।',
    loginBtn: 'গুগল দিয়ে লগইন করুন',
    signingIn: 'লগইন হচ্ছে...',
    restrictedTitle: 'অ্যাডমিন প্রবেশাধিকার সংরক্ষিত',
    restrictedSubtitle: 'এই অ্যাকাউন্টটি অ্যাডমিন প্যানেলের জন্য অনুমোদিত নয়।',
    switchBtnLabel: 'English',
    translating: 'অনুবাদ হচ্ছে...',
    groups: {
      dashboardOrders: 'ড্যাশবোর্ড ও অর্ডার',
      productsMarketing: 'পণ্য ও বিপণন',
      financeOps: 'হিসাব ও পরিচালনা',
      designSeo: 'ওয়েবসাইট ডিজাইন ও এসইও',
    },
    items: {
      dashboard: 'সারাংশ ড্যাশবোর্ড',
      orders: 'অর্ডার ব্যবস্থাপনা',
      incomplete: 'অসম্পূর্ণ অর্ডার',
      customers: 'ক্রেতা তালিকা',
      'cash-memo': 'ক্যাশ মেমো ও পিডিএফ',
      products: 'পণ্য, মূল্য ও ছবি',
      'stock-search': 'স্মার্ট স্টক ও অনুসন্ধান',
      sellers: 'সেলার ও শপ অনুমোদন',
      campaigns: 'বিশেষ ছাড় ও অফার',
      quizzes: 'কুইজ ও কুপন পুরস্কার',
      marketing: 'বিপণন ও ল্যান্ডিং পেজ',
      reviews: 'ক্রেতার রিভিউ ও ভিজিটর',
      'seller-ledger': 'সেলার লেজার ও পেআউট',
      finance: 'লাভ-ক্ষতি ও খরচ',
      'monthly-report': 'মাসিক হিসাব ও পিডিএফ',
      operations: 'সেটিংস ও ব্যাকআপ',
      notes: 'নোট ও রিমাইন্ডার',
      'admin-access': 'অ্যাডমিন জিমেইল ও ভূমিকা',
      contact: 'নাম, ঠিকানা ও যোগাযোগ',
      banner: 'চলমান ব্যানার ও স্ট্রিপ',
      hero: 'হিরো সেকশন ও ছবি',
      theme: 'রঙের থিম ও প্যালেট',
      layout: 'কার্ড ও গ্রিড লেআউট',
      lookbook: 'পুতুল লুকবুক ও ডিজাইন',
      seo: 'এসইও ও গুগল অনুসন্ধান',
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
    translating: 'Translating...',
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
      lookbook: 'Doll Lookbook Editor',
      seo: 'SEO & Search Engines',
    },
  },
};
