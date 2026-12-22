import { useMemo, useState, type FormEvent } from 'react';
import { type User } from 'firebase/auth';
import {
  Camera,
  Check,
  Edit3,
  Globe,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AVAILABLE_STUDIO_IMAGES,
  CATEGORIES,
  KIDS_AGE_GROUPS,
  formatBDT,
} from '../../data/products';
import { uploadProductImageFromDevice } from '../../lib/imageUpload';
import {
  deleteProductFromFirestore,
  publishAllDraftProducts,
  saveProductToFirestore,
} from '../../lib/storeSync';
import type { CategoryKey, Product, ProductColor } from '../../types/store';
import { ResilientImage } from '../ResilientImage';

interface AdminProductsTabProps {
  user: User;
  products: Product[];
  uploadingTarget: string | null;
  setUploadingTarget: (target: string | null) => void;
  editingProduct: Product | null;
  setEditingProduct: (product: Product | null) => void;
  isModerator?: boolean;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const EMPTY_PRODUCT: Product = {
  id: '',
  name: '',
  englishKeywords: '',
  category: 'saree-threepiece',
  categoryLabel: 'Saree & 3-Piece',
  subCategory: 'Heritage Saree',
  price: 1500,
  originalPrice: null,
  image: AVAILABLE_STUDIO_IMAGES[1].url,
  shortDescription: '',
  description: '',
  fabric: '100% Combed Cotton',
  careNote: 'Hand wash separately in cold water with mild detergent.',
  sizes: ['M', 'L', 'XL'],
  colors: [{ name: 'Deep Crimson', hex: '#881337' }],
  stockStatus: 'In Stock',
  featuredTag: '',
  published: true,
  sortOrder: 50,
};

const ADMIN_CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'all', label: 'সব পণ্য' },
  { key: 'saree-threepiece', label: 'শাড়ি ও থ্রি-পিস' },
  { key: 'tshirt-pant', label: 'টি-শার্ট ও প্যান্ট' },
  { key: 'apparel-orna', label: 'পাঞ্জাবি, কুর্তি ও ওড়না' },
  { key: 'kids', label: 'বাচ্চাদের জোন' },
  { key: 'bedsheet', label: 'খাটের চাদর' },
  { key: 'electronics', label: 'ইলেকট্রনিক্স' },
  { key: 'accessories', label: 'ব্যাগ ও অ্যাক্সেসরিজ' },
  { key: 'beauty-care', label: 'বিউটি ও কেয়ার' },
  { key: 'home-living', label: 'হোম ও লিভিং' },
  { key: 'other', label: 'অন্যান্য' },
];

export function AdminProductsTab({
  user,
  products,
  uploadingTarget,
  setUploadingTarget,
  editingProduct,
  setEditingProduct,
  isModerator = false,
  onSuccess,
  onError,
}: AdminProductsTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryKey>('all');
  const [sizesInput, setSizesInput] = useState('');
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [quickRates, setQuickRates] = useState<Record<string, string>>({});
  const [quickCostRates, setQuickCostRates] = useState<Record<string, string>>({});
  const [photoManagerProductId, setPhotoManagerProductId] = useState<string | null>(
    null,
  );

  const draftCount = products.filter((p) => p.published === false).length;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.fabric.toLowerCase().includes(q) ||
        p.englishKeywords.toLowerCase().includes(q)
      );
    });
  }, [products, categoryFilter, searchQuery]);

  const openEditProduct = (product: Product) => {
    setEditingProduct({
      ...product,
      colors: product.colors.map((c) => ({ ...c })),
      sizes: [...product.sizes],
    });
    setSizesInput(product.sizes.join(', '));
    setIsNewProduct(false);
    onError('');
  };

  const openCreateProduct = () => {
    const newId = `mfh-item-${Date.now().toString().slice(-6)}`;
    const base = {
      ...EMPTY_PRODUCT,
      id: newId,
      sortOrder: products.length + 1,
    };
    setEditingProduct(base);
    setSizesInput(base.sizes.join(', '));
    setIsNewProduct(true);
    onError('');
  };

  const handleSaveProduct = async (publishNow: boolean, e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!editingProduct) return;

    if (!editingProduct.name.trim()) {
      onError('পণ্যের নাম লিখুন।');
      return;
    }
    if (Number(editingProduct.price) < 1) {
      onError('পণ্যের সঠিক মূল্য (৳) লিখুন।');
      return;
    }

    const parsedSizes = sizesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const catInfo = CATEGORIES.find((c) => c.key === editingProduct.category);
    const updatedProduct: Product = {
      ...editingProduct,
      categoryLabel: catInfo ? catInfo.label : editingProduct.categoryLabel,
      sizes: parsedSizes.length > 0 ? parsedSizes : ['স্ট্যান্ডার্ড'],
      colors:
        editingProduct.colors.length > 0
          ? editingProduct.colors
          : [{ name: 'ডিফল্ট', hex: '#1C1917' }],
    };

    setSavingProduct(true);
    onError('');
    try {
      await saveProductToFirestore(updatedProduct, user.uid, publishNow);
      setEditingProduct(null);
      onSuccess(
        publishNow
          ? 'পণ্যটি সেভ ও লাইভ পাবলিশ হয়েছে — ক্রেতারা এখনই দেখতে পাচ্ছেন।'
          : 'পণ্যটি ড্রাফট হিসেবে সংরক্ষিত হয়েছে।',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'পণ্য সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickRateSave = async (product: Product) => {
    const raw = quickRates[product.id];
    const nextPrice = Math.round(Number(raw));
    if (!Number.isFinite(nextPrice) || nextPrice < 1) {
      onError('সঠিক রেট (১ টাকা বা তার বেশি) লিখুন।');
      return;
    }
    onError('');
    try {
      await saveProductToFirestore(
        { ...product, price: nextPrice },
        user.uid,
        product.published !== false,
      );
      setQuickRates((prev) => {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      });
      onSuccess(
        `"${product.name}"-এর নতুন রেট (${formatBDT(nextPrice, 'bn')}) লাইভ আপডেট হয়েছে।`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'রেট আপডেট করা যায়নি।');
    }
  };

  const handleQuickCostSave = async (product: Product) => {
    const raw = quickCostRates[product.id];
    const nextCost = Math.round(Number(raw));
    if (!Number.isFinite(nextCost) || nextCost < 0) {
      onError('সঠিক কেনা দাম (০ বা তার বেশি) লিখুন।');
      return;
    }
    onError('');
    try {
      await saveProductToFirestore(
        { ...product, costPrice: nextCost },
        user.uid,
        product.published !== false,
      );
      setQuickCostRates((prev) => {
        const copy = { ...prev };
        delete copy[product.id];
        return copy;
      });
      onSuccess(
        `"${product.name}"-এর প্রতি পিস কেনা দাম (${formatBDT(nextCost, 'bn')}) সংরক্ষিত হয়েছে।`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'কেনা দাম আপডেট করা যায়নি।');
    }
  };

  const handlePublishAllDrafts = async () => {
    try {
      const count = await publishAllDraftProducts(products, user.uid);
      if (count > 0) {
        onSuccess(
          `${count.toLocaleString('bn-BD')}টি ড্রাফট পণ্য লাইভ পাবলিশ করা হয়েছে।`,
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ড্রাফট পাবলিশ করা যায়নি।');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProductFromFirestore(productId);
      setConfirmDeleteId(null);
      onSuccess('পণ্যটি ক্যাটালগ থেকে মুছে ফেলা হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'পণ্য মুছে ফেলা যায়নি।');
    }
  };

  const handleQuickProductImageUpload = async (
    product: Product,
    files: FileList | null,
    mode: 'main' | 'gallery',
  ) => {
    if (!files || files.length === 0) return;
    setUploadingTarget(`quick-${product.id}-${mode}`);
    onError('');
    try {
      const uploadedUrl = await uploadProductImageFromDevice(files[0]);
      const currentGallery = product.galleryImages || [];
      const updatedProduct: Product =
        mode === 'main'
          ? { ...product, image: uploadedUrl }
          : {
              ...product,
              galleryImages: [...currentGallery, uploadedUrl].slice(0, 5),
            };

      await saveProductToFirestore(
        updatedProduct,
        user.uid,
        product.published !== false,
      );
      onSuccess(
        mode === 'main'
          ? `"${product.name}"-এর মূল ছবি আপডেট ও লাইভ হয়েছে।`
          : `"${product.name}"-এ নতুন ছবি যুক্ত হয়েছে।`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleRemoveQuickGalleryImage = async (
    product: Product,
    urlToRemove: string,
  ) => {
    try {
      const nextGallery = (product.galleryImages || []).filter(
        (u) => u !== urlToRemove,
      );
      await saveProductToFirestore(
        { ...product, galleryImages: nextGallery },
        user.uid,
        product.published !== false,
      );
      onSuccess('অতিরিক্ত ছবিটি সরানো হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ছবিটি সরানো যায়নি।');
    }
  };

  const handlePromoteGalleryToMain = async (
    product: Product,
    newMainUrl: string,
  ) => {
    try {
      const restGallery = (product.galleryImages || []).filter(
        (u) => u !== newMainUrl,
      );
      const nextGallery = [product.image, ...restGallery]
        .filter((u) => u && u !== newMainUrl)
        .slice(0, 5);
      await saveProductToFirestore(
        { ...product, image: newMainUrl, galleryImages: nextGallery },
        user.uid,
        product.published !== false,
      );
      onSuccess('নির্বাচিত ছবিটি মূল ছবি হিসেবে সেট হয়েছে।');
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'মূল ছবি পরিবর্তন করা যায়নি।',
      );
    }
  };

  const handleEditorImageUpload = async (
    files: FileList | null,
    mode: 'main' | 'gallery',
  ) => {
    if (!files || files.length === 0 || !editingProduct) return;
    setUploadingTarget(`editor-${mode}`);
    onError('');
    try {
      const uploadedUrl = await uploadProductImageFromDevice(files[0]);
      if (mode === 'main') {
        setEditingProduct({ ...editingProduct, image: uploadedUrl });
      } else {
        const currentGallery = editingProduct.galleryImages || [];
        setEditingProduct({
          ...editingProduct,
          galleryImages: [...currentGallery, uploadedUrl].slice(0, 5),
        });
      }
      onSuccess('মোবাইল থেকে ছবি আপলোড সম্পন্ন হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
    } finally {
      setUploadingTarget(null);
    }
  };

  const updateProductColor = (idx: number, patch: Partial<ProductColor>) => {
    if (!editingProduct) return;
    const nextColors = editingProduct.colors.map((c, i) =>
      i === idx ? { ...c, ...patch } : c,
    );
    setEditingProduct({ ...editingProduct, colors: nextColors });
  };

  const addProductColor = () => {
    if (!editingProduct || editingProduct.colors.length >= 10) return;
    setEditingProduct({
      ...editingProduct,
      colors: [
        ...editingProduct.colors,
        { name: 'নতুন রঙ', hex: '#1E3A5F' },
      ],
    });
  };

  const removeProductColor = (idx: number) => {
    if (!editingProduct || editingProduct.colors.length <= 1) return;
    setEditingProduct({
      ...editingProduct,
      colors: editingProduct.colors.filter((_, i) => i !== idx),
    });
  };

  if (editingProduct) {
    return (
      <form
        onSubmit={(e) => handleSaveProduct(true, e)}
        className="space-y-6"
      >
        {/* Editor Header */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div>
            <h3 className="text-lg font-bold text-[#1C1917]">
              {isNewProduct
                ? 'নতুন পণ্য যোগ করুন'
                : 'পণ্য, রেট, ছবি ও কালার এডিট করুন'}
            </h3>
            <p className="text-sm text-[#57534E]">
              পণ্যটি সেভ করার সাথে সাথে স্টোরের ক্যাটালগে আপডেট হয়ে যাবে
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingProduct(null)}
            className="px-4 py-2 text-sm font-semibold text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] rounded-xl cursor-pointer"
          >
            তালিকায় ফিরে যান
          </button>
        </div>

        {/* Section 1: Basic Info & Pricing */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <h4 className="text-base font-bold text-[#1C1917] pb-2 border-b border-[#EFE9DF]">
            মূল তথ্য ও মূল্য নির্ধারণ
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                পণ্যের নাম *
              </label>
              <input
                type="text"
                required
                value={editingProduct.name}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, name: e.target.value })
                }
                placeholder="যেমন: Dhakai Jamdani Saree — Crimson & Gold"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                ক্যাটাগরি
              </label>
              <select
                value={editingProduct.category}
                onChange={(e) => {
                  const cat = e.target.value as Product['category'];
                  const label =
                    CATEGORIES.find((c) => c.key === cat)?.label || '';
                  setEditingProduct({
                    ...editingProduct,
                    category: cat,
                    categoryLabel: label,
                    ageGroup: cat === 'kids' ? editingProduct.ageGroup || KIDS_AGE_GROUPS[0] : undefined,
                  });
                }}
                className="w-full px-3.5 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              >
                {CATEGORIES.filter((c) => c.key !== 'all').map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                সাব-ক্যাটাগরি (যেমন: শাড়ি, টি-শার্ট, পাঞ্জাবি)
              </label>
              <input
                type="text"
                required
                value={editingProduct.subCategory}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    subCategory: e.target.value,
                  })
                }
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                বর্তমান রেট / মূল্য (BDT ৳) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={editingProduct.price}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    price: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-4 py-2.5 text-[15px] font-bold tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                পূর্বের রেট (ছাড়ের আগে, ঐচ্ছিক)
              </label>
              <input
                type="number"
                min={0}
                value={editingProduct.originalPrice || ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    originalPrice: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder="যেমন: 2500"
                className="w-full px-4 py-2.5 text-[15px] tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            {!isModerator && (
              <div>
                <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                  কেনা দাম / ক্রয়মূল্য (BDT ৳ — মাসিক হিসাবের জন্য)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={editingProduct.costPrice ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      costPrice:
                        e.target.value === ''
                          ? undefined
                          : Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  placeholder="যেমন: 1100 (শুধু অ্যাডমিন দেখবেন)"
                  className="w-full px-4 py-2.5 text-[15px] tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
                />
                {typeof editingProduct.costPrice === 'number' &&
                  editingProduct.price > 0 &&
                  (() => {
                    const unitProfit = editingProduct.price - editingProduct.costPrice;
                    const marginPct = Math.round(
                      (unitProfit / editingProduct.price) * 100,
                    );
                    const tone =
                      unitProfit < 0
                        ? 'text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]'
                        : marginPct < 15
                          ? 'text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]'
                          : 'text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]';
                    return (
                      <div
                        className={`mt-1.5 inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-semibold tabular-nums ${tone}`}
                      >
                        <span>
                          লাভ/পিস: {unitProfit < 0 ? '-' : ''}
                          {formatBDT(Math.abs(unitProfit), 'bn')}
                        </span>
                        <span>·</span>
                        <span>মার্জিন: {marginPct.toLocaleString('bn-BD')}%</span>
                      </div>
                    );
                  })()}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                স্টক অবস্থা
              </label>
              <select
                value={editingProduct.stockStatus}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    stockStatus: e.target.value,
                  })
                }
                className="w-full px-3.5 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              >
                <option value="In Stock">In Stock (স্টকে আছে)</option>
                <option value="Limited Stock">Limited Stock (স্টক সীমিত)</option>
                <option value="Out of Stock">Out of Stock (স্টক শেষ)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                বিশেষ ব্যাজ ট্যাগ (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={editingProduct.featuredTag || ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    featuredTag: e.target.value,
                  })
                }
                placeholder="যেমন: Handwoven / New Arrival"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            {editingProduct.category === 'kids' && (
              <div>
                <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                  বয়সের গ্রুপ (Kids)
                </label>
                <select
                  value={editingProduct.ageGroup || KIDS_AGE_GROUPS[0]}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      ageGroup: e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
                >
                  {KIDS_AGE_GROUPS.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2 flex items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1C1917] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.isFlashDeal)}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      isFlashDeal: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#7A1C32] cursor-pointer"
                />
                <span>ফ্ল্যাশ ডিল সেকশনে দেখান</span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: Colors, Sizes & Fabric */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-[#EFE9DF]">
            <h4 className="text-base font-bold text-[#1C1917]">
              কালার ভ্যারিয়েন্ট, সাইজ ও কাপড়ের ধরন
            </h4>
            <button
              type="button"
              onClick={addProductColor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#7A1C32] bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/40 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন কালার</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {editingProduct.colors.map((color, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF8F4] border border-[#DFD7CA]"
              >
                <input
                  type="color"
                  value={color.hex}
                  onChange={(e) =>
                    updateProductColor(idx, { hex: e.target.value })
                  }
                  aria-label="কালার পিকার"
                  className="w-10 h-9 p-0.5 bg-white border border-[#E6DFD3] rounded-lg cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={color.name}
                  onChange={(e) =>
                    updateProductColor(idx, { name: e.target.value })
                  }
                  placeholder="রঙের নাম"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-transparent focus:outline-none"
                />
                {editingProduct.colors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeProductColor(idx)}
                    aria-label="কালার সরান"
                    className="p-1.5 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                সাইজ সমূহ (কমা দিয়ে লিখুন)
              </label>
              <input
                type="text"
                value={sizesInput}
                onChange={(e) => setSizesInput(e.target.value)}
                placeholder="S, M, L, XL"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                কাপড়ের ধরন (Fabric) *
              </label>
              <input
                type="text"
                required
                value={editingProduct.fabric}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    fabric: e.target.value,
                  })
                }
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Photos & Gallery */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <h4 className="text-base font-bold text-[#1C1917] pb-2 border-b border-[#EFE9DF]">
            পণ্যের ছবি ও গ্যালারি
          </h4>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-24 h-18 rounded-xl overflow-hidden bg-[#EFE9DF] border border-[#DFD7CA] shrink-0">
              <ResilientImage
                src={editingProduct.image}
                alt="মূল ছবি প্রিভিউ"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#171310] hover:bg-[#7A1C32] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer">
                {uploadingTarget === 'editor-main' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>মোবাইল গ্যালারি</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    void handleEditorImageUpload(e.target.files, 'main');
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] text-sm font-semibold rounded-xl transition-colors cursor-pointer">
                <Camera className="w-4 h-4" />
                <span>ক্যামেরা</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    void handleEditorImageUpload(e.target.files, 'main');
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {AVAILABLE_STUDIO_IMAGES.map((img) => {
              const selected = editingProduct.image === img.url;
              return (
                <button
                  key={img.url}
                  type="button"
                  onClick={() =>
                    setEditingProduct({ ...editingProduct, image: img.url })
                  }
                  title={img.label}
                  className={`w-16 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    selected
                      ? 'border-[#7A1C32] ring-2 ring-[#7A1C32]/20'
                      : 'border-[#E6DFD3] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>

          <input
            type="text"
            required
            value={editingProduct.image}
            onChange={(e) =>
              setEditingProduct({ ...editingProduct, image: e.target.value })
            }
            placeholder="অথবা ছবির URL দিন"
            className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
          />

          {/* Additional Gallery */}
          <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6DFD3] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#1C1917]">
                অতিরিক্ত গ্যালারি ছবি (সর্বোচ্চ ৫টি)
              </span>
              <div className="flex items-center gap-2">
                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] text-xs font-semibold rounded-lg cursor-pointer ${
                    (editingProduct.galleryImages?.length || 0) >= 5
                      ? 'opacity-50 pointer-events-none'
                      : ''
                  }`}
                >
                  {uploadingTarget === 'editor-gallery' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  <span>গ্যালারি ছবি যোগ</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={(editingProduct.galleryImages?.length || 0) >= 5}
                    className="sr-only"
                    onChange={(e) => {
                      void handleEditorImageUpload(e.target.files, 'gallery');
                      e.target.value = '';
                    }}
                  />
                </label>
                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] text-xs font-semibold rounded-lg cursor-pointer ${
                    (editingProduct.galleryImages?.length || 0) >= 5
                      ? 'opacity-50 pointer-events-none'
                      : ''
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>ক্যামেরা</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={(editingProduct.galleryImages?.length || 0) >= 5}
                    className="sr-only"
                    onChange={(e) => {
                      void handleEditorImageUpload(e.target.files, 'gallery');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {(editingProduct.galleryImages || []).length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {(editingProduct.galleryImages || []).map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative w-18 h-14 rounded-lg overflow-hidden border border-[#DFD7CA] bg-white"
                  >
                    <img
                      src={url}
                      alt={`গ্যালারি ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProduct({
                          ...editingProduct,
                          galleryImages: (
                            editingProduct.galleryImages || []
                          ).filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="গ্যালারি ছবি সরান"
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#171310]/85 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Section 4: Descriptions */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <h4 className="text-base font-bold text-[#1C1917] pb-2 border-b border-[#EFE9DF]">
            পণ্যের বিবরণ
          </h4>
          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              সংক্ষিপ্ত বিবরণ (কার্ডে দেখানো হবে) *
            </label>
            <input
              type="text"
              required
              value={editingProduct.shortDescription}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  shortDescription: e.target.value,
                })
              }
              className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              বিস্তারিত বিবরণ *
            </label>
            <textarea
              rows={3}
              required
              value={editingProduct.description}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  description: e.target.value,
                })
              }
              className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
            />
          </div>
        </div>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-0 z-10 bg-[#FAF7F2]/95 backdrop-blur-md border border-[#E6DFD3] rounded-2xl p-4 flex flex-wrap items-center justify-end gap-3 shadow-md">
          <button
            type="button"
            disabled={savingProduct}
            onClick={() => handleSaveProduct(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold bg-white hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] rounded-xl cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>ড্রাফট হিসেবে রাখুন</span>
          </button>

          <button
            type="submit"
            disabled={savingProduct}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white rounded-xl shadow-sm cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span>
              {savingProduct ? 'পাবলিশ হচ্ছে...' : 'সেভ ও লাইভ পাবলিশ করুন'}
            </span>
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      {/* Search + Category Filter + Add CTA */}
      <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#1C1917]">
              পণ্য ক্যাটালগ ও তাৎক্ষণিক রেট নিয়ন্ত্রণ
            </h3>
            <p className="text-sm text-[#57534E]">
              সরাসরি রেট বদলান, ফোন থেকে ছবি আপলোড করুন অথবা নতুন পণ্য যুক্ত করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {draftCount > 0 && (
              <button
                type="button"
                onClick={handlePublishAllDrafts}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#166534] hover:bg-[#14532D] text-white text-sm font-semibold rounded-xl cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>
                  সব ড্রাফট পাবলিশ ({draftCount.toLocaleString('bn-BD')})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন পণ্য যোগ করুন</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {ADMIN_CATEGORIES.map((cat) => {
              const active = categoryFilter === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategoryFilter(cat.key)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#171310] text-white border-[#171310]'
                      : 'bg-[#FAF8F4] text-[#57534E] border-[#DFD7CA] hover:bg-[#EFE9DF]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="পণ্য খুঁজুন..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
            />
          </div>
        </div>
      </div>

      {/* Product Cards List */}
      <div className="space-y-3.5">
        {filteredProducts.map((product) => {
          const rateDraft = quickRates[product.id];
          const costDraft = quickCostRates[product.id];
          const isLive = product.published !== false;
          const isPhotoOpen = photoManagerProductId === product.id;
          const galleryList = product.galleryImages || [];
          const hasPriceDiff =
            rateDraft !== undefined && Number(rateDraft) !== product.price;
          const hasCostDiff =
            costDraft !== undefined &&
            costDraft.trim() !== '' &&
            Number(costDraft) !== (product.costPrice ?? -1);

          return (
            <div
              key={product.id}
              className="bg-white border border-[#E6DFD3] rounded-2xl p-4 sm:p-5 space-y-3 shadow-xs hover:border-[#C4B5A0] transition-colors"
            >
              <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
                <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#EFE9DF] border border-[#E6DFD3] shrink-0">
                  <ResilientImage
                    src={product.image}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs mb-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF4EC] text-[#7A1C32] font-semibold border border-[#E6DFD3]">
                      {product.categoryLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        isLive
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {isLive ? 'লাইভ' : 'ড্রাফট'}
                    </span>
                    {product.featuredTag && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F2F0EC] text-[#57534E] font-medium">
                        <Tag className="w-3 h-3" />
                        <span>{product.featuredTag}</span>
                      </span>
                    )}
                    {galleryList.length > 0 && (
                      <span className="text-[#78716C] font-medium">
                        +{galleryList.length.toLocaleString('bn-BD')}টি গ্যালারি ছবি
                      </span>
                    )}
                    {!isModerator &&
                      typeof product.costPrice === 'number' &&
                      (() => {
                        const unitProfit = product.price - product.costPrice;
                        const marginPct =
                          product.price > 0
                            ? Math.round((unitProfit / product.price) * 100)
                            : 0;
                        const badgeClass =
                          unitProfit < 0
                            ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                            : marginPct < 15
                              ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                              : 'bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]';
                        return (
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold border tabular-nums ${badgeClass}`}
                          >
                            কেনা: {formatBDT(product.costPrice, 'bn')} · মার্জিন{' '}
                            {marginPct.toLocaleString('bn-BD')}%
                          </span>
                        );
                      })()}
                    {product.isFlashDeal && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#991B1B] font-semibold border border-[#FECACA]">
                        ফ্ল্যাশ ডিল
                      </span>
                    )}
                    {product.ageGroup && (
                      <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1E3A5F] font-semibold border border-[#BFDBFE]">
                        {product.ageGroup}
                      </span>
                    )}
                    {product.sellerName && (
                      <span className="text-[#57534E] font-medium">
                        শপ: {product.sellerName}
                      </span>
                    )}
                  </div>

                  <h4 className="text-base font-bold text-[#1C1917] truncate">
                    {product.name}
                  </h4>

                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex items-center gap-1.5">
                      {product.colors.map((c) => (
                        <span
                          key={c.name}
                          title={c.name}
                          className="w-4 h-4 rounded-full border border-black/20"
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#78716C]">
                      ({product.colors.length.toLocaleString('bn-BD')}টি রঙ)
                    </span>
                  </div>
                </div>

                {/* Quick Rate, Quick Cost Price & Actions */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-[#EFE9DF]">
                  <div className="flex items-center gap-1.5 bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[#57534E]">বিক্রয়</span>
                    <span className="text-sm font-bold text-[#7A1C32]">৳</span>
                    <input
                      type="number"
                      min={1}
                      value={
                        rateDraft !== undefined
                          ? rateDraft
                          : String(product.price)
                      }
                      onChange={(e) =>
                        setQuickRates((prev) => ({
                          ...prev,
                          [product.id]: e.target.value,
                        }))
                      }
                      aria-label={`${product.name} এর বিক্রয় রেট`}
                      className="w-18 text-sm font-bold tabular-nums bg-transparent text-[#1C1917] focus:outline-none"
                    />
                    {hasPriceDiff && (
                      <button
                        type="button"
                        onClick={() => handleQuickRateSave(product)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold bg-[#166534] hover:bg-[#14532D] text-white rounded-lg cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>সেভ</span>
                      </button>
                    )}
                  </div>

                  {!isModerator && (
                    <div className="flex items-center gap-1.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-2.5 py-1.5">
                      <span className="text-[11px] font-semibold text-[#92400E]">কেনা</span>
                      <span className="text-sm font-bold text-[#92400E]">৳</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="০"
                        value={
                          costDraft !== undefined
                            ? costDraft
                            : product.costPrice !== undefined
                              ? String(product.costPrice)
                              : ''
                        }
                        onChange={(e) =>
                          setQuickCostRates((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        aria-label={`${product.name} এর প্রতি পিস কেনা দাম`}
                        className="w-16 text-sm font-bold tabular-nums bg-transparent text-[#1C1917] focus:outline-none"
                      />
                      {hasCostDiff && (
                        <button
                          type="button"
                          onClick={() => handleQuickCostSave(product)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold bg-[#92400E] hover:bg-[#78350F] text-white rounded-lg cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>সেভ</span>
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setPhotoManagerProductId(isPhotoOpen ? null : product.id)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer ${
                      isPhotoOpen
                        ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                        : 'bg-[#FAF8F4] hover:bg-[#EFE9DF] text-[#1C1917] border-[#DFD7CA]'
                    }`}
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>ছবি</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditProduct(product)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/40 text-[#1C1917] rounded-xl transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>এডিট</span>
                  </button>

                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product.id)}
                        className="px-3 py-2 text-xs font-bold bg-[#B91C1C] text-white rounded-xl cursor-pointer"
                      >
                        নিশ্চিত মুছুন
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        বাতিল
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      aria-label={`${product.name} মুছুন`}
                      className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Dedicated Quick Mobile Picture Manager */}
              {isPhotoOpen && (
                <div className="pt-4 border-t border-[#EFE9DF] bg-[#FAF8F4] -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 p-4 sm:p-5 rounded-b-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1C1917]">
                      মোবাইল থেকে পণ্যের ছবি যোগ বা পরিবর্তন করুন
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhotoManagerProductId(null)}
                      className="text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      বন্ধ করুন
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white border border-[#E6DFD3] rounded-xl space-y-2.5">
                      <p className="text-xs font-bold text-[#1C1917]">
                        মূল ছবি পরিবর্তন করুন
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#171310] hover:bg-[#7A1C32] text-white text-xs font-semibold rounded-xl cursor-pointer">
                          {uploadingTarget === `quick-${product.id}-main` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>গ্যালারি</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              void handleQuickProductImageUpload(
                                product,
                                e.target.files,
                                'main',
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] text-xs font-semibold rounded-xl cursor-pointer">
                          <Camera className="w-3.5 h-3.5" />
                          <span>ক্যামেরা</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="sr-only"
                            onChange={(e) => {
                              void handleQuickProductImageUpload(
                                product,
                                e.target.files,
                                'main',
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="p-3.5 bg-white border border-[#E6DFD3] rounded-xl space-y-2.5">
                      <p className="text-xs font-bold text-[#1C1917]">
                        অতিরিক্ত ছবি যোগ করুন (সর্বোচ্চ ৫টি)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#7A1C32] hover:bg-[#5E1425] text-white text-xs font-semibold rounded-xl cursor-pointer ${
                            galleryList.length >= 5
                              ? 'opacity-50 pointer-events-none'
                              : ''
                          }`}
                        >
                          {uploadingTarget === `quick-${product.id}-gallery` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImagePlus className="w-3.5 h-3.5" />
                          )}
                          <span>গ্যালারি যোগ</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={galleryList.length >= 5}
                            className="sr-only"
                            onChange={(e) => {
                              void handleQuickProductImageUpload(
                                product,
                                e.target.files,
                                'gallery',
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] text-[#1C1917] text-xs font-semibold rounded-xl cursor-pointer ${
                            galleryList.length >= 5
                              ? 'opacity-50 pointer-events-none'
                              : ''
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>ক্যামেরা</span>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            disabled={galleryList.length >= 5}
                            className="sr-only"
                            onChange={(e) => {
                              void handleQuickProductImageUpload(
                                product,
                                e.target.files,
                                'gallery',
                              );
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {galleryList.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#57534E]">
                        সংযুক্ত অতিরিক্ত ছবিসমূহ:
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {galleryList.map((imgUrl, idx) => (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className="flex items-center gap-2 p-1.5 bg-white border border-[#E6DFD3] rounded-xl"
                          >
                            <img
                              src={imgUrl}
                              alt={`${product.name} গ্যালারি`}
                              className="w-12 h-10 object-cover rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handlePromoteGalleryToMain(product, imgUrl)
                              }
                              className="px-2.5 py-1 text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EFE9DF] rounded-lg cursor-pointer"
                            >
                              মূল করুন
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveQuickGalleryImage(product, imgUrl)
                              }
                              aria-label="ছবি সরান"
                              className="p-1 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filteredProducts.length === 0 && (
          <div className="bg-white border border-[#E6DFD3] rounded-2xl p-10 text-center text-sm text-[#57534E]">
            আপনার সার্চ বা ক্যাটাগরি অনুযায়ী কোনো পণ্য পাওয়া যায়নি।
          </div>
        )}
      </div>
    </div>
  );
}
