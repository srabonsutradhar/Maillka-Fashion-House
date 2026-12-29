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
  { key: 'all', label: 'All Products' },
  { key: 'saree-threepiece', label: 'Sarees and Three-Pieces' },
  { key: 'tshirt-pant', label: 'T-shirts and Pants' },
  { key: 'apparel-orna', label: 'Panjabis, Kurtis, and Dupattas' },
  { key: 'kids', label: 'Kids Zone' },
  { key: 'bedsheet', label: 'Bedsheets' },
  { key: 'electronics', label: 'Electronics' },
  { key: 'accessories', label: 'Bags and Accessories' },
  { key: 'beauty-care', label: 'Beauty and Care' },
  { key: 'home-living', label: 'Home and Living' },
  { key: 'other', label: 'Others' },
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
      onError('Enter product name.');
      return;
    }
    if (Number(editingProduct.price) < 1) {
      onError('Enter the correct product price (৳).');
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
      sizes: parsedSizes.length > 0 ? parsedSizes : ['Standard'],
      colors:
        editingProduct.colors.length > 0
          ? editingProduct.colors
          : [{ name: 'Default', hex: '#1C1917' }],
    };

    setSavingProduct(true);
    onError('');
    try {
      await saveProductToFirestore(updatedProduct, user.uid, publishNow);
      setEditingProduct(null);
      onSuccess(
        publishNow
          ? 'Product saved and published live — visible to customers now.'
          : 'Product saved as draft.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Product could not be saved.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickRateSave = async (product: Product) => {
    const raw = quickRates[product.id];
    const nextPrice = Math.round(Number(raw));
    if (!Number.isFinite(nextPrice) || nextPrice < 1) {
      onError('Enter a valid rate (1 or more).');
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
        `"${product.name}"-New rate for (${formatBDT(nextPrice, 'bn')}) Updated live.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update rate.');
    }
  };

  const handleQuickCostSave = async (product: Product) => {
    const raw = quickCostRates[product.id];
    const nextCost = Math.round(Number(raw));
    if (!Number.isFinite(nextCost) || nextCost < 0) {
      onError('Enter a valid purchase price (0 or more).');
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
        `"${product.name}"-Purchase price per piece for (${formatBDT(nextCost, 'bn')}) Saved.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update purchase price.');
    }
  };

  const handlePublishAllDrafts = async () => {
    try {
      const count = await publishAllDraftProducts(products, user.uid);
      if (count > 0) {
        onSuccess(
          `${count.toLocaleString('en-US')}Draft products published live.`,
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to publish draft.');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await deleteProductFromFirestore(productId);
      setConfirmDeleteId(null);
      onSuccess('Product removed from catalog.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove product.');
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
          ? `"${product.name}"-Main image updated and published live.`
          : `"${product.name}"-New image added.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Image upload failed.');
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
      onSuccess('Additional image removed.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to remove image.');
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
      onSuccess('Selected image set as main image.');
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Unable to change main image.',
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
      onSuccess('Image upload from mobile completed.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Image upload failed.');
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
        { name: 'New color', hex: '#1E3A5F' },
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
                ? 'Add new product'
                : 'Edit product, rate, images, and colors'}
            </h3>
            <p className="text-sm text-[#57534E]">
              Saving the product will instantly update it in the store catalog
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingProduct(null)}
            className="px-4 py-2 text-sm font-semibold text-[#57534E] hover:text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DFD7CA] rounded-xl cursor-pointer"
          >
            Return to list
          </button>
        </div>

        {/* Section 1: Basic Info & Pricing */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <h4 className="text-base font-bold text-[#1C1917] pb-2 border-b border-[#EFE9DF]">
            Basic information and pricing
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={editingProduct.name}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, name: e.target.value })
                }
                placeholder="e.g.: Dhakai Jamdani Saree — Crimson & Gold"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl focus:outline-none focus:border-[#7A1C32]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Category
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
                Sub-category (e.g., Saree, T-shirt, Panjabi)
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
                Current rate / price (BDT ৳) *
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
                Previous rate (before discount, optional)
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
                placeholder="e.g.: 2500"
                className="w-full px-4 py-2.5 text-[15px] tabular-nums bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            {!isModerator && (
              <div>
                <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                  Purchase price / cost price (BDT ৳ — For monthly statement)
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
                  placeholder="e.g., 1100 (admin view only)"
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
                          Profit/piece: {unitProfit < 0 ? '-' : ''}
                          {formatBDT(Math.abs(unitProfit), 'bn')}
                        </span>
                        <span>·</span>
                        <span>Margin: {marginPct.toLocaleString('en-US')}%</span>
                      </div>
                    );
                  })()}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Stock status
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
                <option value="In Stock">In Stock (In Stock)</option>
                <option value="Limited Stock">Limited Stock (Limited stock)</option>
                <option value="Out of Stock">Out of Stock (Out of Stock)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                Special badge tag (optional)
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
                placeholder="e.g.: Handwoven / New Arrival"
                className="w-full px-4 py-2.5 text-[15px] bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
              />
            </div>

            {editingProduct.category === 'kids' && (
              <div>
                <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
                  Age group (Kids)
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
                <span>Show in flash deals section</span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 2: Colors, Sizes & Fabric */}
        <div className="bg-white border border-[#E6DFD3] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-[#EFE9DF]">
            <h4 className="text-base font-bold text-[#1C1917]">
              Color variants, sizes, and fabric type
            </h4>
            <button
              type="button"
              onClick={addProductColor}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#7A1C32] bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/40 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New color</span>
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
                  aria-label="Color picker"
                  className="w-10 h-9 p-0.5 bg-white border border-[#E6DFD3] rounded-lg cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={color.name}
                  onChange={(e) =>
                    updateProductColor(idx, { name: e.target.value })
                  }
                  placeholder="Color Name"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-sm bg-transparent focus:outline-none"
                />
                {editingProduct.colors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeProductColor(idx)}
                    aria-label="Remove color"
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
                Sizes (comma separated)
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
                Fabric type (Fabric) *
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
            Product images and gallery
          </h4>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-24 h-18 rounded-xl overflow-hidden bg-[#EFE9DF] border border-[#DFD7CA] shrink-0">
              <ResilientImage
                src={editingProduct.image}
                alt="Main image preview"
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
                <span>Mobile gallery</span>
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
                <span>Camera</span>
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
            placeholder="Or image URL URL days"
            className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl"
          />

          {/* Additional Gallery */}
          <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E6DFD3] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#1C1917]">
                Additional gallery images (max 5)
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
                  <span>Add gallery image</span>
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
                  <span>Camera</span>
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
                      alt={`Gallery ${idx + 1}`}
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
                      aria-label="Remove gallery image"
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
            Product Description
          </h4>
          <div>
            <label className="block text-sm font-semibold text-[#1C1917] mb-1.5">
              Short description (shown on card) *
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
              Detailed description *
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
            <span>Save as draft</span>
          </button>

          <button
            type="submit"
            disabled={savingProduct}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 text-white rounded-xl shadow-sm cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span>
              {savingProduct ? 'Publishing...' : 'Save and publish live'}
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
              Product catalog and instant rate control
            </h3>
            <p className="text-sm text-[#57534E]">
              Directly change rates, upload photos from mobile, or add new products.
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
                  Publish all drafts ({draftCount.toLocaleString('en-US')})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-[#7A1C32] hover:bg-[#5E1425] text-white text-sm font-semibold rounded-xl shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add new product</span>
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
              placeholder="Search products..."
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
                      {isLive ? 'Live' : 'Draft'}
                    </span>
                    {product.featuredTag && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F2F0EC] text-[#57534E] font-medium">
                        <Tag className="w-3 h-3" />
                        <span>{product.featuredTag}</span>
                      </span>
                    )}
                    {galleryList.length > 0 && (
                      <span className="text-[#78716C] font-medium">
                        +{galleryList.length.toLocaleString('en-US')}Tee Gallery Images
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
                            Shop: {formatBDT(product.costPrice, 'bn')} · Margin{' '}
                            {marginPct.toLocaleString('en-US')}%
                          </span>
                        );
                      })()}
                    {product.isFlashDeal && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#991B1B] font-semibold border border-[#FECACA]">
                        Flash Deals
                      </span>
                    )}
                    {product.ageGroup && (
                      <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#1E3A5F] font-semibold border border-[#BFDBFE]">
                        {product.ageGroup}
                      </span>
                    )}
                    {product.sellerName && (
                      <span className="text-[#57534E] font-medium">
                        Shop: {product.sellerName}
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
                      ({product.colors.length.toLocaleString('en-US')}Tee Color)
                    </span>
                  </div>
                </div>

                {/* Quick Rate, Quick Cost Price & Actions */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto pt-2 md:pt-0 border-t md:border-t-0 border-[#EFE9DF]">
                  <div className="flex items-center gap-1.5 bg-[#FAF8F4] border border-[#DFD7CA] rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[#57534E]">Sale</span>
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
                      aria-label={`${product.name} Sale Rate`}
                      className="w-18 text-sm font-bold tabular-nums bg-transparent text-[#1C1917] focus:outline-none"
                    />
                    {hasPriceDiff && (
                      <button
                        type="button"
                        onClick={() => handleQuickRateSave(product)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold bg-[#166534] hover:bg-[#14532D] text-white rounded-lg cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    )}
                  </div>

                  {!isModerator && (
                    <div className="flex items-center gap-1.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-2.5 py-1.5">
                      <span className="text-[11px] font-semibold text-[#92400E]">Shop</span>
                      <span className="text-sm font-bold text-[#92400E]">৳</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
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
                        aria-label={`${product.name} Purchase price per piece for`}
                        className="w-16 text-sm font-bold tabular-nums bg-transparent text-[#1C1917] focus:outline-none"
                      />
                      {hasCostDiff && (
                        <button
                          type="button"
                          onClick={() => handleQuickCostSave(product)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold bg-[#92400E] hover:bg-[#78350F] text-white rounded-lg cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Save</span>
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
                    <span>Image</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditProduct(product)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#FAF4EC] hover:bg-[#EFE6D8] border border-[#D4AF37]/40 text-[#1C1917] rounded-xl transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit</span>
                  </button>

                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product.id)}
                        className="px-3 py-2 text-xs font-bold bg-[#B91C1C] text-white rounded-xl cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      aria-label={`${product.name} Delete`}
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
                      Add or change product images from mobile
                    </span>
                    <button
                      type="button"
                      onClick={() => setPhotoManagerProductId(null)}
                      className="text-xs font-semibold text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white border border-[#E6DFD3] rounded-xl space-y-2.5">
                      <p className="text-xs font-bold text-[#1C1917]">
                        Change main image
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] bg-[#171310] hover:bg-[#7A1C32] text-white text-xs font-semibold rounded-xl cursor-pointer">
                          {uploadingTarget === `quick-${product.id}-main` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>Gallery</span>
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
                          <span>Camera</span>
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
                        Add additional images (max 5))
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
                          <span>Add Gallery</span>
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
                          <span>Camera</span>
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
                        Attached additional images:
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {galleryList.map((imgUrl, idx) => (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className="flex items-center gap-2 p-1.5 bg-white border border-[#E6DFD3] rounded-xl"
                          >
                            <img
                              src={imgUrl}
                              alt={`${product.name} Gallery`}
                              className="w-12 h-10 object-cover rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handlePromoteGalleryToMain(product, imgUrl)
                              }
                              className="px-2.5 py-1 text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EFE9DF] rounded-lg cursor-pointer"
                            >
                              Make Main
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveQuickGalleryImage(product, imgUrl)
                              }
                              aria-label="Remove Image"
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
            No products found matching your search or category.
          </div>
        )}
      </div>
    </div>
  );
}
