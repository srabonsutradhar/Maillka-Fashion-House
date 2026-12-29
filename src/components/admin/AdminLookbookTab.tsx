import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BUILT_IN_DOLL_PRESETS,
  DEFAULT_LOOKBOOK_ITEMS,
  DEFAULT_LOOKBOOK_SUBTITLE_EN,
  DEFAULT_LOOKBOOK_TITLE_EN,
  resolveLookbookImage,
} from '../../data/lookbook';
import { formatBDT } from '../../data/products';
import { uploadProductImageFromDevice } from '../../lib/imageUpload';
import type {
  LookbookDollItem,
  Product,
  StoreDesignSettings,
} from '../../types/store';
import { ResilientImage } from '../ResilientImage';

interface AdminLookbookTabProps {
  designForm: StoreDesignSettings;
  products: Product[];
  onDesignChange: (patch: Partial<StoreDesignSettings>) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const ACCENT_SWATCHES = [
  '#9F1239',
  '#4D7C5D',
  '#6B7458',
  '#B48A3E',
  '#C25934',
  '#BE6C7C',
  '#F85606',
  '#1E3A8A',
];

export function AdminLookbookTab({
  designForm,
  products,
  onDesignChange,
  onSuccess,
  onError,
}: AdminLookbookTabProps) {
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const enabled = designForm.lookbookEnabled !== false;
  const items: LookbookDollItem[] =
    Array.isArray(designForm.lookbookItems) && designForm.lookbookItems.length > 0
      ? designForm.lookbookItems
      : DEFAULT_LOOKBOOK_ITEMS;

  const updateItems = (next: LookbookDollItem[]) => {
    onDesignChange({ lookbookItems: next });
  };

  const patchItem = (id: string, patch: Partial<LookbookDollItem>) => {
    updateItems(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const moveItem = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateItems(next);
  };

  const removeItem = (id: string) => {
    if (items.length <= 2) {
      onError('At least 2 doll looks are required for the rotating showcase.');
      return;
    }
    updateItems(items.filter((item) => item.id !== id));
  };

  const addNewItem = () => {
    if (items.length >= 8) {
      onError('You can display up to 8 dressed dolls in the lookbook carousel.');
      return;
    }
    const fallbackPreset = BUILT_IN_DOLL_PRESETS[items.length % BUILT_IN_DOLL_PRESETS.length];
    const fallbackProduct = products[0];
    const newItem: LookbookDollItem = {
      id: `doll-${Date.now()}`,
      productId: fallbackProduct?.id || fallbackPreset.defaultProductId,
      labelEn: fallbackPreset.labelEn,
      labelBn: fallbackPreset.labelBn,
      dollImage: fallbackPreset.token,
      accentColor: fallbackPreset.accentHex,
      enabled: true,
    };
    updateItems([...items, newItem]);
    onSuccess('New doll look added. Customize it and click Publish Live.');
  };

  const handleUploadImage = async (itemId: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setUploadingId(itemId);
    try {
      const url = await uploadProductImageFromDevice(file);
      patchItem(itemId, { dollImage: url });
      onSuccess('Custom doll image uploaded. Click Publish Live to save.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to upload image.';
      onError(msg);
    } finally {
      setUploadingId(null);
      const input = fileInputRefs.current[itemId];
      if (input) input.value = '';
    }
  };

  const handleResetDefaults = () => {
    onDesignChange({
      lookbookEnabled: true,
      lookbookTitle: '',
      lookbookSubtitle: '',
      lookbookItems: DEFAULT_LOOKBOOK_ITEMS.map((item) => ({ ...item })),
    });
    onSuccess('Lookbook reset to the 6 default dressed dolls. Click Publish Live to apply.');
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Settings Card */}
      <div className="glass-3d-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h3 className="text-xl font-bold text-[#1C1917] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#7A1C32]" />
              <span>Dressed Doll Lookbook Editor</span>
            </h3>
            <p className="text-sm text-[#57534E]">
              Customize each floating dressed figure, swap custom artwork or presets, link live store products, and reorder the 3D ring. Changes preview live and persist when you click Publish Live.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDesignChange({ lookbookEnabled: !enabled })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                enabled
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                  : 'bg-white/70 border-[#D6CEC2] text-[#57534E]'
              }`}
            >
              {enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span>{enabled ? 'Visible on Storefront' : 'Hidden on Storefront'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-white/80 hover:bg-white border border-[#DED6C8] text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        {/* Section Title & Subtitle Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#1C1917]/8">
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-[#57534E]">
              Section Title (Optional Override)
            </span>
            <input
              type="text"
              maxLength={80}
              value={designForm.lookbookTitle || ''}
              onChange={(e) => onDesignChange({ lookbookTitle: e.target.value })}
              placeholder={DEFAULT_LOOKBOOK_TITLE_EN}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#DED6C8] text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30 focus:border-[#7A1C32]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-[#57534E]">
              Section Subtitle (Optional Override)
            </span>
            <input
              type="text"
              maxLength={180}
              value={designForm.lookbookSubtitle || ''}
              onChange={(e) => onDesignChange({ lookbookSubtitle: e.target.value })}
              placeholder={DEFAULT_LOOKBOOK_SUBTITLE_EN}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 border border-[#DED6C8] text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30 focus:border-[#7A1C32]"
            />
          </label>
        </div>
      </div>

      {/* Add Doll Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[#1C1917] tabular-nums">
          Configured Figures: {items.length} / 8
          <span className="text-[#78716C] font-normal"> · </span>
          <span className="text-[#166534] font-medium">
            {items.filter((i) => i.enabled !== false).length} Active
          </span>
        </p>

        <button
          type="button"
          onClick={addNewItem}
          disabled={items.length >= 8}
          className="glass-3d-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl text-sm font-semibold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Doll Figure</span>
        </button>
      </div>

      {/* Editable Doll Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {items.map((item, index) => {
          const previewSrc = resolveLookbookImage(item.dollImage, item.id);
          const linkedProduct = products.find((p) => p.id === item.productId);
          const isUploading = uploadingId === item.id;

          return (
            <div
              key={item.id}
              className={`glass-3d-card glass-3d-interactive rounded-2xl p-5 space-y-4 ${
                item.enabled === false ? 'opacity-65' : ''
              }`}
            >
              {/* Card Header: Index + Controls */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1C1917]/8">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-bold text-[#7A1C32] tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-sm font-bold text-[#1C1917] truncate">
                    {item.labelEn || 'Outfit Look'}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveItem(index, -1)}
                    aria-label="Move earlier"
                    className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white border border-[#DED6C8] text-[#1C1917] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === items.length - 1}
                    onClick={() => moveItem(index, 1)}
                    aria-label="Move later"
                    className="w-8 h-8 rounded-lg bg-white/80 hover:bg-white border border-[#DED6C8] text-[#1C1917] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => patchItem(item.id, { enabled: item.enabled === false })}
                    aria-label={item.enabled === false ? 'Show doll' : 'Hide doll'}
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                      item.enabled === false
                        ? 'bg-white/70 border-[#DED6C8] text-[#78716C]'
                        : 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                    }`}
                  >
                    {item.enabled === false ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Delete doll look"
                    className="w-8 h-8 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Preview + Primary Form */}
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="sm:w-32 shrink-0 flex flex-col items-center gap-2">
                  <div
                    className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-white p-2 border border-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_10px_22px_-10px_rgba(28,25,23,0.2)] flex items-center justify-center overflow-hidden relative"
                    style={{
                      backgroundImage: `radial-gradient(circle at 50% 65%, ${item.accentColor}22 0%, rgba(255,255,255,0) 72%)`,
                    }}
                  >
                    <ResilientImage
                      src={previewSrc}
                      alt={item.labelEn}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <input
                    ref={(el) => {
                      fileInputRefs.current[item.id] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadImage(item.id, e.target.files)}
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRefs.current[item.id]?.click()}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold rounded-xl bg-white/90 hover:bg-white border border-[#DED6C8] text-[#1C1917] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploading ? 'Uploading...' : 'Upload Image'}</span>
                  </button>
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[#57534E]">
                        Label (English)
                      </span>
                      <input
                        type="text"
                        maxLength={60}
                        value={item.labelEn}
                        onChange={(e) => patchItem(item.id, { labelEn: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white/90 border border-[#DED6C8] text-xs font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <span className="text-[11px] font-semibold text-[#57534E]">
                        Label (Bengali)
                      </span>
                      <input
                        type="text"
                        maxLength={60}
                        value={item.labelBn}
                        onChange={(e) => patchItem(item.id, { labelBn: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white/90 border border-[#DED6C8] text-xs font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30"
                      />
                    </label>
                  </div>

                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-[#57534E]">
                      Linked Store Product
                    </span>
                    <select
                      value={item.productId}
                      onChange={(e) => patchItem(item.id, { productId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white/90 border border-[#DED6C8] text-xs font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatBDT(p.price, 'en')})
                        </option>
                      ))}
                    </select>
                    {linkedProduct && (
                      <p className="text-[11px] text-[#78716C] tabular-nums">
                        Live Price: {formatBDT(linkedProduct.price, 'en')} · {linkedProduct.categoryLabel}
                      </p>
                    )}
                  </label>

                  <label className="space-y-1 block">
                    <span className="text-[11px] font-semibold text-[#57534E]">
                      Image URL or Preset Token
                    </span>
                    <input
                      type="text"
                      maxLength={500}
                      value={item.dollImage}
                      onChange={(e) => patchItem(item.id, { dollImage: e.target.value })}
                      placeholder="/dolls/jamdani or https://..."
                      className="w-full px-3 py-2 rounded-xl bg-white/90 border border-[#DED6C8] text-xs text-[#1C1917] font-mono focus:outline-none focus:ring-2 focus:ring-[#7A1C32]/30"
                    />
                  </label>
                </div>
              </div>

              {/* Built-in Preset Picker + Spotlight Color */}
              <div className="pt-3 border-t border-[#1C1917]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold text-[#57534E]">
                    Quick Doll Preset
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BUILT_IN_DOLL_PRESETS.map((preset) => {
                      const active = item.dollImage === preset.token;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.labelEn}
                          onClick={() =>
                            patchItem(item.id, {
                              dollImage: preset.token,
                              accentColor: preset.accentHex,
                            })
                          }
                          className={`w-9 h-9 rounded-lg p-0.5 bg-white border transition-all cursor-pointer overflow-hidden ${
                            active
                              ? 'border-[#7A1C32] ring-2 ring-[#7A1C32]/30 scale-105'
                              : 'border-[#DED6C8] hover:border-[#1C1917]'
                          }`}
                        >
                          <img
                            src={preset.image}
                            alt={preset.labelEn}
                            className="w-full h-full object-contain"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 shrink-0">
                  <span className="block text-[11px] font-semibold text-[#57534E]">
                    Spotlight Glow Color
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ACCENT_SWATCHES.slice(0, 6).map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Spotlight ${hex}`}
                        onClick={() => patchItem(item.id, { accentColor: hex })}
                        className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                          item.accentColor.toLowerCase() === hex.toLowerCase()
                            ? 'ring-2 ring-offset-1 ring-[#1C1917] scale-110'
                            : 'border border-black/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom spotlight color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(item.accentColor) ? item.accentColor : '#F85606'}
                      onChange={(e) => patchItem(item.id, { accentColor: e.target.value })}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
