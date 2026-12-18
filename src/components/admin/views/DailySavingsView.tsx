'use client';

import React, { useEffect, useState } from 'react';
import {
  PiggyBank,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  RefreshCw,
  Table2,
  X,
  IndianRupee,
  Wallet,
} from 'lucide-react';
import { Agent, Customer } from '@/types';
import {
  calculateDailySavings,
  getAllDailySavingsSlabs,
  MIN_DAILY_DEPOSIT,
  MAX_DAILY_DEPOSIT,
  DAILY_DEPOSIT_STEP,
} from '@/lib/dailySavings';

interface DailySavingsRecord {
  accountId: string;
  customerId: string;
  customerName: string;
  customerMobile?: string;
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

interface DailySavingsViewProps {
  customers: Customer[];
  agents: Agent[];
}

export default function DailySavingsView({ customers, agents }: DailySavingsViewProps) {
  const [accounts, setAccounts] = useState<DailySavingsRecord[]>([]);
  const [summary, setSummary] = useState({
    totalAccounts: 0,
    activeCount: 0,
    pendingCount: 0,
    dailyTarget: 0,
    totalDeposited: 0,
    totalMaturity: 0,
    depositedTodayCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Active' | 'Matured'>('All');

  const [isEnrollOpen, setIsEnrollOpen] = useState(false);
  const [isSlabChartOpen, setIsSlabChartOpen] = useState(false);
  const [collectTarget, setCollectTarget] = useState<DailySavingsRecord | null>(null);
  const [collectAmount, setCollectAmount] = useState(0);
  const [collectMode, setCollectMode] = useState<'Cash' | 'Online' | 'UPI'>('Cash');
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [enrollForm, setEnrollForm] = useState({
    customerId: customers[0]?.customerId || '',
    customerName: customers[0]?.name || '',
    agentId: agents[0]?.agentId || 'KNM00006282',
    agentName: agents[0]?.name || 'Keshab Ch Mahato',
    dailyDeposit: 100,
    notes: '365 Days Daily Savings Scheme',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      const res = await fetch(`/api/daily-savings?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setAccounts(json.data || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error('Failed to fetch daily savings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [statusFilter]);

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...enrollForm,
          createdBy: 'Admin',
          status: 'Active',
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message);
        setIsEnrollOpen(false);
        fetchAccounts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (accountId: string) => {
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', accountId, status: 'Active' }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(`✓ ${accountId} approved and activated!`);
        fetchAccounts();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/daily-savings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deposit',
          accountId: collectTarget.accountId,
          customerId: collectTarget.customerId,
          amount: Number(collectAmount),
          paymentMode: collectMode,
          agentId: collectTarget.agentId,
          agentName: collectTarget.agentName,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message);
        setCollectTarget(null);
        fetchAccounts();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const preview = calculateDailySavings(enrollForm.dailyDeposit);
  const allSlabs = getAllDailySavingsSlabs();

  const filtered = accounts.filter((a) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      a.accountId.toLowerCase().includes(q) ||
      a.customerId.toLowerCase().includes(q) ||
      a.customerName.toLowerCase().includes(q) ||
      a.agentName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed top-5 right-5 z-50 px-4 py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <PiggyBank className="w-6 h-6 text-blue-600" />
            <span>Daily Savings Scheme (365 Days)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Slabs ₹10 to ₹2,000/day • 365-day maturity with proportional interest (e.g. ₹100/day → ₹38,500)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsSlabChartOpen(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <Table2 className="w-4 h-4 text-blue-600" />
            <span>View Slab Chart (₹10–₹2,000)</span>
          </button>
          <button
            onClick={fetchAccounts}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setIsEnrollOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Open Daily Savings</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Active Daily Savings</span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.activeCount}</p>
          <span className="text-[11px] text-amber-600 font-semibold">
            {summary.pendingCount} pending approval
          </span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Daily Collection Target</span>
          <p className="text-2xl font-extrabold text-blue-700 mt-1">
            ₹ {summary.dailyTarget.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">{summary.depositedTodayCount} paid today</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Total Deposited</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            ₹ {summary.totalDeposited.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">Across all accounts</span>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium block">Total Maturity Value</span>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1">
            ₹ {summary.totalMaturity.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">365-day commitment</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Account ID, Customer ID, Name, or Agent..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['All', 'Pending', 'Active', 'Matured'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                statusFilter === st
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3.5 px-4">Account ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Daily Slab</th>
                <th className="py-3.5 px-4">365d Maturity</th>
                <th className="py-3.5 px-4">Progress</th>
                <th className="py-3.5 px-4">Agent</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading Daily Savings accounts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No Daily Savings accounts found. Click &ldquo;Open Daily Savings&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((acc) => {
                  const pct = Math.min(100, Math.round(((acc.daysPaid || 0) / acc.totalDays) * 100));
                  return (
                    <tr key={acc.accountId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">{acc.accountId}</td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">{acc.customerName}</span>
                        <span className="font-mono text-[11px] text-slate-500">{acc.customerId}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-emerald-700 text-sm block">
                          ₹ {acc.dailyDeposit} / day
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Interest: ₹ {acc.estimatedInterest.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">
                          ₹ {acc.maturityAmount.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Target: ₹ {acc.totalDepositTarget.toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 min-w-[140px]">
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="font-semibold">₹ {acc.totalDeposited.toLocaleString('en-IN')}</span>
                          <span className="text-slate-500">
                            {acc.daysPaid}/{acc.totalDays}d ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 block">{acc.agentName || 'Direct'}</span>
                        <span className="font-mono text-[10px] text-slate-500">{acc.agentId}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            acc.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-700'
                              : acc.status === 'Pending'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {acc.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {acc.status === 'Pending' ? (
                          <button
                            onClick={() => handleApprove(acc.accountId)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                        ) : acc.status === 'Active' ? (
                          <button
                            onClick={() => {
                              setCollectTarget(acc);
                              setCollectAmount(acc.dailyDeposit);
                            }}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Collect
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enroll Modal */}
      {isEnrollOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Open Daily Savings Scheme (365 Days)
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
                <label className="block font-bold text-slate-700 mb-1">Select Customer</label>
                <select
                  value={enrollForm.customerId}
                  onChange={(e) => {
                    const c = customers.find((x) => x.customerId === e.target.value);
                    setEnrollForm((p) => ({
                      ...p,
                      customerId: e.target.value,
                      customerName: c?.name || p.customerName,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  {customers.map((c) => (
                    <option key={c.customerId} value={c.customerId}>
                      {c.customerId} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Collector Agent</label>
                <select
                  value={enrollForm.agentId}
                  onChange={(e) => {
                    const a = agents.find((x) => x.agentId === e.target.value);
                    setEnrollForm((p) => ({
                      ...p,
                      agentId: e.target.value,
                      agentName: a?.name || p.agentName,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  {agents.map((a) => (
                    <option key={a.agentId} value={a.agentId}>
                      {a.agentId} — {a.name}
                    </option>
                  ))}
                </select>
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
                  value={enrollForm.dailyDeposit}
                  onChange={(e) =>
                    setEnrollForm((p) => ({ ...p, dailyDeposit: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-blue-800">Total Deposit (365 Days):</span>
                  <strong className="text-slate-900">₹ {preview.totalDeposit.toLocaleString('en-IN')}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-800">Estimated Interest:</span>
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
                  {submitting ? 'Saving...' : 'Activate Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Collect Daily Savings — {collectTarget.customerName}
              </h3>
              <button
                onClick={() => setCollectTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCollect} className="space-y-4 mt-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['Cash', 'Online', 'UPI'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCollectMode(m)}
                    className={`py-2 rounded-xl font-bold border cursor-pointer ${
                      collectMode === m
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCollectTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Confirm Deposit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full PDF Slab Chart Modal */}
      {isSlabChartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Daily Savings Scheme — 365 Days Slab Chart
                </h3>
                <p className="text-[11px] text-slate-500">
                  Daily Deposit Slabs Rs. 10 to Rs. 2,000 (Proportional Interest: Rs. 20 per Rs. 1/day)
                </p>
              </div>
              <button
                onClick={() => setIsSlabChartOpen(false)}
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
