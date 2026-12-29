import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  Wallet,
} from 'lucide-react';
import { OFFICIAL_SELLER_ID, OFFICIAL_SELLER_NAME } from '../../data/products';
import {
  computeEffectiveLedgerStatus,
  createLedgerFromOrderAdmin,
  exportSellerLedgersCsv,
  makeSellerLedgerId,
  markSellerLedgerPaid,
  recordLedgerDeliveryAndStartHold,
  saveOpsAdminConfig,
  toggleLedgerDisputeLock,
} from '../../lib/storeSync';
import { fmtAdminBDT, fmtAdminNum, type AdminLang } from '../../lib/adminI18n';
import type {
  OpsAdminConfig,
  PayoutMethod,
  SellerLedgerEntry,
  SellerLedgerPayoutStatus,
  SellerProfile,
  StoredOrder,
} from '../../types/store';

interface AdminSellerLedgerTabProps {
  user: User;
  adminLang: AdminLang;
  ledgers: SellerLedgerEntry[];
  orders: StoredOrder[];
  sellers: SellerProfile[];
  opsAdmin: OpsAdminConfig;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

// Formats remaining time inside the 7-day post-delivery return hold window
function formatCountdown(holdUntilMs: number | undefined, nowMs: number): string {
  if (!holdUntilMs) return '—';
  const diff = holdUntilMs - nowMs;
  if (diff <= 0) return '7 days completed';
  const days = Math.floor(diff / (24 * 60 * 60 * 1000));
  const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  return `${days}d ${hours}h left`;
}

export function AdminSellerLedgerTab({
  user,
  adminLang,
  ledgers,
  orders,
  sellers,
  opsAdmin,
  onSuccess,
  onError,
}: AdminSellerLedgerTabProps) {
  const [filterStatus, setFilterStatus] = useState<'all' | SellerLedgerPayoutStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [commissionDraft, setCommissionDraft] = useState(
    String(opsAdmin.defaultCommissionRate ?? 10),
  );
  const [savingCommission, setSavingCommission] = useState(false);
  const [syncingWebhooks, setSyncingWebhooks] = useState(false);
  const [importingOrders, setImportingOrders] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Refresh countdown timers every minute
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setCommissionDraft(String(opsAdmin.defaultCommissionRate ?? 10));
  }, [opsAdmin.defaultCommissionRate]);

  // Inline Dispute Lock and Payout TxnID form state
  const [disputeTargetId, setDisputeTargetId] = useState<string | null>(null);
  const [disputeReasonInput, setDisputeReasonInput] = useState('');
  const [payTargetId, setPayTargetId] = useState<string | null>(null);
  const [payTxnInput, setPayTxnInput] = useState('');
  const [payMethod, setPayMethod] = useState<PayoutMethod>('bKash');
  const [payNote, setPayNote] = useState('');

  // Aggregate KPI summary metrics
  const summary = useMemo(() => {
    let gross = 0;
    let commission = 0;
    let holding = 0;
    let disputed = 0;
    let ready = 0;
    let paid = 0;

    for (const item of ledgers) {
      gross += item.grossAmount;
      commission += item.commissionAmount;
      const eff = computeEffectiveLedgerStatus(item, nowMs);
      if (eff === 'holding') holding += item.sellerNetAmount;
      else if (eff === 'disputed') disputed += item.sellerNetAmount;
      else if (eff === 'ready-for-payout') ready += item.sellerNetAmount;
      else if (eff === 'paid') paid += item.sellerNetAmount;
    }
    return { gross, commission, holding, disputed, ready, paid };
  }, [ledgers, nowMs]);

  // Detect legacy and official store orders not yet linked to a ledger entry
  const unlinkedOrderSellerCount = useMemo(() => {
    const existingIds = new Set(ledgers.map((l) => l.id));
    let count = 0;
    for (const order of orders) {
      if (order.deletedAtMs) continue;
      const sellerSet = new Set<string>();
      if (order.items.length > 0) {
        for (const item of order.items) {
          sellerSet.add(item.sellerId ? item.sellerId.trim() : OFFICIAL_SELLER_ID);
        }
      } else if (Array.isArray(order.sellerIds) && order.sellerIds.length > 0) {
        for (const sid of order.sellerIds) {
          if (sid) sellerSet.add(sid);
        }
      } else {
        sellerSet.add(OFFICIAL_SELLER_ID);
      }
      for (const sid of sellerSet) {
        if (!existingIds.has(makeSellerLedgerId(order.docId, sid))) count += 1;
      }
    }
    return count;
  }, [orders, ledgers]);

  const filteredLedgers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledgers.filter((item) => {
      const eff = computeEffectiveLedgerStatus(item, nowMs);
      if (filterStatus !== 'all' && eff !== filterStatus) return false;
      if (!q) return true;
      return (
        item.orderId.toLowerCase().includes(q) ||
        item.sellerName.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerPhone.toLowerCase().includes(q) ||
        item.trackingCode.toLowerCase().includes(q) ||
        (item.payoutTxnId || '').toLowerCase().includes(q)
      );
    });
  }, [ledgers, filterStatus, searchQuery, nowMs]);

  const handleSaveCommissionRate = async () => {
    const parsed = Math.max(0, Math.min(50, Number(commissionDraft)));
    if (!Number.isFinite(parsed)) {
      onError('Enter a valid commission rate (0–50%).');
      return;
    }
    setSavingCommission(true);
    try {
      await saveOpsAdminConfig({ ...opsAdmin, defaultCommissionRate: parsed });
      onSuccess(`Default commission rate saved as ${parsed}%.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save commission rate.');
    } finally {
      setSavingCommission(false);
    }
  };

  // Sync pending delivery signals from Steadfast webhooks into the ledger
  const handleSyncWebhooks = async () => {
    setSyncingWebhooks(true);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/admin/webhook-events', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        pendingEvents?: {
          id: string;
          invoice: string;
          consignmentId: string;
          trackingCode: string;
          status: 'delivered' | 'returned' | 'cancelled';
          deliveredAtMs: number;
        }[];
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        onError(json.error || 'Webhook sync failed.');
        return;
      }
      const events = json.pendingEvents || [];
      if (events.length === 0) {
        onSuccess('No new Steadfast delivery webhook events pending.');
        return;
      }

      const matchedEventIds: string[] = [];
      let appliedCount = 0;

      for (const ev of events) {
        const matches = ledgers.filter((l) => {
          if (ev.consignmentId && l.consignmentId && l.consignmentId === ev.consignmentId) return true;
          if (ev.trackingCode && l.trackingCode && l.trackingCode === ev.trackingCode) return true;
          if (ev.invoice && (l.orderId === ev.invoice || ev.invoice.startsWith(`${l.orderId}-`))) return true;
          return false;
        });
        if (matches.length > 0) {
          for (const m of matches) {
            await recordLedgerDeliveryAndStartHold(m.id, ev.deliveredAtMs, ev.status);
            appliedCount += 1;
          }
          matchedEventIds.push(ev.id);
        }
      }

      if (matchedEventIds.length > 0) {
        await fetch('/api/admin/webhook-events/ack', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ eventIds: matchedEventIds }),
        });
      }

      onSuccess(
        `Synced ${appliedCount} ledger entries from Steadfast webhooks and started 7-day hold countdown.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Webhook sync error.');
    } finally {
      setSyncingWebhooks(false);
    }
  };

  // Create ledger entries from previous/unlinked orders in one click
  const handleSyncMissingLedgers = async () => {
    setImportingOrders(true);
    try {
      const existingIds = new Set(ledgers.map((l) => l.id));
      const sellerMap = new Map(sellers.map((s) => [s.ownerUid || s.id, s.shopName]));
      const rate = opsAdmin.defaultCommissionRate ?? 10;
      let created = 0;

      for (const order of orders) {
        if (order.deletedAtMs) continue;
        const sellerSet = new Set<string>();
        if (order.items.length > 0) {
          for (const item of order.items) {
            sellerSet.add(item.sellerId ? item.sellerId.trim() : OFFICIAL_SELLER_ID);
          }
        } else if (Array.isArray(order.sellerIds) && order.sellerIds.length > 0) {
          for (const sid of order.sellerIds) {
            if (sid) sellerSet.add(sid);
          }
        } else {
          sellerSet.add(OFFICIAL_SELLER_ID);
        }
        for (const sid of sellerSet) {
          if (existingIds.has(makeSellerLedgerId(order.docId, sid))) continue;
          const fallbackName =
            sid === OFFICIAL_SELLER_ID
              ? OFFICIAL_SELLER_NAME
              : sellerMap.get(sid) ||
                order.items.find((i) => i.sellerId === sid)?.sellerName ||
                'Seller Shop';
          await createLedgerFromOrderAdmin({
            order,
            sellerId: sid,
            sellerName: fallbackName,
            commissionRate: rate,
          });
          created += 1;
        }
      }

      onSuccess(`Created ${created} new seller ledger entries from orders.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to create ledger entries.');
    } finally {
      setImportingOrders(false);
    }
  };

  const handleSimulateDelivered = async (entry: SellerLedgerEntry) => {
    setBusyId(entry.id);
    try {
      await recordLedgerDeliveryAndStartHold(entry.id, Date.now(), 'delivered');
      onSuccess(`#${entry.orderId} marked delivered — 7-day return countdown started.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update delivery status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleDispute = async (entry: SellerLedgerEntry, lock: boolean) => {
    setBusyId(entry.id);
    try {
      await toggleLedgerDisputeLock(entry.id, lock, disputeReasonInput);
      setDisputeTargetId(null);
      setDisputeReasonInput('');
      onSuccess(
        lock
          ? `#${entry.orderId} locked — seller payout is frozen.`
          : `#${entry.orderId} dispute lock removed.`,
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to update dispute lock.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkPaid = async (entry: SellerLedgerEntry) => {
    if (payTxnInput.trim().length < 4) {
      onError('Enter a valid external Transaction ID (at least 4 characters).');
      return;
    }
    setBusyId(entry.id);
    try {
      await markSellerLedgerPaid({
        ledgerId: entry.id,
        txnId: payTxnInput,
        method: payMethod,
        note: payNote,
        adminUid: user.uid,
      });
      setPayTargetId(null);
      setPayTxnInput('');
      setPayNote('');
      onSuccess(`#${entry.orderId} permanently marked Paid (double payout locked).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to mark paid.');
    } finally {
      setBusyId(null);
    }
  };

  const statusMeta = (status: SellerLedgerPayoutStatus) => {
    switch (status) {
      case 'paid':
        return {
          label: 'Paid (Locked)',
          cls: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
        };
      case 'ready-for-payout':
        return {
          label: 'Ready for Payout',
          cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
        };
      case 'holding':
        return {
          label: 'Holding (7 Days)',
          cls: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
        };
      case 'disputed':
        return {
          label: 'Disputed (Locked)',
          cls: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
        };
      default:
        return {
          label: 'Awaiting Delivery',
          cls: 'bg-[#F5F5F4] text-[#57534E] border-[#E7E5E4]',
        };
    }
  };

  return (
    <div className="space-y-5">
      {/* Connected data status strip */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#44403C]">
          <span>
            Connected Orders:{' '}
            <strong className="text-[#1C1917] tabular-nums">
              {fmtAdminNum(orders.filter((o) => !o.deletedAtMs).length, adminLang)}
            </strong>
          </span>
          <span>
            Seller Shops:{' '}
            <strong className="text-[#1C1917] tabular-nums">
              {fmtAdminNum(sellers.length, adminLang)}
            </strong>
          </span>
          <span>
            Ledger Entries:{' '}
            <strong className="text-[#047857] tabular-nums">
              {fmtAdminNum(ledgers.length, adminLang)}
            </strong>
          </span>
          {unlinkedOrderSellerCount > 0 && (
            <span className="text-[#B45309] font-semibold">
              ({unlinkedOrderSellerCount} previous orders ready to import)
            </span>
          )}
        </div>
        {unlinkedOrderSellerCount > 0 && (
          <button
            type="button"
            disabled={importingOrders}
            onClick={() => void handleSyncMissingLedgers()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#7A1C32] hover:bg-[#5E1425] text-white rounded-lg cursor-pointer disabled:opacity-60"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>{importingOrders ? 'Importing...' : 'Import All Previous Orders'}</span>
          </button>
        )}
      </div>

      {/* Security notice banner */}
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#78350F]">
              Ledger-Only Accounting — Zero Real Money Stored Online
            </h3>
            <p className="text-xs text-[#92400E] leading-relaxed">
              Customer payments go directly to your Bank/bKash account. After the 7-day return
              window passes, pay externally and record the TxnID here. Paid records are permanently
              locked.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => exportSellerLedgersCsv(filteredLedgers, adminLang)}
          disabled={filteredLedgers.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#171310] hover:bg-[#7A1C32] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* KPI summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Gross Sales', val: summary.gross, tone: 'text-[#1C1917]' },
          {
            label: `Commission (${opsAdmin.defaultCommissionRate ?? 10}%)`,
            val: summary.commission,
            tone: 'text-[#7A1C32]',
          },
          { label: 'Held (7d)', val: summary.holding, tone: 'text-[#B45309]' },
          { label: 'Disputed', val: summary.disputed, tone: 'text-[#B91C1C]' },
          { label: 'Ready to Pay', val: summary.ready, tone: 'text-[#1D4ED8]' },
          { label: 'Total Paid', val: summary.paid, tone: 'text-[#047857]' },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#E5DEC9] rounded-2xl p-3.5">
            <p className="text-[11px] font-medium text-[#78716C] truncate">{card.label}</p>
            <p className={`text-lg font-bold mt-1 tabular-nums ${card.tone}`}>
              {fmtAdminBDT(card.val, adminLang)}
            </p>
          </div>
        ))}
      </div>

      {/* Commission rate, webhook sync, and order import bar */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-[#44403C]">Default Commission (%):</label>
          <input
            type="number"
            min={0}
            max={50}
            step={0.5}
            value={commissionDraft}
            onChange={(e) => setCommissionDraft(e.target.value)}
            className="w-20 px-2.5 py-1.5 text-sm font-bold border border-[#D6CEBF] rounded-lg focus:outline-none focus:border-[#7A1C32]"
          />
          <button
            type="button"
            disabled={savingCommission}
            onClick={() => void handleSaveCommissionRate()}
            className="px-3 py-1.5 text-xs font-semibold bg-[#7A1C32] hover:bg-[#5E1425] text-white rounded-lg cursor-pointer disabled:opacity-60"
          >
            {savingCommission ? 'Saving...' : 'Save Rate'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncingWebhooks}
            onClick={() => void handleSyncWebhooks()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] rounded-xl cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingWebhooks ? 'animate-spin' : ''}`} />
            <span>Sync Steadfast Webhooks</span>
          </button>

          {unlinkedOrderSellerCount > 0 && (
            <button
              type="button"
              disabled={importingOrders}
              onClick={() => void handleSyncMissingLedgers()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EFE9DF] text-[#1C1917] border border-[#D6CEBF] rounded-xl cursor-pointer disabled:opacity-60"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Import Orders ({unlinkedOrderSellerCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Search and status filters */}
      <div className="bg-white border border-[#E5DEC9] rounded-2xl p-3.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order ID, seller, customer, tracking or TxnID..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5DEC9] rounded-xl focus:outline-none focus:border-[#7A1C32]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'awaiting-delivery', label: 'Awaiting Delivery' },
              { key: 'holding', label: 'Holding (7 Days)' },
              { key: 'disputed', label: 'Disputed' },
              { key: 'ready-for-payout', label: 'Ready for Payout' },
              { key: 'paid', label: 'Paid' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                filterStatus === tab.key
                  ? 'bg-[#7A1C32] text-white border-[#7A1C32]'
                  : 'bg-[#FAF8F4] text-[#57534E] border-[#E5DEC9] hover:border-[#C4B5A0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger list */}
      {filteredLedgers.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-10 text-center space-y-2">
          <Wallet className="w-9 h-9 text-[#C4B5A0] mx-auto" />
          <p className="text-sm font-semibold text-[#44403C]">No seller ledger records found.</p>
          <p className="text-xs text-[#78716C]">
            Records appear here when sellers click &quot;Ready to Ship&quot; or when you import
            orders above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLedgers.map((entry) => {
            const effStatus = computeEffectiveLedgerStatus(entry, nowMs);
            const meta = statusMeta(effStatus);
            const isPaid = effStatus === 'paid';
            const isBusy = busyId === entry.id;

            return (
              <div
                key={entry.id}
                className="bg-white border border-[#E5DEC9] rounded-2xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#1C1917]">
                        #{entry.orderId}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 text-xs font-semibold rounded-md border ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                      {entry.trackingCode && (
                        <span className="px-2 py-0.5 text-[11px] font-mono bg-[#F5F5F4] text-[#57534E] rounded border border-[#E7E5E4]">
                          {entry.courierName}: {entry.trackingCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] mt-1">
                      <strong>{entry.sellerName}</strong> · {entry.customerName}
                      {entry.customerPhone ? ` (${entry.customerPhone})` : ''}
                    </p>
                  </div>

                  {/* Breakdown box */}
                  <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                    <div>
                      <span className="text-[#78716C] block text-[11px]">Gross</span>
                      <span className="font-semibold text-[#1C1917]">
                        {fmtAdminBDT(entry.grossAmount, adminLang)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#78716C] block text-[11px]">
                        Fee ({entry.commissionRate}%)
                      </span>
                      <span className="font-semibold text-[#7A1C32]">
                        -{fmtAdminBDT(entry.commissionAmount, adminLang)}
                      </span>
                    </div>
                    <div className="bg-[#FAF8F4] border border-[#E5DEC9] px-3 py-1 rounded-lg">
                      <span className="text-[#78716C] block text-[11px]">Net Payable</span>
                      <span className="font-bold text-sm text-[#047857]">
                        {fmtAdminBDT(entry.sellerNetAmount, adminLang)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Countdown / dispute / paid TxnID bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FAF8F4] rounded-xl px-3 py-2 border border-[#EFE9DF]">
                  <div className="flex flex-wrap items-center gap-3">
                    {entry.holdUntilMs ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#92400E]">
                        <Clock className="w-3.5 h-3.5" />
                        {formatCountdown(entry.holdUntilMs, nowMs)}
                      </span>
                    ) : (
                      <span className="text-[#78716C]">7-day timer starts upon delivery</span>
                    )}

                    {entry.disputeLocked && (
                      <span className="inline-flex items-center gap-1 text-[#991B1B] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {entry.disputeReason || 'Locked due to dispute'}
                      </span>
                    )}

                    {isPaid && (
                      <span className="inline-flex items-center gap-1 text-[#065F46] font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {entry.payoutMethod} · TxnID:{' '}
                        <span className="font-mono">{entry.payoutTxnId}</span>
                      </span>
                    )}
                  </div>

                  {/* Row action buttons */}
                  {!isPaid && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!entry.holdUntilMs && !entry.disputeLocked && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSimulateDelivered(entry)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#D6CEBF] hover:bg-[#EFE9DF] text-[#1C1917] rounded-lg cursor-pointer"
                        >
                          Mark Delivered (Start 7d)
                        </button>
                      )}

                      {entry.disputeLocked ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleDispute(entry, false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] rounded-lg cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Unlock</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setDisputeTargetId(disputeTargetId === entry.id ? null : entry.id);
                            setPayTargetId(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-lg cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Dispute Lock</span>
                        </button>
                      )}

                      {!entry.disputeLocked && effStatus === 'ready-for-payout' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setPayTargetId(payTargetId === entry.id ? null : entry.id);
                            setDisputeTargetId(null);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-lg cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          <span>Mark Paid (TxnID)</span>
                        </button>
                      )}
                    </div>
                  )}

                  {isPaid && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] text-[11px] font-bold">
                      <Lock className="w-3 h-3" />
                      Permanently Locked
                    </span>
                  )}
                </div>

                {/* Inline dispute lock form */}
                {disputeTargetId === entry.id && !entry.disputeLocked && !isPaid && (
                  <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-3 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={disputeReasonInput}
                      onChange={(e) => setDisputeReasonInput(e.target.value)}
                      placeholder="Enter return/complaint reason..."
                      className="flex-1 px-3 py-2 text-xs bg-white border border-[#FCA5A5] rounded-lg focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleDispute(entry, true)}
                      className="px-4 py-2 text-xs font-bold bg-[#B91C1C] hover:bg-[#991B1B] text-white rounded-lg cursor-pointer shrink-0"
                    >
                      Confirm Lock
                    </button>
                  </div>
                )}

                {/* Inline mark paid form */}
                {payTargetId === entry.id && !entry.disputeLocked && !isPaid && (
                  <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as PayoutMethod)}
                      className="sm:col-span-2 px-2.5 py-2 text-xs font-semibold bg-white border border-[#93C5FD] rounded-lg"
                    >
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Bank">Bank</option>
                      <option value="Rocket">Rocket</option>
                    </select>
                    <input
                      type="text"
                      value={payTxnInput}
                      onChange={(e) => setPayTxnInput(e.target.value)}
                      placeholder="External TxnID (required)"
                      className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-white border border-[#93C5FD] rounded-lg"
                    />
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Note (optional)"
                      className="sm:col-span-4 px-3 py-2 text-xs bg-white border border-[#93C5FD] rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleMarkPaid(entry)}
                      className="sm:col-span-2 px-3 py-2 text-xs font-bold bg-[#047857] hover:bg-[#065F46] text-white rounded-lg cursor-pointer"
                    >
                      Confirm Paid
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
