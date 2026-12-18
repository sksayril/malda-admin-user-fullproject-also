'use client';

import React, { useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  IndianRupee,
  Receipt,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { CollectionRecord } from '@/types';

export interface CustomerDrdSetting {
  drdId: string;
  customerId: string;
  customerName: string;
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
}

interface DrdSettingsSectionProps {
  drdSettings: CustomerDrdSetting[];
  collections: CollectionRecord[];
  customerId: string;
  onRefresh: () => void;
}

export default function DrdSettingsSection({
  drdSettings,
  collections,
  customerId,
  onRefresh,
}: DrdSettingsSectionProps) {
  const [payingId, setPayingId] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handlePayOnline = async (setting: CustomerDrdSetting) => {
    setPayingId(setting.drdId);
    setPaySuccess(null);
    try {
      const res = await fetch('/api/drd-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect',
          drdId: setting.drdId,
          customerId: setting.customerId || customerId,
          amount: setting.dailyAmount,
          paymentMode: 'Online',
          agentId: setting.agentId,
          agentName: setting.agentName,
          remarks: 'Customer Online DRD Payment',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setPaySuccess(json.message || `Paid ₹${setting.dailyAmount} online!`);
        onRefresh();
      }
    } catch (err) {
      console.error('Online DRD payment failed:', err);
    } finally {
      setPayingId(null);
    }
  };

  const drdCollections = collections.filter(
    (c) => c.type === 'DRD' || c.type === 'FDRD' || c.type === 'DAILY_LOAN' || c.type === 'RD'
  );

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-600" />
            <span>My DRD / Daily Collection Settings</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily collection schedule configured by Admin based on your loan & FDRD plan
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
            Active Plans: {drdSettings.filter((d) => d.status === 'Active').length}
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 font-mono font-bold">
            ID: {customerId}
          </div>
        </div>
      </div>

      {paySuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{paySuccess}</span>
        </div>
      )}

      {/* DRD Plan Cards */}
      {drdSettings.length === 0 ? (
        <div className="bg-white p-10 rounded-3xl border border-slate-200/90 text-center space-y-2">
          <CalendarCheck className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-sm font-bold text-slate-700">No DRD Daily Collection Plan Assigned Yet</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Once the Admin configures your DRD / FDRD daily collection setting for your loan, it will appear here with your daily installment and payment history.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {drdSettings.map((setting) => {
            const pct = Math.min(
              100,
              Math.round(((setting.totalCollected || 0) / Math.max(1, setting.totalPayable)) * 100)
            );
            const paidToday = setting.lastCollectedDate === todayStr;

            return (
              <div
                key={setting.drdId}
                className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-slate-900">
                        {setting.drdId}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                        {setting.planType}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                      Collector: <strong className="text-slate-700">{setting.agentName}</strong> ({setting.agentId})
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        setting.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-700'
                          : setting.status === 'Paused'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {setting.status}
                    </span>
                    {setting.status === 'Active' && (
                      <div className="mt-1 text-[10px] font-bold flex items-center justify-end gap-1">
                        {paidToday ? (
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
                  </div>
                </div>

                {/* Key Numbers */}
                <div className="grid grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Loan Amount</span>
                    <strong className="text-slate-900 font-extrabold">
                      ₹ {Number(setting.loanAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Daily DRD</span>
                    <strong className="text-emerald-700 font-extrabold text-sm">
                      ₹ {Number(setting.dailyAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Remaining</span>
                    <strong className="text-amber-700 font-extrabold">
                      ₹ {Number(setting.remainingAmount).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="font-semibold text-slate-700">
                      Collected: ₹ {Number(setting.totalCollected).toLocaleString('en-IN')} / ₹{' '}
                      {Number(setting.totalPayable).toLocaleString('en-IN')}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {setting.daysPaid} / {setting.totalDays} days ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Pay Online Action */}
                {setting.status === 'Active' && (
                  <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500">
                      Last paid: <strong>{setting.lastCollectedDate || 'Not yet'}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={payingId === setting.drdId}
                      onClick={() => handlePayOnline(setting)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>
                        {payingId === setting.drdId
                          ? 'Processing...'
                          : `Pay ₹${setting.dailyAmount} Online`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Daily Collection Receipts History */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-blue-600" />
            <span>Daily Collection Receipts (Cash & Online)</span>
          </h4>
          <span className="text-xs font-semibold text-slate-500">
            {drdCollections.length} entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase">
                <th className="py-3 px-4">Receipt No</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Plan / Type</th>
                <th className="py-3 px-4">Collector</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {drdCollections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No daily collection receipts recorded yet.
                  </td>
                </tr>
              ) : (
                drdCollections.map((col: any) => (
                  <tr key={col.receiptNo || col._id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {col.receiptNo}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{col.date}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700">
                        {col.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 font-medium">{col.agentName}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                        {col.mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-emerald-700">
                      ₹ {Number(col.amount).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
