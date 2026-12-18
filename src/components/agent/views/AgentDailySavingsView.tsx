'use client';

import React, { useEffect, useState } from 'react';
import {
  PiggyBank,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  RefreshCw,
  Banknote,
  Smartphone,
  Wallet,
  Building2,
  Receipt,
  X,
} from 'lucide-react';
import { Agent, Customer } from '@/types';
import {
  calculateDailySavings,
  MIN_DAILY_DEPOSIT,
  MAX_DAILY_DEPOSIT,
  DAILY_DEPOSIT_STEP,
} from '@/lib/dailySavings';

interface DailySavingsItem {
  accountId: string;
  customerId: string;
  customerName: string;
  agentId: string;
  agentName: string;
  dailyDeposit: number;
  totalDays: number;
  daysPaid: number;
  totalDepositTarget: number;
  estimatedInterest: number;
  maturityAmount: number;
  totalDeposited: number;
  lastDepositDate?: string;
  status: 'Pending' | 'Active' | 'Matured' | 'Closed';
  depositedToday?: boolean;
}

interface AgentDailySavingsViewProps {
  agent: Agent;
  customers: Customer[];
  onUpdateWallet: (amount: number) => void;
}

export default function AgentDailySavingsView({
  agent,
  customers,
  onUpdateWallet,
}: AgentDailySavingsViewProps) {
  const [accounts, setAccounts] = useState<DailySavingsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Collect by Customer ID
  const [lookupId, setLookupId] = useState('');
  const [selectedAcc, setSelectedAcc] = useState<DailySavingsItem | null>(null);
  const [depositAmount, setDepositAmount] = useState(100);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Online' | 'UPI' | 'Bank Transfer'>('Cash');
  const [submitting, setSubmitting] = useState(false);
  const [receiptMsg, setReceiptMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Open new Daily Savings modal
  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [enrollCustId, setEnrollCustId] = useState(customers[0]?.customerId || '');
  const [enrollDailyAmt, setEnrollDailyAmt] = useState(100);

  const agentId = agent.agentId || 'KNM00006282';

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/daily-savings?agentId=${encodeURIComponent(agentId)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setAccounts(json.data);
      }
    } catch (err) {
      console.error('Agent daily savings fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [agentId]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = lookupId.trim();
    if (!id) return;
    setErrorMsg(null);
    setReceiptMsg(null);

    const local = accounts.find(
      (a) =>
        a.customerId.toLowerCase() === id.toLowerCase() ||
        a.accountId.toLowerCase() === id.toLowerCase()
    );
    if (local) {
      setSelectedAcc(local);
      setDepositAmount(local.dailyDeposit);
      return;
    }

    const res = await fetch(`/api/daily-savings?customerId=${encodeURIComponent(id)}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      const activeOne = json.data.find((x: DailySavingsItem) => x.status === 'Active') || json.data[0];
      setSelectedAcc(activeOne);
      setDepositAmount(activeOne.dailyDeposit);
    } else {
      setSelectedAcc(null);
      setErrorMsg(`No Daily Savings account found for ID "${id}".`);
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAcc || !depositAmount) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deposit',
          accountId: selectedAcc.accountId,
          customerId: selectedAcc.customerId,
          amount: Number(depositAmount),
          paymentMode,
          agentId,
          agentName: agent.name,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const comm = Number(json.data?.commissionEarned || 0);
        if (comm > 0) onUpdateWallet(comm);
        setReceiptMsg(`${json.message} (+₹${comm} commission credited)`);
        if (json.data?.account) setSelectedAcc(json.data.account);
        fetchAccounts();
      } else {
        setErrorMsg(json.message || 'Deposit failed');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Deposit failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollCustId) return;
    setSubmitting(true);
    const cust = customers.find((c) => c.customerId === enrollCustId);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: enrollCustId,
          customerName: cust?.name || '',
          customerMobile: cust?.mobile || '',
          agentId,
          agentName: agent.name,
          dailyDeposit: Number(enrollDailyAmt),
          createdBy: 'Agent',
          status: 'Active',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setIsEnrollOpen(false);
        setReceiptMsg(json.message);
        fetchAccounts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const preview = calculateDailySavings(enrollDailyAmt);
  const filtered = accounts.filter((a) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      a.customerId.toLowerCase().includes(q) ||
      a.customerName.toLowerCase().includes(q) ||
      a.accountId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <PiggyBank className="w-5 h-5 text-blue-600" />
            <span>Daily Savings Scheme (365 Days • ₹10–₹2,000/day)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Enroll customers in 365-day Daily Savings slabs and collect Cash / Online deposits by User ID
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsEnrollOpen(true)}
          className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Daily Savings Account</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Collect by Customer ID */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <h4 className="text-sm font-extrabold text-slate-900">Collect Daily Savings by User ID</h4>

          <form onSubmit={handleLookup} className="flex gap-2">
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Customer ID or DSS ID (e.g. CUS001)"
              className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold"
            />
            <button
              type="submit"
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Fetch
            </button>
          </form>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {receiptMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-start gap-2">
              <Receipt className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{receiptMsg}</span>
            </div>
          )}

          {selectedAcc && (
            <form onSubmit={handleDepositSubmit} className="space-y-4 pt-2 border-t border-slate-100 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex justify-between items-center">
                  <strong className="text-sm text-slate-900">{selectedAcc.customerName}</strong>
                  <span className="font-mono text-[11px] font-bold text-blue-600">{selectedAcc.accountId}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Daily Slab</span>
                    <strong className="text-emerald-700">₹ {selectedAcc.dailyDeposit}/d</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Days Paid</span>
                    <strong>{selectedAcc.daysPaid}/{selectedAcc.totalDays}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Maturity</span>
                    <strong className="text-blue-700">₹ {selectedAcc.maturityAmount.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Deposit Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-white border border-slate-300 rounded-xl font-extrabold text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Cash', label: 'Cash', icon: Banknote },
                  { id: 'Online', label: 'Online', icon: Smartphone },
                  { id: 'UPI', label: 'UPI', icon: Wallet },
                  { id: 'Bank Transfer', label: 'Bank', icon: Building2 },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMode(m.id as any)}
                      className={`py-2 rounded-xl font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                        paymentMode === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                disabled={submitting || selectedAcc.status !== 'Active'}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Recording...' : `Deposit ₹${depositAmount} (${paymentMode})`}
              </button>
            </form>
          )}
        </div>

        {/* Right: Assigned Daily Savings Accounts */}
        <div className="lg:col-span-7 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search customer or account ID..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <button
              onClick={fetchAccounts}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {loading ? (
              <p className="py-10 text-center text-xs text-slate-400">Loading Daily Savings accounts...</p>
            ) : filtered.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                No Daily Savings accounts yet. Click &ldquo;New Daily Savings Account&rdquo; to enroll a customer.
              </p>
            ) : (
              filtered.map((acc) => (
                <div
                  key={acc.accountId}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="text-slate-900">{acc.customerName}</strong>
                      <span className="font-mono text-[11px] text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md font-bold">
                        {acc.customerId}
                      </span>
                      {acc.depositedToday ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Paid Today
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Due Today
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Slab: <strong className="text-emerald-700">₹{acc.dailyDeposit}/day</strong> • Deposited:{' '}
                      <strong>₹{acc.totalDeposited.toLocaleString('en-IN')}</strong> ({acc.daysPaid}/{acc.totalDays}d) • Maturity:{' '}
                      <strong>₹{acc.maturityAmount.toLocaleString('en-IN')}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLookupId(acc.customerId);
                      setSelectedAcc(acc);
                      setDepositAmount(acc.dailyDeposit);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Collect ₹{acc.dailyDeposit}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Enroll Modal */}
      {isEnrollOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Enroll Customer in Daily Savings (365d)
              </h3>
              <button
                onClick={() => setIsEnrollOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEnroll} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer ID</label>
                {customers.length > 0 ? (
                  <select
                    value={enrollCustId}
                    onChange={(e) => setEnrollCustId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {customers.map((c) => (
                      <option key={c.customerId} value={c.customerId}>
                        {c.customerId} — {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={enrollCustId}
                    onChange={(e) => setEnrollCustId(e.target.value)}
                    placeholder="e.g. CUS001"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                )}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Daily Deposit Slab (₹{MIN_DAILY_DEPOSIT} to ₹{MAX_DAILY_DEPOSIT})
                </label>
                <input
                  type="number"
                  required
                  min={MIN_DAILY_DEPOSIT}
                  max={MAX_DAILY_DEPOSIT}
                  step={DAILY_DEPOSIT_STEP}
                  value={enrollDailyAmt}
                  onChange={(e) => setEnrollDailyAmt(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>
              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-1">
                <div className="flex justify-between">
                  <span>Total Deposit (365 Days):</span>
                  <strong>₹ {preview.totalDeposit.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Interest:</span>
                  <strong className="text-emerald-700">+ ₹ {preview.estimatedInterest.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-blue-200 text-sm">
                  <span className="font-bold">Maturity Amount:</span>
                  <strong className="text-blue-900">₹ {preview.maturityAmount.toLocaleString('en-IN')}</strong>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEnrollOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                >
                  {submitting ? 'Enrolling...' : 'Activate Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
