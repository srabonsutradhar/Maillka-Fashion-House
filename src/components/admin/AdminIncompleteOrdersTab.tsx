import { useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Phone,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { formatBDT } from '../../data/products';
import {
  createManualOrderAdmin,
  deleteIncompleteOrder,
  updateIncompleteOrderStatus,
} from '../../lib/storeSync';
import type { IncompleteOrder, OpsPublicConfig } from '../../types/store';

interface AdminIncompleteOrdersTabProps {
  incompleteOrders: IncompleteOrder[];
  opsPublic: OpsPublicConfig;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

function buildWhatsappLink(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('880')
    ? digits
    : digits.startsWith('0')
      ? `88${digits}`
      : `880${digits}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function AdminIncompleteOrdersTab({
  incompleteOrders,
  opsPublic,
  onSuccess,
  onError,
}: AdminIncompleteOrdersTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'open' | 'contacted' | 'converted'>('all');

  const filtered = incompleteOrders.filter((i) => filter === 'all' || i.status === filter);

  const handleMarkContacted = async (item: IncompleteOrder) => {
    setBusyId(item.id);
    try {
      await updateIncompleteOrderStatus(item.id, 'contacted');
      onSuccess('Marked as contact completed.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not be updated.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConvertToOrder = async (item: IncompleteOrder) => {
    setBusyId(item.id);
    try {
      const items =
        item.items && item.items.length > 0
          ? item.items
          : [
              {
                productId: 'recovered-item',
                name: item.itemsSummary.slice(0, 100) || 'Cart Items',
                size: 'Standard',
                colorName: 'Default',
                quantity: 1,
                unitPrice: Math.max(1, item.cartTotal),
                lineTotal: Math.max(1, item.cartTotal),
              },
            ];
      const baseFee =
        item.area === 'outside' ? opsPublic.outsideDhakaDelivery : opsPublic.insideDhakaDelivery;
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
      const deliveryFee =
        opsPublic.freeDeliveryThreshold > 0 && subtotal >= opsPublic.freeDeliveryThreshold
          ? 0
          : baseFee;

      const created = await createManualOrderAdmin({
        customerName: item.customerName || 'Customer',
        phone: item.phone,
        area: item.area,
        address: item.address || 'Address confirmed via phone',
        deliveryFee,
        source: 'incomplete-recovery',
        status: 'নতুন অর্ডার',
        items,
      });
      await updateIncompleteOrderStatus(item.id, 'converted');
      onSuccess(`Order #${created.orderId} Successfully created!`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not convert to order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteIncompleteOrder(id);
      onSuccess('Incomplete draft deleted.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-[#1C1917]">
          Incomplete Orders (Incomplete Checkout))
        </h3>
        <p className="text-sm text-[#57534E] mt-1">
          Follow up with customers who entered their mobile number but did not complete the order via call or WhatsApp-to convert them into orders.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'open', 'contacted', 'converted'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
              filter === st
                ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                : 'bg-white text-[#57534E] border-[#DED6C8]'
            }`}
          >
            {st === 'all'
              ? `All (${incompleteOrders.length})`
              : st === 'open'
                ? `New (${incompleteOrders.filter((i) => i.status === 'open').length})`
                : st === 'contacted'
                  ? `Contacted (${incompleteOrders.filter((i) => i.status === 'contacted').length})`
                  : `Converted (${incompleteOrders.filter((i) => i.status === 'converted').length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-12 text-center space-y-2">
          <ShoppingCart className="w-8 h-8 mx-auto text-[#A89E91]" />
          <p className="text-base font-bold text-[#1C1917]">
            No incomplete orders
          </p>
          <p className="text-sm text-[#57534E]">
            If a customer enters their number at checkout but does not finish the order, the list will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#1C1917]">
                    {item.customerName || 'Unnamed Customer'}
                  </span>
                  <span className="font-mono text-sm font-semibold text-[#7A1C32] tabular-nums">
                    {item.phone}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-md ${
                      item.status === 'converted'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : item.status === 'contacted'
                          ? 'bg-[#DBEAFE] text-[#1E40AF]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                    }`}
                  >
                    {item.status === 'converted'
                      ? 'Converted'
                      : item.status === 'contacted'
                        ? 'Contacted'
                        : 'Pending'}
                  </span>
                  {item.createdAtText && (
                    <span className="text-xs text-[#78716C]">{item.createdAtText}</span>
                  )}
                </div>
                <p className="text-sm text-[#57534E] truncate">{item.itemsSummary}</p>
                <p className="text-xs text-[#78716C]">
                                        {item.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka'}
                  {item.address ? ` • ${item.address}` : ''}
                  {' • '}
                  <strong className="text-[#1C1917] tabular-nums">
                    {formatBDT(item.cartTotal, 'bn')}
                  </strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`tel:${item.phone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#FAF8F4] border border-[#DED6C8] text-[#1C1917] hover:bg-[#EFE9DF]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
                <a
                  href={buildWhatsappLink(
                    item.phone,
                    `Assalamu Alaikum! Mallika Fashion House Calling from. You "${item.itemsSummary}" You left this item in your cart. Would you like to confirm this order??`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
                {item.status === 'open' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleMarkContacted(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-[#EFF6FF] text-[#1E40AF] border border-[#BFDBFE] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Contact Ended
                  </button>
                )}
                {item.status !== 'converted' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleConvertToOrder(item)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#7A1C32] text-white hover:bg-[#5E1425] disabled:opacity-50 cursor-pointer"
                  >
                    Convert to Order
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDelete(item.id)}
                  aria-label="Delete"
                  className="p-2 text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-xl cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
