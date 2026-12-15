import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Boxes,
  Calendar,
  Check,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Package,
  PenTool,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import {
  getSignatureFontClass,
  getSignatureInkClass,
  loadPdfSignatureSettings,
  savePdfSignatureSettings,
  type PdfSignatureSettings,
} from '../../lib/pdfSignature';
import {
  addPurchaseEntryToFirestore,
  deletePurchaseEntryFromFirestore,
  saveProductToFirestore,
} from '../../lib/storeSync';
import type { Product, PurchaseEntry, StoredOrder } from '../../types/store';

interface AdminMonthlyReportTabProps {
  user: User;
  storeName: string;
  storeAddress: string;
  storePhone: string;
  orders: StoredOrder[];
  products: Product[];
  purchaseEntries: PurchaseEntry[];
  visitorCount: number;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

type SheetMode = 'combined' | 'stock-purchase' | 'sales-profit';

interface OrderAccountingRow {
  order: StoredOrder;
  pieces: number;
  itemUnitCosts: number[];
  netProductSales: number;
  discount: number;
  delivery: number;
  billedTotal: number;
  purchaseCost: number;
  profit: number;
}

interface ProductMonthlyBreakdown {
  productId: string;
  name: string;
  qtySold: number;
  avgSellPrice: number;
  totalSales: number;
  unitCost: number;
  totalCost: number;
  grossMargin: number;
}

interface CatalogStockRow {
  product: Product;
  unitCost: number;
  hasCostSet: boolean;
  unitSellPrice: number;
  unitProfit: number;
}

const BENGALI_MONTH_NAMES = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const SHEET_TABS: {
  key: SheetMode;
  label: string;
  shortDesc: string;
}[] = [
  {
    key: 'combined',
    label: 'সম্পূর্ণ হিসাব সিট (আগের সব)',
    shortDesc: 'অর্ডার, ক্রয়, বিক্রয় ও লাভ একত্রে',
  },
  {
    key: 'stock-purchase',
    label: 'স্টক ও ক্রয় সিট',
    shortDesc: 'ক্যাটালগ স্টক, প্রতি পিস কেনা দাম ও ক্রয় খাতা',
  },
  {
    key: 'sales-profit',
    label: 'বিক্রয় ও লাভ সিট',
    shortDesc: 'বিক্রয় মূল্য − ক্রয় মূল্য = লাভের বিস্তারিত',
  },
];

function formatPeriodLabel(year: string, monthNum: string): string {
  const monthName =
    monthNum === 'all'
      ? ''
      : BENGALI_MONTH_NAMES[Number(monthNum) - 1] || monthNum;

  if (year === 'all' && monthNum === 'all') {
    return 'সকল বছর ও সকল মাস (সম্পূর্ণ হিসাব)';
  }
  if (year !== 'all' && monthNum === 'all') {
    return `${year} সালের সকল মাস`;
  }
  if (year === 'all' && monthNum !== 'all') {
    return `সকল বছরের ${monthName} মাস`;
  }
  return `${monthName} ${year}`;
}

function getPeriodSlug(year: string, monthNum: string): string {
  if (year === 'all' && monthNum === 'all') return 'all';
  if (year !== 'all' && monthNum === 'all') return `${year}-all`;
  if (year === 'all' && monthNum !== 'all') return `all-${monthNum}`;
  return `${year}-${monthNum}`;
}

function getTodayDateString(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  if (arr.length === 0) return [];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

function formatSignedBDT(amount: number): string {
  if (amount < 0) {
    return `-${formatBDT(Math.abs(amount), 'bn')}`;
  }
  return formatBDT(amount, 'bn');
}

export function AdminMonthlyReportTab({
  user,
  storeName,
  storeAddress,
  storePhone,
  orders,
  products,
  purchaseEntries,
  visitorCount,
  onSuccess,
  onError,
}: AdminMonthlyReportTabProps) {
  const nowDate = useMemo(() => new Date(), []);
  const currentYearStr = String(nowDate.getFullYear());
  const currentMonthStr = String(nowDate.getMonth() + 1).padStart(2, '0');

  const [sheetMode, setSheetMode] = useState<SheetMode>('combined');
  const [selectedMonthNum, setSelectedMonthNum] = useState<string>(currentMonthStr);
  const [selectedYear, setSelectedYear] = useState<string>(currentYearStr);
  const [excludeCancelled, setExcludeCancelled] = useState<boolean>(true);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  // Quick inline cost editing inside Stock & Purchase Sheet
  const [catalogCostDrafts, setCatalogCostDrafts] = useState<Record<string, string>>({});
  const [savingCatalogId, setSavingCatalogId] = useState<string | null>(null);

  // New purchase / expense entry form
  const [entryDate, setEntryDate] = useState<string>(() => getTodayDateString());
  const [entryTitle, setEntryTitle] = useState<string>('');
  const [entrySupplier, setEntrySupplier] = useState<string>('');
  const [entryCategory, setEntryCategory] = useState<'stock-purchase' | 'other-expense'>(
    'stock-purchase',
  );
  const [entryQty, setEntryQty] = useState<string>('1');
  const [entryAmount, setEntryAmount] = useState<string>('');
  const [savingEntry, setSavingEntry] = useState<boolean>(false);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  // Keyboard-typed PDF signature settings (persisted in localStorage)
  const [signatureSettings, setSignatureSettings] = useState<PdfSignatureSettings>(() =>
    loadPdfSignatureSettings(),
  );

  useEffect(() => {
    savePdfSignatureSettings(signatureSettings);
  }, [signatureSettings]);

  const printPagesContainerRef = useRef<HTMLDivElement | null>(null);

  const productById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const availableYears = useMemo(() => {
    const currentYear = nowDate.getFullYear();
    const yearsSet = new Set<number>();
    for (let y = currentYear; y >= 2020; y -= 1) {
      yearsSet.add(y);
    }

    orders.forEach((o) => {
      if (o.monthKey && /^\d{4}-\d{2}$/.test(o.monthKey)) {
        yearsSet.add(Number(o.monthKey.slice(0, 4)));
      }
    });

    purchaseEntries.forEach((p) => {
      if (p.monthKey && /^\d{4}-\d{2}$/.test(p.monthKey)) {
        yearsSet.add(Number(p.monthKey.slice(0, 4)));
      }
    });

    return Array.from(yearsSet)
      .sort((a, b) => b - a)
      .map(String);
  }, [orders, purchaseEntries, nowDate]);

  const selectedPeriodLabel = useMemo(
    () => formatPeriodLabel(selectedYear, selectedMonthNum),
    [selectedYear, selectedMonthNum],
  );
  const selectedPeriodSlug = useMemo(
    () => getPeriodSlug(selectedYear, selectedMonthNum),
    [selectedYear, selectedMonthNum],
  );

  const matchesSelectedPeriod = (monthKey?: string): boolean => {
    if (selectedYear === 'all' && selectedMonthNum === 'all') return true;
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return false;
    const [y, m] = monthKey.split('-');
    if (selectedYear !== 'all' && y !== selectedYear) return false;
    if (selectedMonthNum !== 'all' && m !== selectedMonthNum) return false;
    return true;
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!matchesSelectedPeriod(o.monthKey)) return false;
      if (excludeCancelled && o.status === 'বাতিল') return false;
      return true;
    });
  }, [orders, selectedYear, selectedMonthNum, excludeCancelled]);

  const filteredPurchases = useMemo(() => {
    return purchaseEntries.filter((e) => matchesSelectedPeriod(e.monthKey));
  }, [purchaseEntries, selectedYear, selectedMonthNum]);

  const orderRows = useMemo<OrderAccountingRow[]>(() => {
    return filteredOrders.map((order) => {
      let pieces = 0;
      let purchaseCost = 0;
      const itemUnitCosts: number[] = [];

      order.items.forEach((item) => {
        pieces += item.quantity;
        const unitCost =
          typeof item.unitCost === 'number'
            ? item.unitCost
            : productById.get(item.productId)?.costPrice ?? 0;
        itemUnitCosts.push(unitCost);
        purchaseCost += unitCost * item.quantity;
      });

      const discount = order.discountAmount || 0;
      const delivery = order.deliveryFee || 0;
      const netProductSales = Math.max(0, order.subtotal - discount);
      const profit = netProductSales - purchaseCost;

      return {
        order,
        pieces,
        itemUnitCosts,
        netProductSales,
        discount,
        delivery,
        billedTotal: order.total,
        purchaseCost,
        profit,
      };
    });
  }, [filteredOrders, productById]);

  const productBreakdown = useMemo<ProductMonthlyBreakdown[]>(() => {
    const map = new Map<
      string,
      {
        productId: string;
        name: string;
        qtySold: number;
        totalSales: number;
        totalCost: number;
      }
    >();

    filteredOrders.forEach((order) => {
      order.items.forEach((item) => {
        const existing = map.get(item.productId);
        const unitCost =
          typeof item.unitCost === 'number'
            ? item.unitCost
            : productById.get(item.productId)?.costPrice ?? 0;
        const lineSales = item.lineTotal ?? item.unitPrice * item.quantity;
        const lineCost = unitCost * item.quantity;

        if (existing) {
          existing.qtySold += item.quantity;
          existing.totalSales += lineSales;
          existing.totalCost += lineCost;
        } else {
          map.set(item.productId, {
            productId: item.productId,
            name: item.name,
            qtySold: item.quantity,
            totalSales: lineSales,
            totalCost: lineCost,
          });
        }
      });
    });

    return Array.from(map.values())
      .map((entry) => ({
        productId: entry.productId,
        name: entry.name,
        qtySold: entry.qtySold,
        avgSellPrice: Math.round(entry.totalSales / Math.max(1, entry.qtySold)),
        totalSales: entry.totalSales,
        unitCost: Math.round(entry.totalCost / Math.max(1, entry.qtySold)),
        totalCost: entry.totalCost,
        grossMargin: entry.totalSales - entry.totalCost,
      }))
      .sort((a, b) => b.totalSales - a.totalSales);
  }, [filteredOrders, productById]);

  const catalogStockRows = useMemo<CatalogStockRow[]>(() => {
    return products.map((product) => {
      const hasCostSet = typeof product.costPrice === 'number';
      const unitCost = hasCostSet ? product.costPrice || 0 : 0;
      const unitSellPrice = product.price;
      const unitProfit = unitSellPrice - unitCost;
      return {
        product,
        unitCost,
        hasCostSet,
        unitSellPrice,
        unitProfit,
      };
    });
  }, [products]);

  const stockStats = useMemo(() => {
    const totalProducts = catalogStockRows.length;
    const inStockCount = catalogStockRows.filter(
      (r) => r.product.stockStatus === 'In Stock',
    ).length;
    const limitedStockCount = catalogStockRows.filter(
      (r) => r.product.stockStatus === 'Limited Stock',
    ).length;
    const outOfStockCount = catalogStockRows.filter(
      (r) => r.product.stockStatus === 'Out of Stock',
    ).length;
    const costConfiguredCount = catalogStockRows.filter((r) => r.hasCostSet).length;
    const missingCostCount = totalProducts - costConfiguredCount;
    const totalCatalogUnitCost = catalogStockRows.reduce((s, r) => s + r.unitCost, 0);
    const totalCatalogUnitSell = catalogStockRows.reduce(
      (s, r) => s + r.unitSellPrice,
      0,
    );

    return {
      totalProducts,
      inStockCount,
      limitedStockCount,
      outOfStockCount,
      costConfiguredCount,
      missingCostCount,
      totalCatalogUnitCost,
      totalCatalogUnitSell,
    };
  }, [catalogStockRows]);

  const summary = useMemo(() => {
    const totalOrdersCount = orderRows.length;
    const totalPiecesSold = orderRows.reduce((s, r) => s + r.pieces, 0);
    const totalGrossSubtotal = orderRows.reduce((s, r) => s + r.order.subtotal, 0);
    const totalDiscount = orderRows.reduce((s, r) => s + r.discount, 0);
    const totalNetProductSales = orderRows.reduce((s, r) => s + r.netProductSales, 0);
    const totalDeliveryFee = orderRows.reduce((s, r) => s + r.delivery, 0);
    const totalBilledRevenue = orderRows.reduce((s, r) => s + r.billedTotal, 0);
    const totalSoldCogs = orderRows.reduce((s, r) => s + r.purchaseCost, 0);

    const stockPurchasesTotal = filteredPurchases
      .filter((p) => p.category === 'stock-purchase')
      .reduce((s, p) => s + p.amount, 0);
    const otherExpensesTotal = filteredPurchases
      .filter((p) => p.category === 'other-expense')
      .reduce((s, p) => s + p.amount, 0);
    const ledgerTotalSpend = stockPurchasesTotal + otherExpensesTotal;

    const grossSalesProfit = totalNetProductSales - totalSoldCogs;
    const netBusinessProfit = grossSalesProfit - otherExpensesTotal;
    const totalPurchaseAndStockSpend = totalSoldCogs + stockPurchasesTotal;

    return {
      totalOrdersCount,
      totalPiecesSold,
      totalGrossSubtotal,
      totalDiscount,
      totalNetProductSales,
      totalDeliveryFee,
      totalBilledRevenue,
      totalSoldCogs,
      stockPurchasesTotal,
      otherExpensesTotal,
      ledgerTotalSpend,
      totalPurchaseAndStockSpend,
      grossSalesProfit,
      netBusinessProfit,
    };
  }, [orderRows, filteredPurchases]);

  const handleSaveCatalogCost = async (product: Product) => {
    const raw = catalogCostDrafts[product.id];
    const nextCost = Math.round(Number(raw));
    if (!Number.isFinite(nextCost) || nextCost < 0) {
      onError('সঠিক প্রতি পিস ক্রয়মূল্য (০ বা তার বেশি) লিখুন।');
      return;
    }
    setSavingCatalogId(product.id);
    onError('');
    try {
      await saveProductToFirestore(
        { ...product, costPrice: nextCost },
        user.uid,
        product.published !== false,
      );
      setCatalogCostDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      onSuccess(`"${product.name}"-এর প্রতি পিস ক্রয়মূল্য (${formatBDT(nextCost, 'bn')}) সেভ হয়েছে।`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ক্রয়মূল্য সেভ করা যায়নি।');
    } finally {
      setSavingCatalogId(null);
    }
  };

  const handleStockStatusQuickChange = async (product: Product, stockStatus: string) => {
    onError('');
    try {
      await saveProductToFirestore(
        { ...product, stockStatus },
        user.uid,
        product.published !== false,
      );
      onSuccess(`"${product.name}"-এর স্টক অবস্থা আপডেট হয়েছে।`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'স্টক অবস্থা আপডেট করা যায়নি।');
    }
  };

  const handleAddPurchaseEntry = async (e: FormEvent) => {
    e.preventDefault();
    onError('');

    const cleanTitle = entryTitle.trim();
    const qty = Math.round(Number(entryQty) || 1);
    const amount = Math.round(Number(entryAmount) || 0);

    if (cleanTitle.length < 2) {
      onError('ক্রয় বা খরচের বিবরণ লিখুন (কমপক্ষে ২ অক্ষর)।');
      return;
    }
    if (amount < 1) {
      onError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }

    setSavingEntry(true);
    try {
      await addPurchaseEntryToFirestore(
        {
          date: entryDate,
          title: cleanTitle,
          supplier: entrySupplier.trim() || undefined,
          category: entryCategory,
          quantity: Math.max(1, qty),
          amount,
        },
        user.uid,
      );
      setEntryTitle('');
      setEntrySupplier('');
      setEntryQty('1');
      setEntryAmount('');
      const [addedYear, addedMonthNum] = entryDate.slice(0, 7).split('-');
      if (selectedYear !== 'all' && addedYear && addedYear !== selectedYear) {
        setSelectedYear(addedYear);
      }
      if (selectedMonthNum !== 'all' && addedMonthNum && addedMonthNum !== selectedMonthNum) {
        setSelectedMonthNum(addedMonthNum);
      }
      onSuccess('মাসিক ক্রয় ও খরচের খাতায় এন্ট্রি যুক্ত হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'এন্ট্রি সংরক্ষণ করা যায়নি।');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeletePurchaseEntry = async (entryId: string) => {
    try {
      await deletePurchaseEntryFromFirestore(entryId);
      setConfirmDeleteEntryId(null);
      onSuccess('ক্রয়/খরচের এন্ট্রিটি মুছে ফেলা হয়েছে।');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'এন্ট্রি মুছে ফেলা যায়নি।');
    }
  };

  const orderPageChunks = useMemo(() => {
    const chunks = chunkArray(orderRows, 10);
    return chunks.length > 0 ? chunks : [[]];
  }, [orderRows]);

  const stockCatalogChunks = useMemo(() => {
    const chunks = chunkArray(catalogStockRows, 14);
    return chunks.length > 0 ? chunks : [[]];
  }, [catalogStockRows]);

  const handleDownloadPdf = async () => {
    if (!printPagesContainerRef.current) return;
    setExportingPdf(true);
    onError('');
    try {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 1500)),
          ]);
        } catch {
          // Proceed with fallback fonts if webfont loading stalls
        }
      }

      const pageNodes = Array.from(
        printPagesContainerRef.current.querySelectorAll<HTMLElement>('[data-pdf-page]'),
      );
      if (pageNodes.length === 0) return;

      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      for (let idx = 0; idx < pageNodes.length; idx++) {
        if (idx > 0) pdf.addPage();
        const canvas = await html2canvas(pageNodes[idx], {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#FFFFFF',
          scrollX: 0,
          scrollY: 0,
          windowWidth: 794,
          logging: false,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = pageWidth;
        const imgHeight = Math.min(pageHeight, (canvas.height * imgWidth) / canvas.width);
        pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight, undefined, 'FAST');
      }

      const filePrefix =
        sheetMode === 'stock-purchase'
          ? 'mallika-stock-purchase-sheet'
          : sheetMode === 'sales-profit'
            ? 'mallika-sales-profit-sheet'
            : 'mallika-monthly-sheet';
      const labelSuffix =
        sheetMode === 'stock-purchase'
          ? 'স্টক ও ক্রয় সিট'
          : sheetMode === 'sales-profit'
            ? 'বিক্রয় ও লাভ সিট'
            : 'সম্পূর্ণ মাসিক হিসাব';

      pdf.save(`${filePrefix}-${selectedPeriodSlug}.pdf`);
      onSuccess(`"${selectedPeriodLabel}"-এর ${labelSuffix} PDF ডাউনলোড হয়েছে।`);
    } catch (err) {
      onError(
        err instanceof Error
          ? `PDF তৈরি করা যায়নি: ${err.message}`
          : 'PDF ডাউনলোড করতে সমস্যা হয়েছে।',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    const lines: string[] = [];
    const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    if (sheetMode === 'stock-purchase') {
      lines.push(['Stock & Purchase Sheet', selectedPeriodLabel].map(esc).join(','));
      lines.push('');
      lines.push(['Catalog Stock & Purchase Unit Cost'].map(esc).join(','));
      lines.push(
        [
          'Product',
          'Category',
          'Stock Status',
          'Purchase Cost per Piece (BDT)',
          'Selling Price per Piece (BDT)',
          'Profit per Piece (Sell - Cost)',
        ]
          .map(esc)
          .join(','),
      );
      catalogStockRows.forEach((r) => {
        lines.push(
          [
            r.product.name,
            r.product.categoryLabel,
            r.product.stockStatus,
            r.hasCostSet ? r.unitCost : 0,
            r.unitSellPrice,
            r.unitProfit,
          ]
            .map(esc)
            .join(','),
        );
      });

      lines.push('');
      lines.push(['Monthly Purchase & Expense Ledger'].map(esc).join(','));
      lines.push(['Date', 'Title', 'Supplier', 'Category', 'Qty', 'Amount (BDT)'].map(esc).join(','));
      filteredPurchases.forEach((p) => {
        lines.push(
          [
            p.date,
            p.title,
            p.supplier || '',
            p.category === 'stock-purchase' ? 'Stock Purchase' : 'Other Expense',
            p.quantity,
            p.amount,
          ]
            .map(esc)
            .join(','),
        );
      });

      lines.push('');
      lines.push(['Sold Products Purchase Cost (COGS)'].map(esc).join(','));
      lines.push(['Product', 'Qty Sold', 'Unit Purchase Cost (BDT)', 'Total Purchase Cost (BDT)'].map(esc).join(','));
      productBreakdown.forEach((p) => {
        lines.push([p.name, p.qtySold, p.unitCost, p.totalCost].map(esc).join(','));
      });
    } else if (sheetMode === 'sales-profit') {
      lines.push(['Sales & Profit Sheet (Sales - Purchase Cost = Profit)', selectedPeriodLabel].map(esc).join(','));
      lines.push(
        ['Summary', 'Sales Price (Net Products)', 'Purchase Cost (COGS)', 'Gross Profit (Sales - Purchase)', 'Other Expenses', 'Net Profit']
          .map(esc)
          .join(','),
      );
      lines.push(
        [
          selectedPeriodLabel,
          summary.totalNetProductSales,
          summary.totalSoldCogs,
          summary.grossSalesProfit,
          summary.otherExpensesTotal,
          summary.netBusinessProfit,
        ]
          .map(esc)
          .join(','),
      );

      lines.push('');
      lines.push(['Product-wise Sales, Purchase Cost & Profit'].map(esc).join(','));
      lines.push(
        [
          'Product',
          'Qty Sold',
          'Avg Sell Price (BDT)',
          'Total Sales Price (BDT)',
          'Unit Purchase Cost (BDT)',
          'Total Purchase Cost (BDT)',
          'Profit = Sales - Purchase (BDT)',
        ]
          .map(esc)
          .join(','),
      );
      productBreakdown.forEach((p) => {
        lines.push(
          [
            p.name,
            p.qtySold,
            p.avgSellPrice,
            p.totalSales,
            p.unitCost,
            p.totalCost,
            p.grossMargin,
          ]
            .map(esc)
            .join(','),
        );
      });

      lines.push('');
      lines.push(['Order-wise Sales, Purchase Cost & Profit'].map(esc).join(','));
      lines.push(
        [
          'Order ID',
          'Date',
          'Customer',
          'Qty',
          'Sales Subtotal (BDT)',
          'Discount (BDT)',
          'Net Sales Price (BDT)',
          'Delivery (BDT)',
          'Unit Purchase Cost per Piece (BDT)',
          'Total Purchase Cost (BDT)',
          'Profit = Sales - Purchase (BDT)',
          'Status',
        ]
          .map(esc)
          .join(','),
      );
      orderRows.forEach((r) => {
        lines.push(
          [
            r.order.orderId,
            r.order.createdAt,
            r.order.customerName,
            r.pieces,
            r.order.subtotal,
            r.discount,
            r.netProductSales,
            r.delivery,
            r.itemUnitCosts.join(' | '),
            r.purchaseCost,
            r.profit,
            r.order.status,
          ]
            .map(esc)
            .join(','),
        );
      });
    } else {
      lines.push(
        [
          'Month',
          'Order ID',
          'Date',
          'Customer',
          'Phone',
          'Area',
          'Items',
          'Qty',
          'Sales Price Net (BDT)',
          'Discount (BDT)',
          'Delivery (BDT)',
          'Total Billed (BDT)',
          'Unit Purchase Cost per Piece (BDT)',
          'Total Purchase Cost (BDT)',
          'Profit = Sales - Purchase (BDT)',
          'Status',
        ]
          .map(esc)
          .join(','),
      );

      orderRows.forEach((r) => {
        const itemsSummary = r.order.items
          .map((i) => `${i.name} (${i.size}) x${i.quantity}`)
          .join(' | ');
        const unitCostsSummary = r.itemUnitCosts.join(' | ');
        lines.push(
          [
            r.order.monthKey || '',
            r.order.orderId,
            r.order.createdAt,
            r.order.customerName,
            r.order.phone,
            r.order.areaLabel,
            itemsSummary,
            r.pieces,
            r.netProductSales,
            r.discount,
            r.delivery,
            r.billedTotal,
            unitCostsSummary,
            r.purchaseCost,
            r.profit,
            r.order.status,
          ]
            .map(esc)
            .join(','),
        );
      });

      lines.push('');
      lines.push(['Product-wise Monthly Summary'].map(esc).join(','));
      lines.push(
        [
          'Product',
          'Qty Sold',
          'Avg Sell Price (BDT)',
          'Total Sales Price (BDT)',
          'Unit Purchase Cost per Piece (BDT)',
          'Total Purchase Cost (BDT)',
          'Profit = Sales - Purchase (BDT)',
        ]
          .map(esc)
          .join(','),
      );
      productBreakdown.forEach((p) => {
        lines.push(
          [
            p.name,
            p.qtySold,
            p.avgSellPrice,
            p.totalSales,
            p.unitCost,
            p.totalCost,
            p.grossMargin,
          ]
            .map(esc)
            .join(','),
        );
      });

      lines.push('');
      lines.push(['Purchase / Expense Ledger'].map(esc).join(','));
      lines.push(['Date', 'Title', 'Supplier', 'Category', 'Qty', 'Amount (BDT)'].map(esc).join(','));
      filteredPurchases.forEach((p) => {
        lines.push(
          [
            p.date,
            p.title,
            p.supplier || '',
            p.category === 'stock-purchase' ? 'Stock Purchase' : 'Other Expense',
            p.quantity,
            p.amount,
          ]
            .map(esc)
            .join(','),
        );
      });
    }

    const filePrefix =
      sheetMode === 'stock-purchase'
        ? 'mallika-stock-purchase-sheet'
        : sheetMode === 'sales-profit'
          ? 'mallika-sales-profit-sheet'
          : 'mallika-monthly-sheet';

    const blob = new Blob(['\uFEFF' + lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filePrefix}-${selectedPeriodSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onSuccess('CSV ফাইল ডাউনলোড সম্পন্ন হয়েছে।');
  };

  const activeDownloadLabel =
    sheetMode === 'stock-purchase'
      ? 'স্টক ও ক্রয় PDF ডাউনলোড'
      : sheetMode === 'sales-profit'
        ? 'বিক্রয় ও লাভ PDF ডাউনলোড'
        : 'সম্পূর্ণ হিসাব PDF ডাউনলোড';

  const renderPurchaseLedgerSection = () => (
    <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-5">
      <div>
        <h4 className="text-base font-bold text-[#1C1917]">
          নতুন পণ্য ক্রয় ও দোকানের খরচ খাতা
        </h4>
        <p className="text-xs text-[#57534E] mt-0.5">
          পাইকারি মাল ক্রয়, তাঁতিকে পেমেন্ট বা প্যাকেজিং/অন্যান্য খরচ এখানে লিখলে মাসিক হিসাব, স্টক-ক্রয় সিট ও PDF-এ স্বয়ংক্রিয়ভাবে যুক্ত হবে।
        </p>
      </div>

      <form
        onSubmit={handleAddPurchaseEntry}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 p-4 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9]"
      >
        <div>
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            তারিখ
          </label>
          <input
            type="date"
            required
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-[#DED6C8] rounded-lg tabular-nums"
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            পণ্য ক্রয় / খরচের বিবরণ *
          </label>
          <input
            type="text"
            required
            minLength={2}
            maxLength={160}
            value={entryTitle}
            onChange={(e) => setEntryTitle(e.target.value)}
            placeholder="যেমন: জামদানি শাড়ি ১০ পিস ক্রয় / প্যাকেজিং"
            className="w-full px-3 py-2 text-sm bg-white border border-[#DED6C8] rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            ধরন
          </label>
          <select
            value={entryCategory}
            onChange={(e) =>
              setEntryCategory(
                e.target.value === 'other-expense' ? 'other-expense' : 'stock-purchase',
              )
            }
            className="w-full px-3 py-2 text-sm bg-white border border-[#DED6C8] rounded-lg"
          >
            <option value="stock-purchase">নতুন স্টক ক্রয়</option>
            <option value="other-expense">অন্যান্য খরচ</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            সাপ্লায়ার / পরিমাণ
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              maxLength={120}
              value={entrySupplier}
              onChange={(e) => setEntrySupplier(e.target.value)}
              placeholder="দোকান/নাম"
              className="w-full min-w-0 px-2.5 py-2 text-sm bg-white border border-[#DED6C8] rounded-lg"
            />
            <input
              type="number"
              min={1}
              max={100000}
              value={entryQty}
              onChange={(e) => setEntryQty(e.target.value)}
              aria-label="পরিমাণ"
              className="w-16 px-2 py-2 text-sm text-center tabular-nums bg-white border border-[#DED6C8] rounded-lg shrink-0"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            মোট টাকা (৳) *
          </label>
          <div className="flex gap-1.5">
            <input
              type="number"
              required
              min={1}
              max={100000000}
              value={entryAmount}
              onChange={(e) => setEntryAmount(e.target.value)}
              placeholder="৳ টাকা"
              className="w-full min-w-0 px-2.5 py-2 text-sm font-bold tabular-nums bg-white border border-[#DED6C8] rounded-lg"
            />
            <button
              type="submit"
              disabled={savingEntry}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold bg-[#7A1C32] hover:bg-[#5E1425] text-white rounded-lg shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>যোগ</span>
            </button>
          </div>
        </div>
      </form>

      {filteredPurchases.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DF] text-xs font-semibold text-[#78716C]">
                <th className="py-2.5 pr-4">তারিখ</th>
                <th className="py-2.5 pr-4">বিবরণ</th>
                <th className="py-2.5 pr-4">সাপ্লায়ার</th>
                <th className="py-2.5 pr-4">ধরন</th>
                <th className="py-2.5 pr-4 text-center">পরিমাণ</th>
                <th className="py-2.5 pr-4 text-right">টাকা (৳)</th>
                <th className="py-2.5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DF]">
              {filteredPurchases.map((entry) => (
                <tr key={entry.id}>
                  <td className="py-2.5 pr-4 tabular-nums text-xs text-[#57534E]">
                    {entry.date}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                    {entry.title}
                  </td>
                  <td className="py-2.5 pr-4 text-[#57534E]">
                    {entry.supplier || '—'}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                        entry.category === 'stock-purchase'
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#F3ECE1] text-[#57534E]'
                      }`}
                    >
                      {entry.category === 'stock-purchase'
                        ? 'স্টক ক্রয়'
                        : 'অন্যান্য খরচ'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-center tabular-nums">
                    {entry.quantity.toLocaleString('bn-BD')}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-bold tabular-nums text-[#B45309]">
                    {formatBDT(entry.amount, 'bn')}
                  </td>
                  <td className="py-2.5 text-right">
                    {confirmDeleteEntryId === entry.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeletePurchaseEntry(entry.id)}
                          className="px-2.5 py-1 text-xs font-bold bg-[#B91C1C] text-white rounded-lg cursor-pointer"
                        >
                          মুছুন
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEntryId(null)}
                          className="px-2 py-1 text-xs text-[#57534E] cursor-pointer"
                        >
                          না
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEntryId(entry.id)}
                        aria-label="মুছুন"
                        className="p-1.5 text-[#78716C] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-[#78716C] py-2">
          নির্বাচিত মাসে এখনো কোনো অতিরিক্ত ক্রয় বা খরচের এন্ট্রি যোগ করা হয়নি।
        </p>
      )}
    </div>
  );

  const renderProductBreakdownTable = () => (
    <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#7A1C32]" />
          <span>পণ্যভিত্তিক বিক্রয়, ক্রয় মূল্য ও লাভের হিসাব</span>
        </h4>
        <span className="text-xs text-[#78716C]">
          লাভ = বিক্রয় মূল্য − ক্রয় মূল্য (কেনা দাম স্টক সিট বা পণ্য এডিটর থেকে সেট করুন)
        </span>
      </div>

      {productBreakdown.length === 0 ? (
        <p className="text-sm text-[#78716C] py-4 text-center">
          এই মাসে কোনো পণ্য বিক্রয়ের তথ্য নেই।
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DF] text-xs font-semibold text-[#78716C]">
                <th className="py-2.5 pr-4">পণ্যের নাম</th>
                <th className="py-2.5 pr-4 text-center">বিক্রি (পিস)</th>
                <th className="py-2.5 pr-4 text-right">প্রতি পিস কেনা দাম</th>
                <th className="py-2.5 pr-4 text-right">মোট ক্রয় মূল্য</th>
                <th className="py-2.5 pr-4 text-right">গড় বিক্রয় দর</th>
                <th className="py-2.5 pr-4 text-right">মোট বিক্রয় মূল্য</th>
                <th className="py-2.5 text-right">লাভ (বিক্রয় − ক্রয়)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DF]">
              {productBreakdown.map((item) => (
                <tr key={item.productId}>
                  <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                    {item.name}
                  </td>
                  <td className="py-2.5 pr-4 text-center tabular-nums">
                    {item.qtySold.toLocaleString('bn-BD')}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-[#92400E]">
                    {formatBDT(item.unitCost, 'bn')}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-[#B45309]">
                    {formatBDT(item.totalCost, 'bn')}
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-[#57534E]">
                    {formatBDT(item.avgSellPrice, 'bn')}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-semibold tabular-nums">
                    {formatBDT(item.totalSales, 'bn')}
                  </td>
                  <td
                    className={`py-2.5 text-right font-bold tabular-nums ${
                      item.grossMargin >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatSignedBDT(item.grossMargin)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderOrderLedgerTable = () => (
    <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
      <h4 className="text-base font-bold text-[#1C1917]">
        অর্ডারভিত্তিক সম্পূর্ণ হিসাব তালিকা ({orderRows.length.toLocaleString('bn-BD')}টি অর্ডার)
      </h4>

      {orderRows.length === 0 ? (
        <p className="text-sm text-[#78716C] py-6 text-center">
          নির্বাচিত মাসে কোনো অর্ডার পাওয়া যায়নি।
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DF] text-xs font-semibold text-[#78716C]">
                <th className="py-2.5 pr-3">অর্ডার নং</th>
                <th className="py-2.5 pr-3">তারিখ</th>
                <th className="py-2.5 pr-3">ক্রেতা ও মোবাইল</th>
                <th className="py-2.5 pr-3">পণ্য ও পরিমাণ</th>
                <th className="py-2.5 pr-3 text-right">ছাড়</th>
                <th className="py-2.5 pr-3 text-right">ডেলিভারি</th>
                <th className="py-2.5 pr-3 text-right whitespace-nowrap">বিক্রয় মূল্য (নিট)</th>
                <th className="py-2.5 pr-3 text-right whitespace-nowrap">মোট বিল</th>
                <th className="py-2.5 pr-3 text-right whitespace-nowrap">প্রতি পিস কেনা দাম</th>
                <th className="py-2.5 pr-3 text-right whitespace-nowrap">মোট ক্রয় মূল্য</th>
                <th className="py-2.5 pr-3 text-right whitespace-nowrap">লাভ (বিক্রয় − ক্রয়)</th>
                <th className="py-2.5 text-right">স্ট্যাটাস</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DF]">
              {orderRows.map((row) => (
                <tr key={row.order.docId}>
                  <td className="py-3 pr-3 font-bold tabular-nums text-[#1C1917] whitespace-nowrap align-top">
                    #{row.order.orderId}
                  </td>
                  <td className="py-3 pr-3 text-xs text-[#57534E] align-top">
                    {row.order.createdAt}
                  </td>
                  <td className="py-3 pr-3 align-top">
                    <p className="font-semibold text-[#1C1917]">
                      {row.order.customerName}
                    </p>
                    <p className="text-xs text-[#78716C] tabular-nums">
                      {row.order.phone}
                    </p>
                  </td>
                  <td className="py-3 pr-3 text-xs text-[#1C1917] max-w-[220px] align-top space-y-0.5">
                    {row.order.items.map((i, idx) => (
                      <div key={`${i.productId}-${idx}`}>
                        {i.name} × {i.quantity.toLocaleString('bn-BD')}
                      </div>
                    ))}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums text-xs text-[#166534] align-top">
                    {row.discount > 0 ? `-${formatBDT(row.discount, 'bn')}` : '—'}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums text-xs text-[#57534E] align-top">
                    {formatBDT(row.delivery, 'bn')}
                  </td>
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums text-[#166534] align-top">
                    {formatBDT(row.netProductSales, 'bn')}
                  </td>
                  <td className="py-3 pr-3 text-right font-bold tabular-nums text-[#1C1917] align-top">
                    {formatBDT(row.billedTotal, 'bn')}
                  </td>
                  <td className="py-3 pr-3 text-right font-semibold tabular-nums text-[#92400E] align-top space-y-0.5">
                    {row.itemUnitCosts.map((unitCost, idx) => (
                      <div key={idx}>{formatBDT(unitCost, 'bn')}</div>
                    ))}
                  </td>
                  <td className="py-3 pr-3 text-right tabular-nums text-[#B45309] align-top">
                    {formatBDT(row.purchaseCost, 'bn')}
                  </td>
                  <td
                    className={`py-3 pr-3 text-right font-bold tabular-nums align-top ${
                      row.profit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatSignedBDT(row.profit)}
                  </td>
                  <td className="py-3 text-right text-xs font-semibold text-[#57534E] whitespace-nowrap align-top">
                    {row.order.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderThreeWayFormulaBox = () => (
    <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-bold text-[#1C1917]">
          ৩-ধাপের ক্রয়, বিক্রয় ও লাভ হিসাব (ক্রয় − বিক্রয় মূল্য = লাভ)
        </h4>
        <span className="text-xs font-semibold text-[#7A1C32] bg-[#FAF4EC] border border-[#E5DEC9] px-3 py-1 rounded-lg">
          {selectedPeriodLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-1">
          <p className="text-xs font-bold text-[#92400E]">১. ক্রয় মূল্য (মোট কেনা খরচ)</p>
          <p className="text-2xl font-bold text-[#B45309] tabular-nums">
            {formatBDT(summary.totalSoldCogs, 'bn')}
          </p>
          <p className="text-xs text-[#78350F] tabular-nums">
            বিক্রিত {summary.totalPiecesSold.toLocaleString('bn-BD')} পিসের কেনা দাম · স্টক ক্রয় খাতা:{' '}
            {formatBDT(summary.stockPurchasesTotal, 'bn')}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] space-y-1">
          <p className="text-xs font-bold text-[#166534]">২. বিক্রয় মূল্য (নিট পণ্য বিক্রয়)</p>
          <p className="text-2xl font-bold text-[#166534] tabular-nums">
            {formatBDT(summary.totalNetProductSales, 'bn')}
          </p>
          <p className="text-xs text-[#15803D] tabular-nums">
            মোট পণ্য: {formatBDT(summary.totalGrossSubtotal, 'bn')}
            {summary.totalDiscount > 0 ? ` − ছাড় ${formatBDT(summary.totalDiscount, 'bn')}` : ''}
            {' · '}ডেলিভারি সহ বিল: {formatBDT(summary.totalBilledRevenue, 'bn')}
          </p>
        </div>

        <div
          className={`p-4 rounded-xl border space-y-1 ${
            summary.grossSalesProfit >= 0
              ? 'bg-[#FDF2F4] border-[#FBCFE8]'
              : 'bg-[#FEF2F2] border-[#FECACA]'
          }`}
        >
          <p
            className={`text-xs font-bold ${
              summary.grossSalesProfit >= 0 ? 'text-[#7A1C32]' : 'text-[#991B1B]'
            }`}
          >
            ৩. লাভের লাইন (বিক্রয় মূল্য − ক্রয় মূল্য)
          </p>
          <p
            className={`text-2xl font-bold tabular-nums ${
              summary.grossSalesProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
            }`}
          >
            {formatSignedBDT(summary.grossSalesProfit)}
          </p>
          <p className="text-xs text-[#57534E] tabular-nums">
            {formatBDT(summary.totalNetProductSales, 'bn')} − {formatBDT(summary.totalSoldCogs, 'bn')} ={' '}
            <strong className={summary.grossSalesProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}>
              {formatSignedBDT(summary.grossSalesProfit)}
            </strong>
          </p>
        </div>
      </div>

      {/* Explicit Single-Line Profit Summary Bar */}
      <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="font-semibold text-[#1C1917] tabular-nums">
          হিসাব সূত্র: বিক্রয় মূল্য ({formatBDT(summary.totalNetProductSales, 'bn')}) − ক্রয় মূল্য ({formatBDT(summary.totalSoldCogs, 'bn')}) ={' '}
          <strong className={summary.grossSalesProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}>
            লাভ {formatSignedBDT(summary.grossSalesProfit)}
          </strong>
        </span>
        <span className="text-[#57534E] tabular-nums">
          অন্যান্য খরচ ({formatBDT(summary.otherExpensesTotal, 'bn')}) বাদে নিট লাভ:{' '}
          <strong className={summary.netBusinessProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}>
            {formatSignedBDT(summary.netBusinessProfit)}
          </strong>
        </span>
      </div>
    </div>
  );

  const signatureFontClass = getSignatureFontClass(signatureSettings.fontStyle);
  const signatureInkClass = getSignatureInkClass(signatureSettings.inkColor);
  const trimmedSignatureName = signatureSettings.nameText.trim();
  const trimmedDesignation =
    signatureSettings.designation.trim() || 'অনুমোদিত স্বাক্ষরকারী';
  const todayPrintDateBn = new Date().toLocaleDateString('bn-BD', { dateStyle: 'medium' });

  const renderPdfSignatureBlock = () => {
    if (!signatureSettings.enabled) return null;
    return (
      <div className="mt-5 pt-2 flex items-end justify-between gap-10">
        <div className="w-[210px] text-left">
          <div className="h-[34px] flex items-end pb-1">
            {signatureSettings.showDate && (
              <span className="text-[11px] text-[#57534E]">তারিখ: {todayPrintDateBn}</span>
            )}
          </div>
          <div className="border-t border-[#78716C] pt-1">
            <p className="text-[10px] font-bold text-[#1C1917]">প্রস্তুত ও যাচাইকৃত</p>
            <p className="text-[9px] text-[#78716C]">হিসাব বিভাগ · {storeName}</p>
          </div>
        </div>

        <div className="w-[250px] text-center">
          <div className="min-h-[42px] flex items-end justify-center pb-1 px-2">
            {trimmedSignatureName ? (
              <span
                className={`${signatureFontClass} ${signatureInkClass} text-[30px] leading-none tracking-normal`}
              >
                {trimmedSignatureName}
              </span>
            ) : (
              <span className="text-[10px] text-[#A8A29E]">&nbsp;</span>
            )}
          </div>
          <div className="border-t border-[#1C1917] pt-1">
            <p className="text-[10px] font-bold text-[#1C1917]">{trimmedDesignation}</p>
            <p className="text-[9px] text-[#57534E]">{storeName}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Download Controls */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
        <div>
          <h3 className="text-xl font-bold text-[#1C1917]">
            মাসিক ক্রয়, বিক্রয়, স্টক ও লাভের হিসাব সিট
          </h3>
          <p className="text-sm text-[#57534E] mt-1">
            ক্রয়, বিক্রয় ও লাভ (বিক্রয় মূল্য − ক্রয় মূল্য = লাভ) আলাদাভাবে দেখুন এবং সম্পূর্ণ হিসাব, স্টক-ক্রয় ও বিক্রয় সিট আলাদা PDF/CSV ডাউনলোড করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-[#1C1917] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>CSV ডাউনলোড</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleDownloadPdf()}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#7A1C32] hover:bg-[#5E1425] disabled:opacity-60 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            {exportingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>{exportingPdf ? 'PDF তৈরি হচ্ছে...' : activeDownloadLabel}</span>
          </button>
        </div>
      </div>

      {/* Sheet Mode Switcher: Combined (Existing) + Stock/Purchase Sheet + Sales/Profit Sheet */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SHEET_TABS.map((tab) => {
          const active = sheetMode === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSheetMode(tab.key)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-[#7A1C32] text-white border-[#7A1C32] shadow-sm'
                  : 'bg-white text-[#1C1917] border-[#E5DEC9] hover:border-[#C4B5A0]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{tab.label}</span>
                {tab.key === 'stock-purchase' && <Boxes className="w-4 h-4 shrink-0" />}
                {tab.key === 'sales-profit' && <TrendingUp className="w-4 h-4 shrink-0" />}
                {tab.key === 'combined' && <FileSpreadsheet className="w-4 h-4 shrink-0" />}
              </div>
              <p
                className={`text-xs mt-1 ${
                  active ? 'text-white/85' : 'text-[#57534E]'
                }`}
              >
                {tab.shortDesc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Month & Year Filter (Separate Month & Year selectors like Date of Birth) */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <Calendar className="w-4 h-4 text-[#7A1C32]" />
            <span>মাস ও সাল নির্বাচন করুন:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="monthly-report-month-select"
                className="text-xs font-semibold text-[#57534E]"
              >
                মাস
              </label>
              <select
                id="monthly-report-month-select"
                value={selectedMonthNum}
                onChange={(e) => setSelectedMonthNum(e.target.value)}
                aria-label="মাস নির্বাচন"
                className="px-3.5 py-2 text-sm font-semibold bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32] cursor-pointer"
              >
                {BENGALI_MONTH_NAMES.map((name, idx) => {
                  const monthVal = String(idx + 1).padStart(2, '0');
                  return (
                    <option key={monthVal} value={monthVal}>
                      {name}
                    </option>
                  );
                })}
                <option value="all">সকল মাস</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="monthly-report-year-select"
                className="text-xs font-semibold text-[#57534E]"
              >
                সাল / ইয়ার
              </label>
              <select
                id="monthly-report-year-select"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="সাল নির্বাচন"
                className="px-3.5 py-2 text-sm font-semibold bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32] cursor-pointer tabular-nums"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
                <option value="all">সকল বছর</option>
              </select>
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-sm font-medium text-[#1C1917] cursor-pointer">
          <input
            type="checkbox"
            checked={excludeCancelled}
            onChange={(e) => setExcludeCancelled(e.target.checked)}
            className="w-4 h-4 accent-[#7A1C32] cursor-pointer"
          />
          <span>বাতিল (Cancelled) অর্ডার বাদ দিয়ে হিসাব করুন</span>
        </label>
      </div>

      {/* Keyboard-Typed PDF Digital Signature Panel */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FAF4EC] border border-[#E5DEC9] flex items-center justify-center text-[#7A1C32]">
              <PenTool className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-base font-bold text-[#1C1917]">
                PDF সিগনেচার (কিবোর্ডে টাইপ করুন)
              </h4>
              <p className="text-xs text-[#57534E]">
                কিবোর্ডে নাম লিখলেই স্বয়ংক্রিয়ভাবে হাতে লেখা সিগনেচার ফন্টে PDF-এর নিচে যুক্ত হবে।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {trimmedSignatureName && (
              <button
                type="button"
                onClick={() =>
                  setSignatureSettings((prev) => ({
                    ...prev,
                    nameText: '',
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#57534E] bg-[#FAF8F4] hover:bg-[#EFE9DF] border border-[#DED6C8] rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>নাম মুছুন</span>
              </button>
            )}

            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#FAF8F4] border border-[#DED6C8] text-xs font-semibold text-[#1C1917] cursor-pointer">
              <input
                type="checkbox"
                checked={signatureSettings.enabled}
                onChange={(e) =>
                  setSignatureSettings((prev) => ({
                    ...prev,
                    enabled: e.target.checked,
                  }))
                }
                className="w-4 h-4 accent-[#7A1C32] cursor-pointer"
              />
              <span>PDF-এর নিচে সিগনেচার দেখান</span>
            </label>
          </div>
        </div>

        {signatureSettings.enabled && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch pt-1">
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="pdf-signature-name-input"
                    className="block text-xs font-semibold text-[#57534E] mb-1.5"
                  >
                    সিগনেচারের নাম (ইংরেজি বা বাংলায় টাইপ করুন)
                  </label>
                  <input
                    id="pdf-signature-name-input"
                    type="text"
                    value={signatureSettings.nameText}
                    onChange={(e) =>
                      setSignatureSettings((prev) => ({
                        ...prev,
                        nameText: e.target.value,
                      }))
                    }
                    placeholder="যেমন: Mallika / Md. Srabon / মল্লিকা"
                    maxLength={45}
                    className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pdf-signature-designation-input"
                    className="block text-xs font-semibold text-[#57534E] mb-1.5"
                  >
                    নিচের পদবি / সিল লেখা
                  </label>
                  <input
                    id="pdf-signature-designation-input"
                    type="text"
                    value={signatureSettings.designation}
                    onChange={(e) =>
                      setSignatureSettings((prev) => ({
                        ...prev,
                        designation: e.target.value,
                      }))
                    }
                    placeholder="স্বত্বাধিকারী / অনুমোদিত স্বাক্ষরকারী"
                    maxLength={60}
                    className="w-full px-3.5 py-2.5 text-sm font-medium bg-[#FAF8F4] border border-[#DED6C8] rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A1C32]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-[#57534E] mr-1">সিগনেচার ফন্ট:</span>
                  {(
                    [
                      { key: 'classic', label: 'ক্লাসিক কার্সিভ' },
                      { key: 'brush', label: 'ব্রাশ সিগনেচার' },
                      { key: 'modern', label: 'মডার্ন স্ক্রিপ্ট' },
                    ] as const
                  ).map((opt) => {
                    const active = signatureSettings.fontStyle === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() =>
                          setSignatureSettings((prev) => ({
                            ...prev,
                            fontStyle: opt.key,
                          }))
                        }
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                            : 'bg-[#FAF8F4] text-[#1C1917] border-[#DED6C8] hover:border-[#B8A892]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#57534E]">কালি:</span>
                  {(
                    [
                      { key: 'navy', label: 'নীল', swatch: 'bg-[#1E3A8A]' },
                      { key: 'black', label: 'কালো', swatch: 'bg-[#1C1917]' },
                      { key: 'crimson', label: 'মেরুন', swatch: 'bg-[#7A1C32]' },
                    ] as const
                  ).map((ink) => {
                    const active = signatureSettings.inkColor === ink.key;
                    return (
                      <button
                        key={ink.key}
                        type="button"
                        onClick={() =>
                          setSignatureSettings((prev) => ({
                            ...prev,
                            inkColor: ink.key,
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EFE6D8] text-[#1C1917] border-[#7A1C32]'
                            : 'bg-[#FAF8F4] text-[#57534E] border-[#DED6C8]'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${ink.swatch}`} />
                        <span>{ink.label}</span>
                      </button>
                    );
                  })}

                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] ml-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={signatureSettings.showDate}
                      onChange={(e) =>
                        setSignatureSettings((prev) => ({
                          ...prev,
                          showDate: e.target.checked,
                        }))
                      }
                      className="w-3.5 h-3.5 accent-[#7A1C32] cursor-pointer"
                    />
                    <span>তারিখ</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Live Handwritten Signature Preview Card */}
            <div className="lg:col-span-5 rounded-xl bg-[#FAF8F4] border border-dashed border-[#CBBBA0] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#78716C]">
                <span>লাইভ সিগনেচার প্রিভিউ (PDF-এর নিচে থাকবে)</span>
                {signatureSettings.showDate && (
                  <span className="tabular-nums">{todayPrintDateBn}</span>
                )}
              </div>

              <div className="py-3 flex flex-col items-center justify-end min-h-[78px]">
                {trimmedSignatureName ? (
                  <p
                    className={`${signatureFontClass} ${signatureInkClass} text-3xl sm:text-4xl leading-tight text-center break-words max-w-full px-2`}
                  >
                    {trimmedSignatureName}
                  </p>
                ) : (
                  <p className="text-xs italic text-[#A8A29E] pb-2">
                    বাম পাশে নাম টাইপ করলে এখানে সিগনেচার ফন্টে দেখা যাবে...
                  </p>
                )}
                <div className="w-4/5 border-t border-[#57534E] mt-1.5 pt-1 text-center">
                  <p className="text-xs font-bold text-[#1C1917]">{trimmedDesignation}</p>
                  <p className="text-[11px] text-[#78716C]">{storeName}</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SHEET 1: COMBINED (PRESERVES EVERYTHING PREVIOUSLY BUILT + 3-WAY FORMULA) */}
      {sheetMode === 'combined' && (
        <div className="space-y-6">
          {/* 4 Primary Monthly KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#78716C]">
                <Package className="w-4 h-4 text-[#7A1C32]" />
                <span>মোট অর্ডার ও পিস</span>
              </div>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
                {summary.totalOrdersCount.toLocaleString('bn-BD')}টি অর্ডার
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                মোট বিক্রি হয়েছে {summary.totalPiecesSold.toLocaleString('bn-BD')} পিস · ভিজিটর{' '}
                {visitorCount.toLocaleString('bn-BD')} জন
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#78716C]">
                <TrendingUp className="w-4 h-4 text-[#166534]" />
                <span>মোট বিক্রয় মূল্য (Sales)</span>
              </div>
              <p className="text-2xl font-bold text-[#166534] tabular-nums">
                {formatBDT(summary.totalNetProductSales, 'bn')}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                ডেলিভারি সহ বিল: {formatBDT(summary.totalBilledRevenue, 'bn')}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#78716C]">
                <Wallet className="w-4 h-4 text-[#B45309]" />
                <span>মোট ক্রয় মূল্য (Cost)</span>
              </div>
              <p className="text-2xl font-bold text-[#B45309] tabular-nums">
                {formatBDT(summary.totalSoldCogs, 'bn')}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                বিক্রিত পণ্যের কেনা দাম · স্টক ক্রয় খাতা:{' '}
                {formatBDT(summary.ledgerTotalSpend, 'bn')}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#78716C]">
                <Receipt className="w-4 h-4 text-[#7A1C32]" />
                <span>লাভ (বিক্রয় − ক্রয়)</span>
              </div>
              <p
                className={`text-2xl font-bold tabular-nums ${
                  summary.grossSalesProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                }`}
              >
                {formatSignedBDT(summary.grossSalesProfit)}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                খরচ বাদে নিট লাভ: {formatSignedBDT(summary.netBusinessProfit)}
              </p>
            </div>
          </div>

          {renderThreeWayFormulaBox()}
          {renderPurchaseLedgerSection()}
          {renderProductBreakdownTable()}
          {renderOrderLedgerTable()}
        </div>
      )}

      {/* SHEET 2: DEDICATED STOCK & PURCHASE SHEET (স্টক ও ক্রয় সিট) */}
      {sheetMode === 'stock-purchase' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <p className="text-xs font-semibold text-[#78716C]">মোট ক্যাটালগ ও স্টক অবস্থা</p>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums">
                {stockStats.totalProducts.toLocaleString('bn-BD')}টি পণ্য
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                স্টকে: {stockStats.inStockCount.toLocaleString('bn-BD')} · সীমিত:{' '}
                {stockStats.limitedStockCount.toLocaleString('bn-BD')} · শেষ:{' '}
                {stockStats.outOfStockCount.toLocaleString('bn-BD')}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <p className="text-xs font-semibold text-[#78716C]">বিক্রিত পণ্যের ক্রয় মূল্য ({selectedPeriodLabel})</p>
              <p className="text-2xl font-bold text-[#B45309] tabular-nums">
                {formatBDT(summary.totalSoldCogs, 'bn')}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                মোট {summary.totalPiecesSold.toLocaleString('bn-BD')} পিসের প্রতি পিস কেনা দাম অনুযায়ী
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#E5DEC9] space-y-1.5">
              <p className="text-xs font-semibold text-[#78716C]">স্টক ক্রয় ও অন্যান্য খরচ খাতা</p>
              <p className="text-2xl font-bold text-[#7A1C32] tabular-nums">
                {formatBDT(summary.ledgerTotalSpend, 'bn')}
              </p>
              <p className="text-xs text-[#57534E] tabular-nums">
                নতুন স্টক: {formatBDT(summary.stockPurchasesTotal, 'bn')} · খরচ:{' '}
                {formatBDT(summary.otherExpensesTotal, 'bn')}
              </p>
            </div>
          </div>

          {stockStats.missingCostCount > 0 && (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs sm:text-sm text-[#92400E]">
              <strong>নোট:</strong> এখনো {stockStats.missingCostCount.toLocaleString('bn-BD')}টি পণ্যের প্রতি পিস কেনা দাম (ক্রয়মূল্য) বসানো হয়নি। নিচের স্টক টেবিল থেকে সরাসরি প্রতিটি পণ্যের কেনা দাম লিখে সেভ করুন।
            </div>
          )}

          {/* Table 1: Product Catalog Stock & Quick Unit Cost Editor */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <Boxes className="w-4 h-4 text-[#7A1C32]" />
                  <span>পণ্য স্টক ও প্রতি পিস ক্রয়মূল্য সিট</span>
                </h4>
                <p className="text-xs text-[#57534E] mt-0.5">
                  প্রতি পিস কেনা দাম সরাসরি এখান থেকেই সেট বা পরিবর্তন করলে লাভের হিসাব সাথে সাথে আপডেট হবে।
                </p>
              </div>
              <span className="text-xs font-semibold text-[#166534] bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-1 rounded-lg tabular-nums">
                কেনা দাম সেট করা আছে: {stockStats.costConfiguredCount.toLocaleString('bn-BD')} /{' '}
                {stockStats.totalProducts.toLocaleString('bn-BD')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EFE9DF] text-xs font-semibold text-[#78716C]">
                    <th className="py-2.5 pr-4">পণ্যের নাম</th>
                    <th className="py-2.5 pr-4">ক্যাটাগরি</th>
                    <th className="py-2.5 pr-4">স্টক অবস্থা</th>
                    <th className="py-2.5 pr-4 text-right">প্রতি পিস ক্রয় মূল্য (৳)</th>
                    <th className="py-2.5 pr-4 text-right">প্রতি পিস বিক্রয় মূল্য</th>
                    <th className="py-2.5 text-right">প্রতি পিস লাভ (বিক্রয় − ক্রয়)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF]">
                  {catalogStockRows.map((row) => {
                    const draft = catalogCostDrafts[row.product.id];
                    const hasDiff =
                      draft !== undefined &&
                      draft.trim() !== '' &&
                      Number(draft) !== (row.product.costPrice ?? -1);
                    const displayCost = draft !== undefined ? Number(draft) || 0 : row.unitCost;
                    const displayProfit = row.unitSellPrice - displayCost;

                    return (
                      <tr key={row.product.id}>
                        <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                          {row.product.name}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-[#57534E]">
                          {row.product.categoryLabel}
                        </td>
                        <td className="py-2.5 pr-4">
                          <select
                            value={row.product.stockStatus}
                            onChange={(e) =>
                              void handleStockStatusQuickChange(row.product, e.target.value)
                            }
                            aria-label={`${row.product.name} স্টক অবস্থা`}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-[#DED6C8] bg-[#FAF8F4] text-[#1C1917] cursor-pointer"
                          >
                            <option value="In Stock">In Stock</option>
                            <option value="Limited Stock">Limited Stock</option>
                            <option value="Out of Stock">Out of Stock</option>
                          </select>
                        </td>
                        <td className="py-2.5 pr-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={1000000}
                              placeholder="০"
                              value={
                                draft !== undefined
                                  ? draft
                                  : row.hasCostSet
                                    ? String(row.unitCost)
                                    : ''
                              }
                              onChange={(e) =>
                                setCatalogCostDrafts((prev) => ({
                                  ...prev,
                                  [row.product.id]: e.target.value,
                                }))
                              }
                              aria-label={`${row.product.name} প্রতি পিস ক্রয়মূল্য`}
                              className="w-24 px-2.5 py-1 text-right text-sm font-bold tabular-nums bg-[#FFFBEB] border border-[#FDE68A] rounded-lg"
                            />
                            {hasDiff && (
                              <button
                                type="button"
                                disabled={savingCatalogId === row.product.id}
                                onClick={() => void handleSaveCatalogCost(row.product)}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-bold bg-[#92400E] hover:bg-[#78350F] text-white rounded-lg cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>সেভ</span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-[#1C1917]">
                          {formatBDT(row.unitSellPrice, 'bn')}
                        </td>
                        <td
                          className={`py-2.5 text-right font-bold tabular-nums ${
                            displayProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatSignedBDT(displayProfit)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {renderPurchaseLedgerSection()}

          {/* Table 3: Monthly Sold Goods Purchase Cost (COGS) */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
            <h4 className="text-base font-bold text-[#1C1917]">
              বিক্রিত পণ্যের মাসিক ক্রয় খরচ ({selectedPeriodLabel})
            </h4>
            {productBreakdown.length === 0 ? (
              <p className="text-sm text-[#78716C] py-4 text-center">
                নির্বাচিত সময়ে কোনো পণ্য বিক্রয়ের তথ্য নেই।
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EFE9DF] text-xs font-semibold text-[#78716C]">
                      <th className="py-2.5 pr-4">পণ্যের নাম</th>
                      <th className="py-2.5 pr-4 text-center">বিক্রিত পিস</th>
                      <th className="py-2.5 pr-4 text-right">প্রতি পিস ক্রয় মূল্য</th>
                      <th className="py-2.5 text-right">মোট ক্রয় মূল্য</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE9DF]">
                    {productBreakdown.map((item) => (
                      <tr key={item.productId}>
                        <td className="py-2.5 pr-4 font-semibold text-[#1C1917]">
                          {item.name}
                        </td>
                        <td className="py-2.5 pr-4 text-center tabular-nums">
                          {item.qtySold.toLocaleString('bn-BD')}
                        </td>
                        <td className="py-2.5 pr-4 text-right font-semibold tabular-nums text-[#92400E]">
                          {formatBDT(item.unitCost, 'bn')}
                        </td>
                        <td className="py-2.5 text-right font-bold tabular-nums text-[#B45309]">
                          {formatBDT(item.totalCost, 'bn')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SHEET 3: DEDICATED SALES & PROFIT SHEET (বিক্রয় ও লাভ সিট) */}
      {sheetMode === 'sales-profit' && (
        <div className="space-y-6">
          {renderThreeWayFormulaBox()}
          {renderProductBreakdownTable()}
          {renderOrderLedgerTable()}
        </div>
      )}

      {/* Off-Screen Clean A4 Paginated Print Sheets for html2canvas-pro + jsPDF */}
      <div
        ref={printPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[794px] pointer-events-none select-none font-sans"
      >
        {/* PDF MODE 1: STOCK & PURCHASE SHEET */}
        {sheetMode === 'stock-purchase' && (
          <>
            <div
              data-pdf-page="1"
              className="w-[794px] min-h-[1122px] bg-[#FFFFFF] text-[#1C1917] p-8 flex flex-col justify-between"
            >
              <div className="space-y-5">
                <div className="border-b-2 border-[#7A1C32] pb-4 flex items-start justify-between gap-6">
                  <div>
                    <p className="text-xs font-bold uppercase text-[#9A6E1C]">
                      স্টক ও ক্রয় সিট · Stock & Purchase Sheet
                    </p>
                    <h1 className="text-2xl font-bold text-[#1C1917] mt-1">{storeName}</h1>
                    <p className="text-xs text-[#57534E] mt-1">
                      {storeAddress} · {storePhone}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-sm text-[#7A1C32]">{selectedPeriodLabel}</p>
                    <p className="text-[#57534E] mt-1">
                      প্রিন্ট: {new Date().toLocaleDateString('bn-BD', { dateStyle: 'medium' })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#FAF8F4] border border-[#D9CDB8]">
                    <p className="text-[11px] font-semibold text-[#57534E]">মোট ক্যাটালগ পণ্য</p>
                    <p className="text-lg font-bold text-[#1C1917] mt-1 tabular-nums">
                      {stockStats.totalProducts.toLocaleString('bn-BD')}টি (স্টকে{' '}
                      {stockStats.inStockCount.toLocaleString('bn-BD')})
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                    <p className="text-[11px] font-semibold text-[#92400E]">বিক্রিত পণ্যের ক্রয় মূল্য</p>
                    <p className="text-lg font-bold text-[#92400E] mt-1 tabular-nums">
                      {formatBDT(summary.totalSoldCogs, 'bn')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FDF2F4] border border-[#FBCFE8]">
                    <p className="text-[11px] font-semibold text-[#7A1C32]">নতুন স্টক ও খরচ খাতা</p>
                    <p className="text-lg font-bold text-[#7A1C32] mt-1 tabular-nums">
                      {formatBDT(summary.ledgerTotalSpend, 'bn')}
                    </p>
                  </div>
                </div>

                {/* Sold COGS Summary */}
                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-[#1C1917] border-b border-[#D9CDB8] pb-1.5">
                    বিক্রিত পণ্যের মাসিক ক্রয় খরচ ({selectedPeriodLabel})
                  </h2>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                        <th className="p-2 text-left border border-[#D9CDB8]">পণ্যের নাম</th>
                        <th className="p-2 text-center border border-[#D9CDB8]">বিক্রি (পিস)</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">প্রতি পিস ক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">মোট ক্রয় মূল্য</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productBreakdown.slice(0, 10).map((p) => (
                        <tr key={p.productId}>
                          <td className="p-2 border border-[#E5DEC9] font-medium">{p.name}</td>
                          <td className="p-2 border border-[#E5DEC9] text-center tabular-nums">
                            {p.qtySold.toLocaleString('bn-BD')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-semibold tabular-nums text-[#92400E]">
                            {formatBDT(p.unitCost, 'bn')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-bold tabular-nums text-[#B45309]">
                            {formatBDT(p.totalCost, 'bn')}
                          </td>
                        </tr>
                      ))}
                      {productBreakdown.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-4 text-center border border-[#E5DEC9] text-[#78716C]">
                            নির্বাচিত সময়ে কোনো পণ্য বিক্রয়ের তথ্য নেই।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Purchase & Expense Ledger */}
                {filteredPurchases.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-bold text-[#1C1917] border-b border-[#D9CDB8] pb-1.5">
                      মাসিক নতুন স্টক ক্রয় ও খরচের খাতা
                    </h2>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                          <th className="p-2 text-left border border-[#D9CDB8]">তারিখ</th>
                          <th className="p-2 text-left border border-[#D9CDB8]">বিবরণ</th>
                          <th className="p-2 text-left border border-[#D9CDB8]">ধরন</th>
                          <th className="p-2 text-center border border-[#D9CDB8]">পরিমাণ</th>
                          <th className="p-2 text-right border border-[#D9CDB8]">টাকা</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPurchases.slice(0, 8).map((entry) => (
                          <tr key={entry.id}>
                            <td className="p-2 border border-[#E5DEC9] tabular-nums">{entry.date}</td>
                            <td className="p-2 border border-[#E5DEC9] font-medium">{entry.title}</td>
                            <td className="p-2 border border-[#E5DEC9]">
                              {entry.category === 'stock-purchase' ? 'স্টক ক্রয়' : 'অন্যান্য খরচ'}
                            </td>
                            <td className="p-2 border border-[#E5DEC9] text-center tabular-nums">
                              {entry.quantity.toLocaleString('bn-BD')}
                            </td>
                            <td className="p-2 border border-[#E5DEC9] text-right font-bold tabular-nums">
                              {formatBDT(entry.amount, 'bn')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                {renderPdfSignatureBlock()}
                <div className="pt-3 mt-3 border-t border-[#D9CDB8] flex justify-between text-[10px] text-[#78716C]">
                  <span>{storeName} — স্টক ও ক্রয় সিট</span>
                  <span>পৃষ্ঠা ১</span>
                </div>
              </div>
            </div>

            {stockCatalogChunks.map((chunk, chunkIdx) => (
              <div
                key={chunkIdx}
                data-pdf-page={String(chunkIdx + 2)}
                className="w-[794px] min-h-[1122px] bg-[#FFFFFF] text-[#1C1917] p-8 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="border-b border-[#7A1C32] pb-2.5 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-[#1C1917]">
                        ক্যাটালগ স্টক ও প্রতি পিস ক্রয়মূল্য তালিকা
                      </h2>
                      <p className="text-xs text-[#57534E]">
                        {storeName} · মোট {catalogStockRows.length.toLocaleString('bn-BD')}টি পণ্য
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#7A1C32]">
                      অংশ {(chunkIdx + 1).toLocaleString('bn-BD')}
                    </span>
                  </div>

                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                        <th className="p-2 text-left border border-[#D9CDB8]">পণ্যের নাম</th>
                        <th className="p-2 text-left border border-[#D9CDB8]">স্টক অবস্থা</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">প্রতি পিস ক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">বিক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">প্রতি পিস লাভ (বিক্রয় − ক্রয়)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chunk.map((row) => (
                        <tr key={row.product.id}>
                          <td className="p-2 border border-[#E5DEC9] font-medium">
                            {row.product.name}
                          </td>
                          <td className="p-2 border border-[#E5DEC9]">{row.product.stockStatus}</td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-semibold tabular-nums text-[#92400E]">
                            {formatBDT(row.unitCost, 'bn')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right tabular-nums">
                            {formatBDT(row.unitSellPrice, 'bn')}
                          </td>
                          <td
                            className={`p-2 border border-[#E5DEC9] text-right font-bold tabular-nums ${
                              row.unitProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {formatSignedBDT(row.unitProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  {renderPdfSignatureBlock()}
                  <div className="pt-3 mt-3 border-t border-[#D9CDB8] flex justify-between text-[10px] text-[#78716C]">
                    <span>{storeName} — স্টক ও ক্রয়মূল্য তালিকা</span>
                    <span>পৃষ্ঠা {(chunkIdx + 2).toLocaleString('bn-BD')}</span>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {/* PDF MODE 2 & 3: COMBINED SHEET OR SALES & PROFIT SHEET */}
        {sheetMode !== 'stock-purchase' && (
          <>
            <div
              data-pdf-page="1"
              className="w-[794px] min-h-[1122px] bg-[#FFFFFF] text-[#1C1917] p-8 flex flex-col justify-between"
            >
              <div className="space-y-5">
                {/* Sheet Letterhead */}
                <div className="border-b-2 border-[#7A1C32] pb-4 flex items-start justify-between gap-6">
                  <div>
                    <p className="text-xs font-bold uppercase text-[#9A6E1C]">
                      {sheetMode === 'sales-profit'
                        ? 'বিক্রয় ও লাভ সিট · Sales & Profit Sheet'
                        : 'সম্পূর্ণ মাসিক হিসাব বিবরণী · Monthly Accounting Sheet'}
                    </p>
                    <h1 className="text-2xl font-bold text-[#1C1917] mt-1">
                      {storeName}
                    </h1>
                    <p className="text-xs text-[#57534E] mt-1">
                      {storeAddress} · {storePhone}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold text-sm text-[#7A1C32]">
                      {selectedPeriodLabel}
                    </p>
                    <p className="text-[#57534E] mt-1">
                      প্রিন্ট/তৈরি: {new Date().toLocaleDateString('bn-BD', { dateStyle: 'medium' })}
                    </p>
                    <p className="text-[#57534E] mt-0.5">
                      মোট ভিজিটর: {visitorCount.toLocaleString('bn-BD')} জন
                    </p>
                  </div>
                </div>

                {/* 3-Way Accounting Equation Strip */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
                    <p className="text-[11px] font-semibold text-[#92400E]">১. মোট ক্রয় মূল্য (COGS)</p>
                    <p className="text-lg font-bold text-[#B45309] mt-1 tabular-nums">
                      {formatBDT(summary.totalSoldCogs, 'bn')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
                    <p className="text-[11px] font-semibold text-[#166534]">২. নিট বিক্রয় মূল্য</p>
                    <p className="text-lg font-bold text-[#166534] mt-1 tabular-nums">
                      {formatBDT(summary.totalNetProductSales, 'bn')}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FDF2F4] border border-[#FBCFE8]">
                    <p className="text-[11px] font-semibold text-[#7A1C32]">
                      ৩. লাভের লাইন (বিক্রয় − ক্রয়)
                    </p>
                    <p
                      className={`text-lg font-bold mt-1 tabular-nums ${
                        summary.grossSalesProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {formatSignedBDT(summary.grossSalesProfit)}
                    </p>
                  </div>
                </div>

                {/* Detailed Financial Statement Summary */}
                <div className="rounded-xl border border-[#D9CDB8] p-4 bg-[#FAF8F4] text-xs space-y-2">
                  <div className="grid grid-cols-2 gap-x-8 gap-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">মোট অর্ডার ও পিস:</span>
                      <span className="font-semibold tabular-nums">
                        {summary.totalOrdersCount.toLocaleString('bn-BD')}টি (
                        {summary.totalPiecesSold.toLocaleString('bn-BD')} পিস)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">বিক্রিত পণ্যের ক্রয় মূল্য:</span>
                      <span className="font-semibold tabular-nums text-[#B45309]">
                        {formatBDT(summary.totalSoldCogs, 'bn')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">মোট পণ্যের মূল্য − ছাড়:</span>
                      <span className="font-semibold tabular-nums">
                        {formatBDT(summary.totalGrossSubtotal, 'bn')} −{' '}
                        {formatBDT(summary.totalDiscount, 'bn')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">ডেলিভারি সহ মোট বিল:</span>
                      <span className="font-semibold tabular-nums">
                        {formatBDT(summary.totalBilledRevenue, 'bn')} (ডেলিভারি{' '}
                        {formatBDT(summary.totalDeliveryFee, 'bn')})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">স্টক ক্রয় ও অন্যান্য খরচ:</span>
                      <span className="font-semibold tabular-nums">
                        {formatBDT(summary.stockPurchasesTotal, 'bn')} /{' '}
                        {formatBDT(summary.otherExpensesTotal, 'bn')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#57534E]">অন্যান্য খরচ বাদে নিট লাভ:</span>
                      <span
                        className={`font-bold tabular-nums ${
                          summary.netBusinessProfit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {formatSignedBDT(summary.netBusinessProfit)}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#D9CDB8] font-semibold tabular-nums text-[#1C1917]">
                    লাভের হিসাব সূত্র: বিক্রয় মূল্য ({formatBDT(summary.totalNetProductSales, 'bn')}) − ক্রয় মূল্য (
                    {formatBDT(summary.totalSoldCogs, 'bn')}) = লাভ{' '}
                    {formatSignedBDT(summary.grossSalesProfit)}
                  </div>
                </div>

                {/* Product-wise Summary Table */}
                <div className="space-y-2">
                  <h2 className="text-sm font-bold text-[#1C1917] border-b border-[#D9CDB8] pb-1.5">
                    পণ্যভিত্তিক বিক্রয়, ক্রয় মূল্য ও লাভের সারসংক্ষেপ
                  </h2>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                        <th className="p-2 text-left border border-[#D9CDB8]">পণ্যের নাম</th>
                        <th className="p-2 text-center border border-[#D9CDB8]">পিস</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">প্রতি পিস কেনা দাম</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">মোট ক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">মোট বিক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">লাভ (বিক্রয় − ক্রয়)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {productBreakdown.slice(0, 12).map((p) => (
                        <tr key={p.productId}>
                          <td className="p-2 border border-[#E5DEC9] font-medium">
                            {p.name}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-center tabular-nums">
                            {p.qtySold.toLocaleString('bn-BD')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-semibold tabular-nums text-[#92400E]">
                            {formatBDT(p.unitCost, 'bn')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right tabular-nums">
                            {formatBDT(p.totalCost, 'bn')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right tabular-nums">
                            {formatBDT(p.totalSales, 'bn')}
                          </td>
                          <td
                            className={`p-2 border border-[#E5DEC9] text-right font-bold tabular-nums ${
                              p.grossMargin >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {formatSignedBDT(p.grossMargin)}
                          </td>
                        </tr>
                      ))}
                      {productBreakdown.length === 0 && (
                        <tr>
                          <td colSpan={6} className="p-4 text-center border border-[#E5DEC9] text-[#78716C]">
                            নির্বাচিত মাসে কোনো পণ্য বিক্রয় হয়নি।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Purchase & Expense Ledger Table on Page 1 only for Combined Mode */}
                {sheetMode === 'combined' && filteredPurchases.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-sm font-bold text-[#1C1917] border-b border-[#D9CDB8] pb-1.5">
                      মাসিক পণ্য ক্রয় ও খরচের বিবরণ
                    </h2>
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                          <th className="p-2 text-left border border-[#D9CDB8]">তারিখ</th>
                          <th className="p-2 text-left border border-[#D9CDB8]">বিবরণ</th>
                          <th className="p-2 text-left border border-[#D9CDB8]">ধরন</th>
                          <th className="p-2 text-center border border-[#D9CDB8]">পরিমাণ</th>
                          <th className="p-2 text-right border border-[#D9CDB8]">টাকা</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPurchases.slice(0, 6).map((entry) => (
                          <tr key={entry.id}>
                            <td className="p-2 border border-[#E5DEC9] tabular-nums">
                              {entry.date}
                            </td>
                            <td className="p-2 border border-[#E5DEC9] font-medium">
                              {entry.title}
                            </td>
                            <td className="p-2 border border-[#E5DEC9]">
                              {entry.category === 'stock-purchase' ? 'স্টক ক্রয়' : 'অন্যান্য খরচ'}
                            </td>
                            <td className="p-2 border border-[#E5DEC9] text-center tabular-nums">
                              {entry.quantity.toLocaleString('bn-BD')}
                            </td>
                            <td className="p-2 border border-[#E5DEC9] text-right font-bold tabular-nums">
                              {formatBDT(entry.amount, 'bn')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                {renderPdfSignatureBlock()}
                <div className="pt-3 mt-3 border-t border-[#D9CDB8] flex justify-between text-[10px] text-[#78716C]">
                  <span>
                    {storeName} —{' '}
                    {sheetMode === 'sales-profit' ? 'বিক্রয় ও লাভ সিট' : 'মাসিক হিসাব সিট'}
                  </span>
                  <span>পৃষ্ঠা ১</span>
                </div>
              </div>
            </div>

            {/* Pages 2+: Paginated Order-by-Order Sheet (10 rows per A4 page to avoid slicing) */}
            {orderPageChunks.map((chunk, chunkIdx) => (
              <div
                key={chunkIdx}
                data-pdf-page={String(chunkIdx + 2)}
                className="w-[794px] min-h-[1122px] bg-[#FFFFFF] text-[#1C1917] p-8 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="border-b border-[#7A1C32] pb-2.5 flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-[#1C1917]">
                        অর্ডারভিত্তিক বিক্রয়, ক্রয় ও লাভের বিবরণ — {selectedPeriodLabel}
                      </h2>
                      <p className="text-xs text-[#57534E]">
                        {storeName} · মোট {orderRows.length.toLocaleString('bn-BD')}টি অর্ডার
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#7A1C32]">
                      তালিকা অংশ {(chunkIdx + 1).toLocaleString('bn-BD')}
                    </span>
                  </div>

                  <table className="w-full text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-[#EFE6D8] text-[#1C1917] font-bold">
                        <th className="p-2 text-left border border-[#D9CDB8]">অর্ডার আইডি</th>
                        <th className="p-2 text-left border border-[#D9CDB8]">তারিখ ও ক্রেতা</th>
                        <th className="p-2 text-left border border-[#D9CDB8]">পণ্যসমূহ</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">বিক্রয় মূল্য (নিট)</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">প্রতি পিস কেনা দাম</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">মোট ক্রয় মূল্য</th>
                        <th className="p-2 text-right border border-[#D9CDB8]">লাভ (বিক্রয় − ক্রয়)</th>
                        <th className="p-2 text-center border border-[#D9CDB8]">স্ট্যাটাস</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chunk.map((row) => (
                        <tr key={row.order.docId}>
                          <td className="p-2 border border-[#E5DEC9] font-bold tabular-nums whitespace-nowrap align-top">
                            #{row.order.orderId}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] align-top">
                            <p className="font-semibold">{row.order.customerName}</p>
                            <p className="text-[9px] text-[#57534E]">
                              {row.order.phone} · {row.order.createdAt}
                            </p>
                          </td>
                          <td className="p-2 border border-[#E5DEC9] max-w-[175px] align-top space-y-0.5">
                            {row.order.items.map((i, idx) => (
                              <div key={`${i.productId}-${idx}`}>
                                {i.name} × {i.quantity.toLocaleString('bn-BD')}
                              </div>
                            ))}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-bold tabular-nums align-top">
                            {formatBDT(row.netProductSales, 'bn')}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right font-semibold tabular-nums text-[#92400E] align-top space-y-0.5">
                            {row.itemUnitCosts.map((unitCost, idx) => (
                              <div key={idx}>{formatBDT(unitCost, 'bn')}</div>
                            ))}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-right tabular-nums text-[#B45309] align-top">
                            {formatBDT(row.purchaseCost, 'bn')}
                          </td>
                          <td
                            className={`p-2 border border-[#E5DEC9] text-right font-bold tabular-nums align-top ${
                              row.profit >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {formatSignedBDT(row.profit)}
                          </td>
                          <td className="p-2 border border-[#E5DEC9] text-center align-top">
                            {row.order.status}
                          </td>
                        </tr>
                      ))}
                      {chunk.length === 0 && (
                        <tr>
                          <td colSpan={8} className="p-6 text-center border border-[#E5DEC9] text-[#78716C]">
                            নির্বাচিত মাসে কোনো অর্ডার পাওয়া যায়নি।
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div>
                  {renderPdfSignatureBlock()}
                  <div className="pt-3 mt-3 border-t border-[#D9CDB8] flex justify-between text-[10px] text-[#78716C]">
                    <span>{storeName} — অর্ডার বিবরণী</span>
                    <span>পৃষ্ঠা {(chunkIdx + 2).toLocaleString('bn-BD')}</span>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
