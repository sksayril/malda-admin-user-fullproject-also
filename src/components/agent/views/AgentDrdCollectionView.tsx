'use client';

import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  Search,
  CheckCircle2,
  Clock,
  IndianRupee,
  Wallet,
  Banknote,
  Smartphone,
  Building2,
  RefreshCw,
  Receipt,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { Agent } from '@/types';

interface DrdSettingItem {
  drdId: string;
  customerId: string;
  customerName: string;
  customerMobile?: string;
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
  status: 'Active' | 'Paused' | 'Completed';
  notes?: string;
  collectedToday?: boolean;
}

interface AgentDrdCollectionViewProps {
  agent: Agent;
  onUpdateWallet: (amount: number) => void;
}

export default function AgentDrdCollectionView({
  agent,
  onUpdateWallet,
}: AgentDrdCollectionViewProps) {
  const [drdList, setDrdList] = useState<DrdSettingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'All' | 'Pending' | 'Paid'>('All');
  const [searchList, setSearchList] = useState('');

  // Collect by User ID state
  const [lookupUserId, setLookupUserId] = useState('');
  const [selectedSetting, setSelectedSetting] = useState<DrdSettingItem | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);

  const [collectAmount, setCollectAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'Online' | 'UPI' | 'Bank Transfer'>('Cash');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptInfo, setReceiptInfo] = useState<{
    receiptNo: string;
    customerName: string;
    customerId: string;
    amount: number;
    mode: string;
    commission: number;
  } | null>(null);

  const agentIdentifier = agent.agentId || 'KNM00006282';

  const fetchAgentDrdSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/drd-settings?agentId=${encodeURIComponent(agentIdentifier)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setDrdList(json.data);
      }
    } catch (err) {
      console.error('Failed to load agent DRD settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAgentDrdSettings();
  }, [agentIdentifier]);

  const handleLookupByUserId = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const idToFind = lookupUserId.trim();
    if (!idToFind) return;

    setLookupLoading(true);
    setLookupError('');
    setReceiptInfo(null);

    try {
      // First check already loaded list
      const localMatch = drdList.find(
        (d) =>
          d.customerId.toLowerCase() === idToFind.toLowerCase() ||
          d.drdId.toLowerCase() === idToFind.toLowerCase()
      );
      if (localMatch) {
        setSelectedSetting(localMatch);
        setCollectAmount(localMatch.dailyAmount);
        setLookupLoading(false);
        return;
      }

      // Otherwise query API across all DRD settings by customerId
      const res = await fetch(`/api/drd-settings?customerId=${encodeURIComponent(idToFind)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        const activeOne = json.data.find((d: DrdSettingItem) => d.status === 'Active') || json.data[0];
        setSelectedSetting(activeOne);
        setCollectAmount(activeOne.dailyAmount);
      } else {
        setSelectedSetting(null);
        setLookupError(`No DRD Daily Collection setting found for User ID "${idToFind}". Ask Admin to set DRD plan first.`);
      }
    } catch (err: any) {
      setLookupError(err.message || 'Lookup failed');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSelectForCollect = (item: DrdSettingItem) => {
    setLookupUserId(item.customerId);
    setSelectedSetting(item);
    setCollectAmount(item.dailyAmount);
    setLookupError('');
    setReceiptInfo(null);
  };

  const handleCollectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSetting || !collectAmount || Number(collectAmount) <= 0) return;

    setSubmitting(true);
    setLookupError('');
    try {
      const res = await fetch('/api/drd-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect',
          drdId: selectedSetting.drdId,
          customerId: selectedSetting.customerId,
          amount: Number(collectAmount),
          paymentMode,
          agentId: agentIdentifier,
          agentName: agent.name,
          remarks: remarks || `Field DRD collection via ${paymentMode}`,
        }),
      });
      const json = await res.json();
      if (json.success) {
        const commissionEarned = Number(json.data?.commissionEarned || 0);
        if (commissionEarned > 0) {
          onUpdateWallet(commissionEarned);
        }
        setReceiptInfo({
          receiptNo: json.data?.receiptNo || 'DRD-RC',
          customerName: selectedSetting.customerName,
          customerId: selectedSetting.customerId,
          amount: Number(collectAmount),
          mode: paymentMode,
          commission: commissionEarned,
        });
        if (json.data?.setting) {
          setSelectedSetting(json.data.setting);
        }
        setRemarks('');
        fetchAgentDrdSettings();
      } else {
        setLookupError(json.message || 'Failed to record collection');
      }
    } catch (err: any) {
      setLookupError(err.message || 'Collection failed');
    } finally {
      setSubmitting(false);
    }
  };

  const activeItems = drdList.filter((d) => d.status === 'Active');
  const todayTarget = activeItems.reduce((s, d) => s + (Number(d.dailyAmount) || 0), 0);
  const paidTodayCount = activeItems.filter((d) => d.collectedToday).length;
  const pendingTodayCount = Math.max(0, activeItems.length - paidTodayCount);

  const filteredList = drdList.filter((d) => {
    if (filterMode === 'Pending' && d.collectedToday) return false;
    if (filterMode === 'Paid' && !d.collectedToday) return false;
    if (searchList.trim()) {
      const q = searchList.toLowerCase();
      return (
        d.customerId.toLowerCase().includes(q) ||
        d.customerName.toLowerCase().includes(q) ||
        d.drdId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Assigned DRD Users</span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{activeItems.length}</p>
          <span className="text-[11px] text-indigo-600 font-semibold">Active daily plans</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Today&apos;s DRD Target</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">
            ₹ {todayTarget.toLocaleString('en-IN')}
          </p>
          <span className="text-[11px] text-slate-500">Daily collection goal</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Collected Today</span>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">{paidTodayCount}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">Customers paid</span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 block">Pending Today</span>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{pendingTodayCount}</p>
          <span className="text-[11px] text-amber-600 font-semibold">Due for collection</span>
        </div>
      </div>

      {/* Main 2-Column Layout: Left = Collect by User ID, Right = Assigned DRD Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Collect by User ID Panel */}
        <div className="lg:col-span-5 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Collect Daily DRD by User ID
              </h3>
              <p className="text-[11px] text-slate-500">
                Enter Customer ID to fetch Admin DRD setting & collect Cash / Online
              </p>
            </div>
          </div>

          <form onSubmit={handleLookupByUserId} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupUserId}
                onChange={(e) => setLookupUserId(e.target.value)}
                placeholder="Enter User ID (e.g. CUS001)"
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              {lookupLoading ? 'Finding...' : 'Fetch'}
            </button>
          </form>

          {lookupError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{lookupError}</span>
            </div>
          )}

          {receiptInfo && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-extrabold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <Receipt className="w-4 h-4" /> Collection Recorded!
                </span>
                <span className="font-mono">{receiptInfo.receiptNo}</span>
              </div>
              <p className="text-emerald-700">
                Collected <strong>₹ {receiptInfo.amount.toLocaleString('en-IN')}</strong> ({receiptInfo.mode}) from{' '}
                <strong>{receiptInfo.customerName}</strong> ({receiptInfo.customerId}).
              </p>
              <p className="text-[11px] font-bold text-emerald-600">
                + ₹ {receiptInfo.commission} commission credited to your Agent Wallet!
              </p>
            </div>
          )}

          {selectedSetting && (
            <form onSubmit={handleCollectSubmit} className="space-y-4 pt-2 border-t border-slate-100">
              {/* Customer DRD Info Box */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-900 text-sm block">
                      {selectedSetting.customerName}
                    </span>
                    <span className="font-mono text-[11px] text-blue-600 font-bold">
                      {selectedSetting.customerId} • {selectedSetting.drdId}
                    </span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700">
                    {selectedSetting.planType}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/80 text-center">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Loan Given</span>
                    <strong className="text-slate-900">
                      ₹ {Number(selectedSetting.loanAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Daily DRD</span>
                    <strong className="text-emerald-700">
                      ₹ {Number(selectedSetting.dailyAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Remaining</span>
                    <strong className="text-amber-700">
                      ₹ {Number(selectedSetting.remainingAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Collection Amount (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    required
                    min={1}
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(Number(e.target.value))}
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>
              </div>

              {/* Payment Mode Selector: Cash, Online, UPI, Bank */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Mode
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    { id: 'Cash', label: 'Cash', icon: Banknote },
                    { id: 'Online', label: 'Online', icon: Smartphone },
                    { id: 'UPI', label: 'UPI', icon: Wallet },
                    { id: 'Bank Transfer', label: 'Bank', icon: Building2 },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    const active = paymentMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setPaymentMode(mode.id as any)}
                        className={`py-2 px-2 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Remarks (Optional)
                </label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. Paid in cash at shop"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || selectedSetting.status === 'Completed'}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-emerald-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting
                  ? 'Recording Collection...'
                  : `Confirm ₹${Number(collectAmount || 0).toLocaleString('en-IN')} (${paymentMode})`}
              </button>
            </form>
          )}
        </div>

        {/* Right: Agent's Assigned DRD Daily Collection Settings */}
        <div className="lg:col-span-7 bg-white p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-indigo-600" />
                <span>Assigned DRD Daily Collection List</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Click &ldquo;Collect&rdquo; on any customer to record today&apos;s Cash or Online payment
              </p>
            </div>

            <button
              onClick={fetchAgentDrdSettings}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchList}
                onChange={(e) => setSearchList(e.target.value)}
                placeholder="Filter list by Customer ID or Name..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
              {(['All', 'Pending', 'Paid'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterMode(tab)}
                  className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                    filterMode === tab
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'All' ? 'All' : tab === 'Pending' ? 'Due Today' : 'Paid Today'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {loading ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Loading your DRD Daily Collection assignments...
              </div>
            ) : filteredList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No DRD settings found. You can still enter any Customer ID on the left to collect!
              </div>
            ) : (
              filteredList.map((item) => {
                const pct = Math.min(
                  100,
                  Math.round(((item.totalCollected || 0) / Math.max(1, item.totalPayable)) * 100)
                );
                return (
                  <div
                    key={item.drdId}
                    className="p-4 rounded-2xl border border-slate-200/80 hover:border-indigo-200 bg-slate-50/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-xs">
                          {item.customerName}
                        </span>
                        <span className="font-mono text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                          {item.customerId}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700">
                          {item.planType}
                        </span>
                        {item.collectedToday ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Paid Today
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Due Today
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                        <span>
                          Loan: <strong>₹ {Number(item.loanAmount).toLocaleString('en-IN')}</strong>
                        </span>
                        <span>
                          Daily: <strong className="text-emerald-700">₹ {Number(item.dailyAmount).toLocaleString('en-IN')}</strong>
                        </span>
                        <span>
                          Progress: <strong>{item.daysPaid}/{item.totalDays} days</strong> ({pct}%)
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectForCollect(item)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition shrink-0 cursor-pointer"
                    >
                      Collect ₹{item.dailyAmount}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
