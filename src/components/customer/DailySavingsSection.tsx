'use client';

import React, { useEffect, useState } from 'react';
import {
  PiggyBank,
  Plus,
  CheckCircle2,
  Clock,
  Smartphone,
  Table2,
  X,
} from 'lucide-react';
import {
  calculateDailySavings,
  getAllDailySavingsSlabs,
  MIN_DAILY_DEPOSIT,
  MAX_DAILY_DEPOSIT,
  DAILY_DEPOSIT_STEP,
} from '@/lib/dailySavings';

interface CustomerDailySavingsItem {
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
  startDate?: string;
  maturityDate?: string;
  status: 'Pending' | 'Active' | 'Matured' | 'Closed';
  depositedToday?: boolean;
}

interface DailySavingsSectionProps {
  customerId: string;
  customerName: string;
  customerMobile?: string;
}

export default function DailySavingsSection({
  customerId,
  customerName,
  customerMobile = '',
}: DailySavingsSectionProps) {
  const [accounts, setAccounts] = useState<CustomerDailySavingsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [isSlabOpen, setIsSlabOpen] = useState(false);
  const [dailyAmount, setDailyAmount] = useState(100);
  const [submitting, setSubmitting] = useState(false);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchMyAccounts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/daily-savings?customerId=${encodeURIComponent(customerId)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setAccounts(json.data);
      }
    } catch (err) {
      console.error('Failed to fetch customer daily savings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) fetchMyAccounts();
  }, [customerId]);

  const handleRequestPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId,
          customerName,
          customerMobile,
          dailyDeposit: Number(dailyAmount),
          createdBy: 'Customer',
          status: 'Pending',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setToast(json.message);
        setIsRequestOpen(false);
        fetchMyAccounts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDepositOnline = async (acc: CustomerDailySavingsItem) => {
    setPayingId(acc.accountId);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deposit',
          accountId: acc.accountId,
          customerId,
          amount: acc.dailyDeposit,
          paymentMode: 'Online',
          agentId: acc.agentId,
          agentName: acc.agentName,
          remarks: 'Customer Online Daily Savings Deposit',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setToast(json.message);
        fetchMyAccounts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setPayingId(null);
    }
  };

  const preview = calculateDailySavings(dailyAmount);
  const allSlabs = getAllDailySavingsSlabs();

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <PiggyBank className="w-5 h-5 text-blue-600" />
            <span>Daily Savings Scheme (365 Days)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Save ₹10 to ₹2,000 daily for 365 days &amp; earn guaranteed proportional interest on maturity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsSlabOpen(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Table2 className="w-4 h-4 text-blue-600" />
            <span>View Slab Chart</span>
          </button>
          <button
            type="button"
            onClick={() => setIsRequestOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Start Daily Savings</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center text-xs text-slate-400">
          Loading your Daily Savings accounts...
        </div>
      ) : accounts.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200 text-center space-y-2">
          <PiggyBank className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-sm font-bold text-slate-700">No Daily Savings Plan Yet</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Click &ldquo;Start Daily Savings&rdquo; to pick a daily slab (₹10 to ₹2,000/day for 365 days) and submit a request to Admin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {accounts.map((acc) => {
            const pct = Math.min(100, Math.round(((acc.daysPaid || 0) / acc.totalDays) * 100));
            return (
              <div
                key={acc.accountId}
                className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-extrabold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md">
                      {acc.accountId}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Maturity: <strong>{acc.maturityDate || '365 Days'}</strong> • Agent:{' '}
                      <strong>{acc.agentName || 'Assigned Collector'}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        acc.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : acc.status === 'Pending'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {acc.status === 'Pending' ? 'Pending Approval' : acc.status}
                    </span>
                    {acc.status === 'Active' && (
                      <div className="mt-1 text-[10px] font-bold">
                        {acc.depositedToday ? (
                          <span className="text-emerald-600 flex items-center justify-end gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Paid Today
                          </span>
                        ) : (
                          <span className="text-amber-600 flex items-center justify-end gap-1">
                            <Clock className="w-3 h-3" /> Due Today
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Daily Deposit</span>
                    <strong className="text-emerald-700 font-extrabold text-sm">
                      ₹ {acc.dailyDeposit}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Est. Interest</span>
                    <strong className="text-indigo-700 font-extrabold">
                      ₹ {acc.estimatedInterest.toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Maturity Amount</span>
                    <strong className="text-blue-900 font-extrabold">
                      ₹ {acc.maturityAmount.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="font-semibold text-slate-700">
                      Deposited: ₹ {acc.totalDeposited.toLocaleString('en-IN')} / ₹{' '}
                      {acc.totalDepositTarget.toLocaleString('en-IN')}
                    </span>
                    <span className="font-bold text-blue-700">
                      {acc.daysPaid}/{acc.totalDays} days ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                {acc.status === 'Active' && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[11px] text-slate-500">
                      Last paid: <strong>{acc.lastDepositDate || 'Not yet'}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={payingId === acc.accountId}
                      onClick={() => handleDepositOnline(acc)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>
                        {payingId === acc.accountId
                          ? 'Processing...'
                          : `Deposit ₹${acc.dailyDeposit} Online`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Request Daily Savings Modal */}
      {isRequestOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Start Daily Savings Scheme (365 Days)
              </h3>
              <button
                onClick={() => setIsRequestOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRequestPlan} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Choose Daily Deposit Slab (₹{MIN_DAILY_DEPOSIT} to ₹{MAX_DAILY_DEPOSIT})
                </label>
                <div className="grid grid-cols-5 gap-1.5 mb-2">
                  {[50, 100, 200, 500, 1000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDailyAmount(amt)}
                      className={`py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                        dailyAmount === amt
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  required
                  min={MIN_DAILY_DEPOSIT}
                  max={MAX_DAILY_DEPOSIT}
                  step={DAILY_DEPOSIT_STEP}
                  value={dailyAmount}
                  onChange={(e) => setDailyAmount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-1.5">
                <div className="flex justify-between">
                  <span>Total Deposit (365 Days):</span>
                  <strong>₹ {preview.totalDeposit.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Interest:</span>
                  <strong className="text-emerald-700">+ ₹ {preview.estimatedInterest.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-blue-200 text-sm">
                  <span className="font-bold text-blue-900">Maturity Amount:</span>
                  <strong className="font-extrabold text-blue-900">
                    ₹ {preview.maturityAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRequestOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slab Chart Modal */}
      {isSlabOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Daily Savings Scheme — 365 Days Slab Chart (₹10 to ₹2,000)
              </h3>
              <button
                onClick={() => setIsSlabOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto mt-3 border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-[#1b4965] text-white sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">Daily Deposit</th>
                    <th className="py-2.5 px-4">Total Deposit (365 Days)</th>
                    <th className="py-2.5 px-4">Estimated Interest</th>
                    <th className="py-2.5 px-4">Maturity Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allSlabs.map((s) => (
                    <tr key={s.dailyDeposit} className="even:bg-slate-50/70">
                      <td className="py-2 px-4 font-bold">Rs. {s.dailyDeposit.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-4">Rs. {s.totalDeposit.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-4 text-emerald-700 font-semibold">
                        Rs. {s.estimatedInterest.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 px-4 font-extrabold text-blue-900">
                        Rs. {s.maturityAmount.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
