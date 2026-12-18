'use client';

import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  IndianRupee,
  Users,
  RefreshCw,
  X,
  Wallet,
  Sliders,
} from 'lucide-react';
import { Agent, Customer, LoanApplication } from '@/types';

interface DrdSettingRecord {
  _id?: string;
  drdId: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  agentId: string;
  agentName: string;
  loanId?: string;
  planType: 'DRD' | 'FDRD' | 'DAILY_LOAN';
  loanAmount: number;
  interestRate: number;
  totalPayable: number;
  dailyAmount: number;
  totalDays: number;
  daysPaid: number;
  totalCollected: number;
  remainingAmount: number;
  lastCollectedDate?: string;
  startDate?: string;
  status: 'Active' | 'Paused' | 'Completed';
  notes?: string;
  collectedToday?: boolean;
}

interface DrdSettingsViewProps {
  customers: Customer[];
  agents: Agent[];
  loans: LoanApplication[];
}

export default function DrdSettingsView({ customers, agents, loans }: DrdSettingsViewProps) {
  const [settings, setSettings] = useState<DrdSettingRecord[]>([]);
  const [summary, setSummary] = useState({
    totalSettings: 0,
    activeCount: 0,
    totalLoanAmount: 0,
    totalDailyTarget: 0,
    totalCollected: 0,
    totalRemaining: 0,
    collectedTodayCount: 0,
    pendingTodayCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Paused' | 'Completed'>('All');
  const [planFilter, setPlanFilter] = useState<'All' | 'DRD' | 'FDRD' | 'DAILY_LOAN'>('All');

  // Create / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DrdSettingRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState({
    customerId: customers[0]?.customerId || '',
    customerName: customers[0]?.name || '',
    customerMobile: customers[0]?.mobile || '',
    agentId: agents[0]?.agentId || 'KNM00006282',
    agentName: agents[0]?.name || 'Keshab Ch Mahato',
    loanId: '',
    planType: 'DRD' as 'DRD' | 'FDRD' | 'DAILY_LOAN',
    loanAmount: 20000,
    interestRate: 10,
    totalDays: 100,
    dailyAmount: 220,
    notes: '',
  });

  // Collect Modal (Admin quick collect)
  const [collectTarget, setCollectTarget] = useState<DrdSettingRecord | null>(null);
  const [collectAmount, setCollectAmount] = useState(0);
  const [collectMode, setCollectMode] = useState<'Cash' | 'Online' | 'UPI' | 'Bank'>('Cash');

  // Admin Daily Interest Rate Settings Modal
  const [isInterestModalOpen, setIsInterestModalOpen] = useState(false);
  const [interestConfig, setInterestConfig] = useState({
    dailyBaseRatePer100Days: 10,
    dailyMinInterestRate: 2,
    dailyMaxInterestRate: 40,
  });
  const [savingInterest, setSavingInterest] = useState(false);

  const fetchInterestConfig = async () => {
    try {
      const res = await fetch('/api/settings/gateway');
      const json = await res.json();
      if (json.success && json.data) {
        setInterestConfig({
          dailyBaseRatePer100Days: Number(json.data.dailyBaseRatePer100Days ?? 10),
          dailyMinInterestRate: Number(json.data.dailyMinInterestRate ?? 2),
          dailyMaxInterestRate: Number(json.data.dailyMaxInterestRate ?? 40),
        });
      }
    } catch (err) {
      console.warn('Failed to load interest config:', err);
    }
  };

  const handleSaveInterestConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInterest(true);
    try {
      const res = await fetch('/api/settings/gateway', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(interestConfig),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', 'Daily Loan Interest Settings updated!');
        setIsInterestModalOpen(false);
      } else {
        showToast('error', json.message || 'Failed to save interest settings');
      }
    } catch (err: any) {
      showToast('error', err.message || 'Save failed');
    } finally {
      setSavingInterest(false);
    }
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (planFilter !== 'All') params.set('planType', planFilter);
      if (searchTerm.trim()) params.set('search', searchTerm.trim());

      const res = await fetch(`/api/drd-settings?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setSettings(json.data || []);
        if (json.summary) setSummary(json.summary);
      }
    } catch (err) {
      console.error('Failed to fetch DRD settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, [statusFilter, planFilter]);

  useEffect(() => {
    fetchInterestConfig();
  }, []);

  const recalcDaily = (loanAmt: number, rate: number, days: number) => {
    const payable = loanAmt + Math.round((loanAmt * rate) / 100);
    return Math.max(1, Math.round(payable / Math.max(1, days)));
  };

  const openCreateModal = () => {
    setEditingRecord(null);
    const firstCust = customers[0];
    const firstAgent = agents[0];
    const custLoan = firstCust ? loans.find((l) => l.customerId === firstCust.customerId) : undefined;
    const initLoanAmt = custLoan ? Number(custLoan.amount) : 20000;
    const initRate = custLoan ? Number(custLoan.interestRate || 10) : 10;
    const initDays = 100;

    setForm({
      customerId: firstCust?.customerId || '',
      customerName: firstCust?.name || '',
      customerMobile: firstCust?.mobile || '',
      agentId: firstAgent?.agentId || 'KNM00006282',
      agentName: firstAgent?.name || 'Keshab Ch Mahato',
      loanId: custLoan?.loanId || '',
      planType: 'DRD',
      loanAmount: initLoanAmt,
      interestRate: initRate,
      totalDays: initDays,
      dailyAmount: recalcDaily(initLoanAmt, initRate, initDays),
      notes: 'Daily DRD Collection Plan',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (rec: DrdSettingRecord) => {
    setEditingRecord(rec);
    setForm({
      customerId: rec.customerId,
      customerName: rec.customerName,
      customerMobile: rec.customerMobile || '',
      agentId: rec.agentId,
      agentName: rec.agentName,
      loanId: rec.loanId || '',
      planType: rec.planType,
      loanAmount: rec.loanAmount,
      interestRate: rec.interestRate,
      totalDays: rec.totalDays,
      dailyAmount: rec.dailyAmount,
      notes: rec.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleCustomerSelect = (custId: string) => {
    const found = customers.find((c) => c.customerId === custId);
    const custLoan = loans.find((l) => l.customerId === custId);
    const loanAmt = custLoan ? Number(custLoan.amount) : form.loanAmount;
    const rate = custLoan ? Number(custLoan.interestRate || 10) : form.interestRate;

    setForm((prev) => ({
      ...prev,
      customerId: custId,
      customerName: found?.name || prev.customerName,
      customerMobile: found?.mobile || prev.customerMobile,
      loanId: custLoan?.loanId || '',
      loanAmount: loanAmt,
      interestRate: rate,
      dailyAmount: recalcDaily(loanAmt, rate, prev.totalDays),
    }));
  };

  const handleAgentSelect = (agentId: string) => {
    const found = agents.find((a) => a.agentId === agentId);
    setForm((prev) => ({
      ...prev,
      agentId,
      agentName: found?.name || prev.agentName,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const totalPayable =
        Number(form.loanAmount) + Math.round((Number(form.loanAmount) * Number(form.interestRate)) / 100);

      if (editingRecord) {
        const res = await fetch('/api/drd-settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update',
            drdId: editingRecord.drdId,
            ...form,
            totalPayable,
          }),
        });
        const json = await res.json();
        if (json.success) {
          showToast('success', json.message || 'DRD setting updated');
          setIsModalOpen(false);
          fetchSettings();
        } else {
          showToast('error', json.message || 'Update failed');
        }
      } else {
        const res = await fetch('/api/drd-settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            totalPayable,
            createdBy: 'Admin',
          }),
        });
        const json = await res.json();
        if (json.success) {
          showToast('success', json.message || 'DRD setting created');
          setIsModalOpen(false);
          fetchSettings();
        } else {
          showToast('error', json.message || 'Creation failed');
        }
      }
    } catch (err: any) {
      showToast('error', err.message || 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (rec: DrdSettingRecord) => {
    const nextStatus = rec.status === 'Active' ? 'Paused' : 'Active';
    try {
      const res = await fetch('/api/drd-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          drdId: rec.drdId,
          status: nextStatus,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', `${rec.drdId} marked as ${nextStatus}`);
        fetchSettings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (drdId: string) => {
    if (!confirm(`Delete DRD Setting ${drdId}?`)) return;
    try {
      const res = await fetch(`/api/drd-settings?drdId=${encodeURIComponent(drdId)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', `Deleted ${drdId}`);
        fetchSettings();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleQuickCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/drd-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect',
          drdId: collectTarget.drdId,
          customerId: collectTarget.customerId,
          amount: Number(collectAmount),
          paymentMode: collectMode,
          agentId: collectTarget.agentId,
          agentName: collectTarget.agentName,
          remarks: `Admin recorded DRD collection (${collectMode})`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast('success', json.message);
        setCollectTarget(null);
        fetchSettings();
      } else {
        showToast('error', json.message || 'Collection failed');
      }
    } catch (err: any) {
      showToast('error', err.message || 'Collection error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSettings = settings.filter((s) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      s.customerId.toLowerCase().includes(q) ||
      s.customerName.toLowerCase().includes(q) ||
      s.drdId.toLowerCase().includes(q) ||
      s.agentName.toLowerCase().includes(q) ||
      s.agentId.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toastMsg && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 ${
            toastMsg.type === 'success'
              ? 'bg-emerald-600 text-white'
              : 'bg-rose-600 text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-emerald-600" />
            <span>DRD / Daily Collection Settings</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure per-user daily collection amounts based on loan disbursed. Syncs live with Agent & Customer portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsInterestModalOpen(true)}
            className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Interest Settings ({interestConfig.dailyBaseRatePer100Days}% / 100d)</span>
          </button>
          <button
            onClick={fetchSettings}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-500/20 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Set User DRD Plan</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Active DRD Plans</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{summary.activeCount}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">
            {summary.collectedTodayCount} collected today • {summary.pendingTodayCount} pending
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Daily Collection Target</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            ₹ {summary.totalDailyTarget.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">Per day across active users</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Loan Disbursed</span>
            <IndianRupee className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            ₹ {summary.totalLoanAmount.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">Linked to DRD / Daily Loan plans</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Total Collected</span>
            <Wallet className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            ₹ {summary.totalCollected.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">
            Remaining: ₹ {summary.totalRemaining.toLocaleString('en-IN')}
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Customer ID, Name, DRD ID, or Agent..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
          >
            <option value="All">All Plans</option>
            <option value="DRD">DRD (Daily Deposit)</option>
            <option value="DAILY_LOAN">Daily Loan</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Paused">Paused</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      {/* DRD Settings Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">DRD ID / Plan</th>
                <th className="py-3.5 px-4">Customer (User ID)</th>
                <th className="py-3.5 px-4">Loan Amount</th>
                <th className="py-3.5 px-4">Daily Setting</th>
                <th className="py-3.5 px-4">Progress</th>
                <th className="py-3.5 px-4">Assigned Agent</th>
                <th className="py-3.5 px-4">Today / Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading DRD Daily Collection settings...
                  </td>
                </tr>
              ) : filteredSettings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No DRD settings found. Click &ldquo;Set User DRD Plan&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filteredSettings.map((rec) => {
                  const pct = Math.min(
                    100,
                    Math.round(((rec.totalCollected || 0) / Math.max(1, rec.totalPayable)) * 100)
                  );
                  return (
                    <tr key={rec.drdId} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-slate-900 block">{rec.drdId}</span>
                        <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                          {rec.planType}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">{rec.customerName}</span>
                        <span className="font-mono text-[11px] text-blue-600 font-semibold">
                          {rec.customerId}
                        </span>
                        {rec.customerMobile && (
                          <span className="text-[10px] text-slate-400 block">{rec.customerMobile}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">
                          ₹ {Number(rec.loanAmount).toLocaleString('en-IN')}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Payable: ₹ {Number(rec.totalPayable).toLocaleString('en-IN')} ({rec.interestRate}%)
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-emerald-700 text-sm block">
                          ₹ {Number(rec.dailyAmount).toLocaleString('en-IN')} / day
                        </span>
                        <span className="text-[10px] text-slate-500">{rec.totalDays} days tenure</span>
                      </td>
                      <td className="py-3.5 px-4 min-w-[150px]">
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className="font-semibold text-slate-700">
                            ₹ {Number(rec.totalCollected).toLocaleString('en-IN')}
                          </span>
                          <span className="text-slate-500">
                            {rec.daysPaid}/{rec.totalDays}d ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 block">{rec.agentName}</span>
                        <span className="font-mono text-[10px] text-slate-500">{rec.agentId}</span>
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <div>
                          {rec.status === 'Active' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                              Active
                            </span>
                          ) : rec.status === 'Paused' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">
                              Paused
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                              Completed
                            </span>
                          )}
                        </div>
                        {rec.status === 'Active' && (
                          <div className="text-[10px] font-semibold flex items-center gap-1">
                            {rec.collectedToday ? (
                              <span className="text-emerald-600 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Paid Today
                              </span>
                            ) : (
                              <span className="text-amber-600 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Due Today
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {rec.status === 'Active' && (
                            <button
                              onClick={() => {
                                setCollectTarget(rec);
                                setCollectAmount(rec.dailyAmount);
                                setCollectMode('Cash');
                              }}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition cursor-pointer"
                            >
                              Collect
                            </button>
                          )}
                          <button
                            onClick={() => openEditModal(rec)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            title="Edit DRD Setting"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {rec.status !== 'Completed' && (
                            <button
                              onClick={() => handleToggleStatus(rec)}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition cursor-pointer"
                              title={rec.status === 'Active' ? 'Pause' : 'Resume'}
                            >
                              {rec.status === 'Active' ? (
                                <PauseCircle className="w-3.5 h-3.5" />
                              ) : (
                                <PlayCircle className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(rec.drdId)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit DRD Setting Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingRecord ? `Edit DRD Setting (${editingRecord.drdId})` : 'Set User DRD / Daily Collection Plan'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 mt-4 text-xs">
              {/* Customer Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Select Customer</label>
                  <select
                    value={form.customerId}
                    onChange={(e) => handleCustomerSelect(e.target.value)}
                    disabled={!!editingRecord}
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
                  <label className="block font-bold text-slate-700 mb-1">Customer ID (Manual)</label>
                  <input
                    type="text"
                    required
                    disabled={!!editingRecord}
                    value={form.customerId}
                    onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                    placeholder="e.g. CUS001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Plan Type</label>
                  <select
                    value={form.planType}
                    onChange={(e) => setForm({ ...form, planType: e.target.value as any })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    <option value="DRD">DRD (Daily Recurring Deposit)</option>
                    <option value="DAILY_LOAN">Daily Loan Recovery</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assign Agent</label>
                  <select
                    value={form.agentId}
                    onChange={(e) => handleAgentSelect(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {agents.map((a) => (
                      <option key={a.agentId} value={a.agentId}>
                        {a.agentId} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Loan Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={form.loanAmount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setForm((prev) => ({
                        ...prev,
                        loanAmount: val,
                        dailyAmount: recalcDaily(val, prev.interestRate, prev.totalDays),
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
                    value={form.interestRate}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setForm((prev) => ({
                        ...prev,
                        interestRate: val,
                        dailyAmount: recalcDaily(prev.loanAmount, val, prev.totalDays),
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Days (Max 200)</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.totalDays}
                    onChange={(e) => {
                      const val = Math.min(200, Math.max(1, Number(e.target.value)));
                      setForm((prev) => ({
                        ...prev,
                        totalDays: val,
                        dailyAmount: recalcDaily(prev.loanAmount, prev.interestRate, val),
                      }));
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold text-emerald-800 block">
                    Daily Collection Amount (₹/day)
                  </span>
                  <span className="text-[10px] text-emerald-600">
                    Total Payable: ₹{' '}
                    {(
                      Number(form.loanAmount) +
                      Math.round((Number(form.loanAmount) * Number(form.interestRate)) / 100)
                    ).toLocaleString('en-IN')}
                  </span>
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.dailyAmount}
                  onChange={(e) => setForm({ ...form, dailyAmount: Number(e.target.value) })}
                  className="w-32 px-3 py-2 bg-white border border-emerald-300 rounded-xl font-extrabold text-emerald-800 text-sm text-right"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Remarks</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  placeholder="Optional remarks for agent & customer"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingRecord ? 'Update DRD Setting' : 'Save DRD Setting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Collect Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Collect Daily DRD — {collectTarget.customerName}
              </h3>
              <button
                onClick={() => setCollectTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleQuickCollect} className="space-y-4 mt-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
                <span>Customer ID: <strong className="font-mono">{collectTarget.customerId}</strong></span>
                <span>Daily Target: <strong className="text-emerald-700">₹ {collectTarget.dailyAmount}</strong></span>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount Collected (₹)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(Number(e.target.value))}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Cash', 'Online', 'UPI'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCollectMode(m)}
                      className={`py-2 rounded-xl font-bold border transition cursor-pointer ${
                        collectMode === m
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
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
                  {submitting ? 'Recording...' : 'Confirm Collection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Daily Interest Settings Modal */}
      {isInterestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span>Daily Loan Interest Settings</span>
              </h3>
              <button
                onClick={() => setIsInterestModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveInterestConfig} className="space-y-4 mt-4 text-xs">
              <p className="text-[11px] text-slate-500">
                Customer-requested Daily Loans automatically scale interest based on tenure days using these Admin rules.
              </p>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Base Interest Rate per 100 Days (%)
                </label>
                <input
                  type="number"
                  required
                  min={0.5}
                  max={100}
                  step="0.5"
                  value={interestConfig.dailyBaseRatePer100Days}
                  onChange={(e) =>
                    setInterestConfig({
                      ...interestConfig,
                      dailyBaseRatePer100Days: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Min Interest (%)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={50}
                    step="0.5"
                    value={interestConfig.dailyMinInterestRate}
                    onChange={(e) =>
                      setInterestConfig({
                        ...interestConfig,
                        dailyMinInterestRate: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Interest (%)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={100}
                    step="0.5"
                    value={interestConfig.dailyMaxInterestRate}
                    onChange={(e) =>
                      setInterestConfig({
                        ...interestConfig,
                        dailyMaxInterestRate: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100 space-y-1">
                <span className="font-bold text-indigo-900 block text-[11px]">
                  Live Customer Interest Preview:
                </span>
                <div className="grid grid-cols-5 gap-1 text-center pt-1">
                  {[30, 60, 100, 150, 200].map((d) => {
                    const raw = (interestConfig.dailyBaseRatePer100Days * d) / 100;
                    const rate = Math.round(
                      Math.min(
                        interestConfig.dailyMaxInterestRate,
                        Math.max(interestConfig.dailyMinInterestRate, raw)
                      ) * 10
                    ) / 10;
                    return (
                      <div key={d} className="bg-white p-1.5 rounded-lg border border-indigo-100">
                        <span className="text-[10px] text-slate-500 block">{d}d</span>
                        <strong className="text-indigo-700">{rate}%</strong>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsInterestModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingInterest}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingInterest ? 'Saving...' : 'Save Interest Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
