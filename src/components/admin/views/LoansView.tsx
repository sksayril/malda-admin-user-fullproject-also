'use client';

import React, { useState } from 'react';
import { Plus, Search, CreditCard, CheckCircle2, Clock, XCircle, ArrowRight, X } from 'lucide-react';
import { LoanApplication, LoanStatus, Agent } from '@/types';
import { calculateEmi } from '@/lib/financials';

interface LoansViewProps {
  loans: LoanApplication[];
  agents?: Agent[];
  onSelectLoan: (loan: LoanApplication) => void;
  onAddLoan: (loan: LoanApplication) => void;
  onRefreshLoans?: () => void;
}

export default function LoansView({ loans, agents = [], onSelectLoan, onAddLoan, onRefreshLoans }: LoansViewProps) {
  const [activeTab, setActiveTab] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Admin Review & Daily Loan Approval Modal State
  const [reviewLoan, setReviewLoan] = useState<LoanApplication | null>(null);
  const [reviewForm, setReviewForm] = useState({
    isDailyLoan: true,
    daysTotal: 100,
    interestRate: 10,
    dailyInstallment: 0,
    agentId: '',
    agentName: '',
  });
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);

  const openReviewModal = (loan: LoanApplication) => {
    const principal = Number(loan.amount) || 0;
    const rate = Number(loan.interestRate || 10);
    const days = Number(loan.daysTotal || 100);
    const payable = principal + Math.round((principal * rate) / 100);
    const daily = loan.dailyInstallment || Math.max(1, Math.round(payable / days));

    setReviewLoan(loan);
    setReviewForm({
      isDailyLoan: true,
      daysTotal: days,
      interestRate: rate,
      dailyInstallment: daily,
      agentId: loan.agentId || agents[0]?.agentId || '',
      agentName: loan.agentName || agents[0]?.name || '',
    });
  };

  const handleReviewDecision = async (decision: 'Approved' | 'Rejected') => {
    if (!reviewLoan) return;
    setReviewSubmitting(true);
    try {
      const principal = Number(reviewLoan.amount) || 0;
      const totalPayable =
        principal + Math.round((principal * Number(reviewForm.interestRate)) / 100);

      const res = await fetch('/api/loans', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loanId: reviewLoan.loanId,
          status: decision,
          step: decision === 'Approved' ? 'Approval' : 'Verification',
          isDailyLoan: decision === 'Approved' ? reviewForm.isDailyLoan : reviewLoan.isDailyLoan,
          daysTotal: Number(reviewForm.daysTotal),
          interestRate: Number(reviewForm.interestRate),
          dailyInstallment: Number(reviewForm.dailyInstallment),
          totalPayable,
          agentId: reviewForm.agentId,
          agentName: reviewForm.agentName,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setReviewMessage(
          decision === 'Approved'
            ? `✓ ${reviewLoan.loanId} approved as Daily Loan (₹${reviewForm.dailyInstallment}/day for ${reviewForm.daysTotal} days) & synced to DRD!`
            : `Loan ${reviewLoan.loanId} rejected.`
        );
        setReviewLoan(null);
        if (onRefreshLoans) onRefreshLoans();
        setTimeout(() => setReviewMessage(null), 5000);
      }
    } catch (err) {
      console.error('Review decision error:', err);
    } finally {
      setReviewSubmitting(false);
    }
  };

  // New loan form state
  const [formData, setFormData] = useState({
    customerName: '',
    customerId: '',
    loanType: 'Personal Loan' as const,
    amount: 50000,
    tenureMonths: 24,
    interestRate: 12,
  });

  const tabs = ['All', 'Daily Loans', 'Direct Loans', 'Pending', 'Approved', 'Disbursed', 'Rejected'];

  const filtered = loans.filter((loan) => {
    const matchesTab =
      activeTab === 'All'
        ? true
        : activeTab === 'Daily Loans'
        ? loan.isDailyLoan || loan.loanType === 'Daily Loan'
        : activeTab === 'Direct Loans'
        ? loan.loanType === 'Direct Loan' || (!loan.isDailyLoan && loan.loanType !== 'Daily Loan')
        : loan.status === activeTab;
    const matchesSearch =
      loan.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loan.loanId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loan.loanType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (loan.agentName && loan.agentName.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesTab && matchesSearch;
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const { monthlyEmi } = calculateEmi(formData.amount, formData.interestRate, formData.tenureMonths);

    const newLoan: LoanApplication = {
      id: String(Date.now()),
      loanId: `LN00${loans.length + 1}`,
      customerName: formData.customerName,
      customerId: formData.customerId,
      loanType: formData.loanType,
      amount: Number(formData.amount),
      tenureMonths: Number(formData.tenureMonths),
      interestRate: Number(formData.interestRate),
      monthlyEmi,
      appliedDate: '18 Sep 2026',
      status: 'Pending',
      step: 'Verification',
    };

    onAddLoan(newLoan);
    setIsModalOpen(false);
  };

  const getStatusBadge = (status: LoanStatus) => {
    switch (status) {
      case 'Approved':
        return 'bg-emerald-50 text-emerald-600 border-emerald-200';
      case 'Disbursed':
        return 'bg-blue-50 text-blue-600 border-blue-200';
      case 'Pending':
        return 'bg-amber-50 text-amber-600 border-amber-200';
      case 'Rejected':
        return 'bg-rose-50 text-rose-600 border-rose-200';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Header & New Loan Button (Matching Screen 8) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            All Loan Applications
          </h1>
          <p className="text-xs text-slate-500">
            Origination, underwriting, sanctions, EMI schedules and recovery
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Loan Application</span>
        </button>
      </div>

      {reviewMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{reviewMessage}</span>
        </div>
      )}

      {/* Tabs Bar (Matching Screen 8) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 ${
              activeTab === tab
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by loan ID, customer name..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <span className="text-xs text-slate-400 font-medium hidden sm:inline">
          Showing {filtered.length} loans
        </span>
      </div>

      {/* Table (Matching Screen 8) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-700 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Loan ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Collector Agent</th>
                <th className="py-3.5 px-4">Amount & EMI</th>
                <th className="py-3.5 px-4 text-center">Status / Progress</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filtered.map((loan) => (
                <tr
                  key={loan.id}
                  className="hover:bg-slate-50/80 transition cursor-pointer"
                  onClick={() => onSelectLoan(loan)}
                >
                  <td className="py-3.5 px-4 font-bold text-blue-600">{loan.loanId}</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    <div>{loan.customerName}</div>
                    <span className="text-[10px] text-slate-400 font-normal">{loan.loanType}</span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    <div className="font-semibold">{loan.agentName || 'Malda HQ Team'}</div>
                    <span className="text-[10px] text-slate-400 font-mono">{loan.agentId || 'Direct'}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-slate-900">₹ {loan.amount.toLocaleString()}</div>
                    <span className="text-[10px] text-slate-500">
                      {loan.isDailyLoan
                        ? `₹${loan.dailyInstallment}/day`
                        : `₹${loan.monthlyEmi?.toLocaleString()}/mo`}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadge(
                        loan.status
                      )}`}
                    >
                      {loan.status}
                    </span>
                    {loan.isDailyLoan && (
                      <div className="text-[10px] text-slate-500 mt-1">
                        {loan.daysPaid || 0} / {loan.daysTotal || 100} Days
                        {(loan.missedDays || 0) > 0 && (
                          <span className="block text-amber-700 font-bold">
                            ⚠️ Overdue ₹{loan.carryForwardDue}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-500">{loan.appliedDate}</td>
                  <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1.5">
                      {loan.status === 'Pending' && (
                        <button
                          onClick={() => openReviewModal(loan)}
                          className="px-2.5 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition cursor-pointer"
                        >
                          Approve / Daily
                        </button>
                      )}
                      <button
                        onClick={() => onSelectLoan(loan)}
                        className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-1 transition cursor-pointer"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Showing 1 to {filtered.length} of {loans.length} entries</span>
          <div className="flex items-center gap-1">
            <button className="px-2.5 py-1 rounded-md bg-blue-600 text-white font-bold">1</button>
            <button className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 font-bold">2</button>
          </div>
        </div>
      </div>

      {/* New Loan Application Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-600" />
                <span>New Loan Application</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Customer</label>
                <input
                  type="text"
                  required
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loan Type</label>
                <select
                  value={formData.loanType}
                  onChange={(e) => setFormData({ ...formData, loanType: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20"
                >
                  <option value="Direct Loan">Direct Loan (3 / 5 Years)</option>
                  <option value="Daily Loan">DRD Daily Loan (Up to 200 Days)</option>
                  <option value="Personal Loan">Personal Loan</option>
                  <option value="Emergency Loan">Emergency Loan</option>
                  <option value="Business Loan">Business Loan</option>
                  <option value="Small Loan">Small Loan</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, loanType: 'Direct Loan' as any, tenureMonths: 36 })}
                  className={`flex-1 py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                    formData.tenureMonths === 36 ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  3 Years (36 Mo)
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, loanType: 'Direct Loan' as any, tenureMonths: 60 })}
                  className={`flex-1 py-1.5 rounded-xl font-bold border text-[11px] cursor-pointer ${
                    formData.tenureMonths === 60 ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  5 Years (60 Mo)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Loan Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tenure (Months)</label>
                  <input
                    type="number"
                    required
                    min={3}
                    max={60}
                    value={formData.tenureMonths}
                    onChange={(e) => setFormData({ ...formData, tenureMonths: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Annual Interest Rate (%)</label>
                <input
                  type="number"
                  required
                  step="0.5"
                  value={formData.interestRate}
                  onChange={(e) => setFormData({ ...formData, interestRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Real-time EMI Preview */}
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-100 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600">Calculated Monthly EMI:</span>
                <span className="font-bold text-blue-700 text-sm">
                  ₹ {calculateEmi(formData.amount, formData.interestRate, formData.tenureMonths).monthlyEmi.toLocaleString()}
                </span>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl shadow-sm"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Review & Daily Loan Approval Modal */}
      {reviewLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 animate-in zoom-in-95 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Review &amp; Approve Daily Loan ({reviewLoan.loanId})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Verify customer&apos;s Agent under Admin and set Days &amp; Interest Rate
                </p>
              </div>
              <button
                onClick={() => setReviewLoan(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Customer & Loan Info */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-extrabold text-slate-900 block text-sm">
                    {reviewLoan.customerName}
                  </span>
                  <span className="font-mono text-[11px] text-blue-600 font-semibold">
                    {reviewLoan.customerId} • {reviewLoan.loanType}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-500 block">Requested Loan</span>
                  <strong className="text-base font-extrabold text-slate-900">
                    ₹ {Number(reviewLoan.amount).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              {/* Agent Verification under Admin */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-900">Customer&apos;s Assigned Agent</span>
                  {agents.some((a) => a.agentId === reviewForm.agentId) ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                      ✓ Verified Agent under Admin
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                      Select Agent Below
                    </span>
                  )}
                </div>
                <select
                  value={reviewForm.agentId}
                  onChange={(e) => {
                    const ag = agents.find((a) => a.agentId === e.target.value);
                    setReviewForm((prev) => ({
                      ...prev,
                      agentId: e.target.value,
                      agentName: ag?.name || prev.agentName,
                    }));
                  }}
                  className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">-- Select Agent under Admin --</option>
                  {agents.map((a) => (
                    <option key={a.agentId} value={a.agentId}>
                      {a.agentId} — {a.name} ({a.branch || 'HQ'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Convert to Daily Loan Toggle */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <div>
                  <span className="font-bold text-amber-900 block">
                    Approve as Daily Loan (DRD Daily Collection)
                  </span>
                  <span className="text-[10px] text-amber-700">
                    Automatically syncs to DRD Settings, Agent Collection &amp; Customer Portal
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={reviewForm.isDailyLoan}
                  onChange={(e) =>
                    setReviewForm((prev) => ({ ...prev, isDailyLoan: e.target.checked }))
                  }
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>

              {/* Days & Interest Inputs */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Days (Max 200)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={reviewForm.daysTotal}
                    onChange={(e) => {
                      const days = Math.min(200, Math.max(1, Number(e.target.value)));
                      const principal = Number(reviewLoan.amount) || 0;
                      const payable =
                        principal + Math.round((principal * reviewForm.interestRate) / 100);
                      setReviewForm((prev) => ({
                        ...prev,
                        daysTotal: days,
                        dailyInstallment: Math.max(1, Math.round(payable / days)),
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Interest (%)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={reviewForm.interestRate}
                    onChange={(e) => {
                      const rate = Number(e.target.value);
                      const principal = Number(reviewLoan.amount) || 0;
                      const payable = principal + Math.round((principal * rate) / 100);
                      setReviewForm((prev) => ({
                        ...prev,
                        interestRate: rate,
                        dailyInstallment: Math.max(1, Math.round(payable / prev.daysTotal)),
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Daily EMI (₹/day)</label>
                  <input
                    type="number"
                    min={1}
                    value={reviewForm.dailyInstallment}
                    onChange={(e) =>
                      setReviewForm((prev) => ({
                        ...prev,
                        dailyInstallment: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 bg-emerald-50 border border-emerald-300 rounded-xl font-extrabold text-emerald-800"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-slate-600 font-semibold">Total Payable (with Interest):</span>
                <strong className="text-sm font-extrabold text-slate-900">
                  ₹{' '}
                  {(
                    Number(reviewLoan.amount) +
                    Math.round((Number(reviewLoan.amount) * Number(reviewForm.interestRate)) / 100)
                  ).toLocaleString('en-IN')}
                </strong>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={reviewSubmitting}
                  onClick={() => handleReviewDecision('Rejected')}
                  className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  disabled={reviewSubmitting}
                  onClick={() => handleReviewDecision('Approved')}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {reviewSubmitting ? 'Approving...' : 'Approve as Daily Loan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
