import type { OrderStatus } from '../types/store';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  'নতুন অর্ডার': 'New Order',
  'প্রসেসিং': 'Processing',
  'রেডি টু শিপ': 'Ready to Ship',
  'হোল্ড': 'On Hold',
  'ডেলিভারির পথে': 'In Transit',
  'সম্পন্ন': 'Completed',
  'বাতিল': 'Cancelled',
  'রিটার্ন': 'Returned',
};

export const ORDER_STATUS_LABELS_BN: Record<OrderStatus, string> = {
  'নতুন অর্ডার': 'নতুন অর্ডার',
  'প্রসেসিং': 'প্রসেসিং',
  'রেডি টু শিপ': 'রেডি টু শিপ',
  'হোল্ড': 'হোল্ড',
  'ডেলিভারির পথে': 'ডেলিভারির পথে',
  'সম্পন্ন': 'সম্পন্ন',
  'বাতিল': 'বাতিল',
  'রিটার্ন': 'রিটার্ন',
};

export function getOrderStatusLabel(
  status: OrderStatus | string,
  lang: 'en' | 'bn' = 'en',
): string {
  if (lang === 'bn') {
    return ORDER_STATUS_LABELS_BN[status as OrderStatus] || status;
  }
  return ORDER_STATUS_LABELS[status as OrderStatus] || status;
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  'ক্যাশ অন ডেলিভারি': 'Cash on Delivery',
  'বিকাশ': 'bKash',
  'নগদ': 'Nagad',
  'রকেট': 'Rocket',
  'ব্যাংক': 'Bank Transfer',
  'ব্যাংক ট্রান্সফার': 'Bank Transfer',
  COD: 'Cash on Delivery',
  cod: 'Cash on Delivery',
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  bank: 'Bank Transfer',
};

export function getPaymentMethodLabel(method?: string): string {
  if (!method) return 'Cash on Delivery';
  return PAYMENT_METHOD_LABELS[method] || method;
}

export const STOCK_STATUS_LABELS: Record<string, string> = {
  'স্টকে আছে': 'In Stock',
  'সীমিত স্টক': 'Low Stock',
  'অল্প স্টক': 'Low Stock',
  'স্টক শেষ': 'Out of Stock',
  in_stock: 'In Stock',
  low_stock: 'Low Stock',
  out_of_stock: 'Out of Stock',
};

export function getStockStatusLabel(status?: string): string {
  if (!status) return 'In Stock';
  return STOCK_STATUS_LABELS[status] || status;
}

export const DELIVERY_ZONE_LABELS: Record<string, string> = {
  'ঢাকার ভেতরে': 'Inside Dhaka',
  'ঢাকার বাইরে': 'Outside Dhaka',
};

export function getDeliveryZoneLabel(zone?: string): string {
  if (!zone) return '';
  return DELIVERY_ZONE_LABELS[zone] || zone;
}
