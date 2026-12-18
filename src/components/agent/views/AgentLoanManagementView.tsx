'use client';

import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  RefreshCw,
  CheckCircle2,
  X,
  Banknote,
  Smartphone,
  Wallet,
  Building2,
} from 'lucide-react';
import { Agent, Customer, LoanApplication } from '@/types';
import { calculateEmi } from '@/lib/financials';

interface AgentLoanManagementViewProps {
  agent: Agent;
  customers: Customer[];
  onUpdateWallet: (amount: number) => void;
}

export default function AgentLoanManagementView({
  agent,
  customers,
  onUpdateWallet,
}: AgentLoanManagementViewProps) {
  const [loans, setLoans] = useState<LoanApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'All' | 'Daily' | 'Direct' | 'Pending'>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Issue New Loan Modal
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loanForm, setLoanForm] = useState({
    customerId: customers[0]?.customerId || '',
    customerName: customers[0]?.name || '',
    loanType: 'Daily Loan' as 'Daily Loan' | 'Direct Loan' | 'Personal Loan' | 'Business Loan',
    amount: 20000,
    interestRate: 10,
    daysTotal: 100,
    tenureMonths: 36,
    status: 'Approved' as 'Approved' | 'Pending',
  });

  // Collect Loan EMI / Daily Installment Modal
  const [collectLoan, setCollectLoan] = useState<LoanApplication | null>(null);
  const [collectAmount, setCollectAmount] = useState(0);
  const [collectMode, setCollectMode] = useState<'Cash' | 'Online' | 'UPI' | 'Bank'>('Cash');

  const agentId = agent.agentId || 'KNM00006282';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAgentLoans = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/loans?agentId=${encodeURIComponent(agentId)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setLoans(json.data);
      }
    } catch (err) {
      console.error('Failed to load agent loans:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgentLoans();
  }, [agentId]);

  const isDailySelected = loanForm.loanType === 'Daily Loan';
  const previewPayable = isDailySelected
    ? loanForm.amount + Math.round((loanForm.amount * loanForm.interestRate) / 100)
    : calculateEmi(loanForm.amount, loanForm.interestRate, loanForm.tenureMonths).monthlyEmi *
      loanForm.tenureMonths;
  const previewInstallment = isDailySelected
    ? Math.max(1, Math.round(previewPayable / Math.max(1, loanForm.daysTotal)))
    : calculateEmi(loanForm.amount, loanForm.interestRate, loanForm.tenureMonths).monthlyEmi;

  const handleIssueLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanForm.customerId || !loanForm.amount) return;
    setSubmitting(true);
    try {
      const matchedCust = customers.find((c) => c.customerId === loanForm.customerId);
      const res = await fetch('/api/loans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: loanForm.customerId,
          customerName: loanForm.customerName || matchedCust?.name || 'Valued Member',
          agentId,
          agentName: agent.name,
          agentReferralCode: agent.referralCode || '',
          loanType: loanForm.loanType,
          isDailyLoan: isDailySelected,
          amount: Number(loanForm.amount),
          interestRate: Number(loanForm.interestRate),
          daysTotal: isDailySelected ? Number(loanForm.daysTotal) : 0,
          dailyTenureDays: isDailySelected ? Number(loanForm.daysTotal) : 0,
          tenureMonths: isDailySelected
            ? Math.ceil(Number(loanForm.daysTotal) / 30)
            : Number(loanForm.tenureMonths),
          status: loanForm.status,
          step: loanForm.status === 'Approved' ? 'Disbursement' : 'Verification',
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.message || 'Loan issued successfully!');
        setIsIssueOpen(false);
        fetchAgentLoans();
      } else {
        showToast(json.message || 'Failed to issue loan');
      }
    } catch (err: any) {
      showToast(err.message || 'Error issuing loan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollectLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectLoan || !collectAmount || Number(collectAmount) <= 0) return;
    setSubmitting(true);
    try {
      const isDaily = collectLoan.isDailyLoan || collectLoan.loanType === 'Daily Loan';
      const res = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: collectLoan.customerId,
          customerName: collectLoan.customerName,
          agentId,
          agentName: agent.name,
          loanId: collectLoan.loanId,
          type: isDaily ? 'DAILY_LOAN' : 'EMI',
          amount: Number(collectAmount),
          mode: collectMode,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const comm = Number(json.data?.commissionEarned || 0);
        if (comm > 0) onUpdateWallet(comm);
        showToast(json.message || 'Loan installment collected!');
        setCollectLoan(null);
        fetchAgentLoans();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = loans.filter((l) => {
    const isDaily = l.isDailyLoan || l.loanType === 'Daily Loan';
    if (activeTab === 'Daily' && !isDaily) return false;
    if (activeTab === 'Direct' && isDaily) return false;
    if (activeTab === 'Pending' && l.status !== 'Pending') return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        l.loanId.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPortfolio = loans.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const activeCount = loans.filter((l) => l.status === 'Approved' || l.status === 'Disbursed').length;
  const pendingCount = loans.filter((l) => l.status === 'Pending').length;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-indigo-600" />
            <span>Agent Loan Management System</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Issue &amp; manage DRD Daily Loans (up to 200 days) and Direct Loans (3–5 Years) for your customers
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAgentLoans}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoanForm((p) => ({
                ...p,
                customerId: customers[0]?.customerId || '',
                customerName: customers[0]?.name || '',
              }));
              setIsIssueOpen(true);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Give New Loan</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Total Loans</span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{loans.length}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Active / Disbursed</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Pending Requests</span>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Loan Portfolio</span>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1">
            ₹ {totalPortfolio.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            { id: 'All', label: 'All Loans' },
            { id: 'Daily', label: 'DRD Daily Loans' },
            { id: 'Direct', label: 'Direct Loans (3–5 Yr)' },
            { id: 'Pending', label: 'Pending' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search Loan ID or Customer..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
          />
        </div>
      </div>

      {/* Loans Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3.5 px-4">Loan ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Type &amp; Tenure</th>
                <th className="py-3.5 px-4">Loan Amount</th>
                <th className="py-3.5 px-4">Installment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading loans...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No loans found under your Agent ID. Click &ldquo;Give New Loan&rdquo; to issue one.
                  </td>
                </tr>
              ) : (
                filtered.map((loan) => {
                  const isDaily = loan.isDailyLoan || loan.loanType === 'Daily Loan';
                  const instAmt = isDaily
                    ? loan.dailyInstallment || Math.round((loan.amount * 1.1) / (loan.daysTotal || 100))
                    : loan.monthlyEmi;
                  return (
                    <tr key={loan.loanId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">{loan.loanId}</td>
                      <td className="py-3.5 px-4">
                        <strong className="text-slate-900 block">{loan.customerName}</strong>
                        <span className="font-mono text-[11px] text-slate-500">{loan.customerId}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800 block">{loan.loanType}</span>
                        <span className="text-[10px] text-slate-500">
                          {isDaily
                            ? `${loan.daysPaid || 0}/${loan.daysTotal || 100} Days @ ${loan.interestRate}%`
                            : `${loan.tenureMonths} Months @ ${loan.interestRate}%`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-slate-900">
                        ₹ {Number(loan.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-emerald-700">
                        ₹ {Number(instAmt || 0).toLocaleString('en-IN')} {isDaily ? '/ day' : '/ mo'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            loan.status === 'Pending'
                              ? 'bg-amber-100 text-amber-800'
                              : loan.status === 'Rejected'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {loan.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {(loan.status === 'Approved' || loan.status === 'Disbursed') && (
                          <button
                            type="button"
                            onClick={() => {
                              setCollectLoan(loan);
                              setCollectAmount(instAmt || 100);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Collect
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Give New Loan Modal */}
      {isIssueOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Give New Loan to Customer
              </h3>
              <button
                onClick={() => setIsIssueOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleIssueLoan} className="space-y-4 mt-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Customer</label>
                  {customers.length > 0 ? (
                    <select
                      value={loanForm.customerId}
                      onChange={(e) => {
                        const c = customers.find((x) => x.customerId === e.target.value);
                        setLoanForm((p) => ({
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
                  ) : (
                    <input
                      type="text"
                      required
                      value={loanForm.customerId}
                      onChange={(e) => setLoanForm((p) => ({ ...p, customerId: e.target.value }))}
                      placeholder="Customer ID (e.g. CUS001)"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                    />
                  )}
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Customer Name</label>
                  <input
                    type="text"
                    required
                    value={loanForm.customerName}
                    onChange={(e) => setLoanForm((p) => ({ ...p, customerName: e.target.value }))}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Loan Type</label>
                <select
                  value={loanForm.loanType}
                  onChange={(e) => setLoanForm((p) => ({ ...p, loanType: e.target.value as any }))}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="Daily Loan">DRD Daily Loan (Up to 200 Days)</option>
                  <option value="Direct Loan">Direct Loan (1 – 5 Years)</option>
                  <option value="Personal Loan">Personal Loan</option>
                  <option value="Business Loan">Business Loan</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Loan Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={loanForm.amount}
                    onChange={(e) => setLoanForm((p) => ({ ...p, amount: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Interest Rate (%)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    step="0.5"
                    value={loanForm.interestRate}
                    onChange={(e) => setLoanForm((p) => ({ ...p, interestRate: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              {isDailySelected ? (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Total Days (Max 200 Days)
                  </label>
                  <div className="grid grid-cols-5 gap-1.5 mb-2">
                    {[30, 60, 100, 150, 200].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setLoanForm((p) => ({ ...p, daysTotal: d }))}
                        className={`py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                          loanForm.daysTotal === d
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    required
                    min={15}
                    max={200}
                    value={loanForm.daysTotal}
                    onChange={(e) =>
                      setLoanForm((p) => ({
                        ...p,
                        daysTotal: Math.min(200, Math.max(15, Number(e.target.value) || 15)),
                      }))
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tenure (Months)</label>
                  <div className="grid grid-cols-4 gap-1.5 mb-2">
                    {[
                      { label: '1 Year', mo: 12 },
                      { label: '2 Years', mo: 24 },
                      { label: '3 Years', mo: 36 },
                      { label: '5 Years', mo: 60 },
                    ].map((opt) => (
                      <button
                        key={opt.mo}
                        type="button"
                        onClick={() => setLoanForm((p) => ({ ...p, tenureMonths: opt.mo }))}
                        className={`py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                          loanForm.tenureMonths === opt.mo
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    required
                    min={3}
                    max={60}
                    value={loanForm.tenureMonths}
                    onChange={(e) => setLoanForm((p) => ({ ...p, tenureMonths: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-indigo-800 block">
                    {isDailySelected ? 'Daily Collection' : 'Monthly EMI'}
                  </span>
                  <span className="text-[10px] text-indigo-600">
                    Total Payable: ₹ {previewPayable.toLocaleString('en-IN')}
                  </span>
                </div>
                <strong className="text-lg font-extrabold text-indigo-900">
                  ₹ {previewInstallment.toLocaleString('en-IN')} {isDailySelected ? '/ day' : '/ mo'}
                </strong>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsIssueOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                >
                  {submitting ? 'Issuing...' : 'Issue Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Installment Modal */}
      {collectLoan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Collect Loan — {collectLoan.customerName}
              </h3>
              <button
                onClick={() => setCollectLoan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCollectLoan} className="space-y-4 mt-4 text-xs">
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
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'Cash', icon: Banknote },
                  { id: 'Online', icon: Smartphone },
                  { id: 'UPI', icon: Wallet },
                  { id: 'Bank', icon: Building2 },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCollectMode(m.id as any)}
                      className={`py-2 rounded-xl font-bold border flex items-center justify-center gap-1 cursor-pointer ${
                        collectMode === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{m.id}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCollectLoan(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  {submitting ? 'Recording...' : 'Confirm Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
