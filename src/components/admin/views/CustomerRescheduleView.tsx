'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  RefreshCw,
  ShieldBan,
  UserCheck,
  Users,
} from 'lucide-react';

interface RescheduleCustomer {
  customerId: string;
  name: string;
  mobile: string;
  sourceAgentId: string;
  sourceAgentName: string;
  sourceAgentStatus: string;
  activeLoansCount: number;
  activeDrdCount: number;
  activeDailySavingsCount: number;
}

interface AgentItem {
  agentId: string;
  name: string;
  branch?: string;
  status: string;
  blockedReason?: string;
}

export default function CustomerRescheduleView() {
  const [blockedAgents, setBlockedAgents] = useState<AgentItem[]>([]);
  const [activeAgents, setActiveAgents] = useState<AgentItem[]>([]);
  const [customers, setCustomers] = useState<RescheduleCustomer[]>([]);
  const [selectedSourceAgent, setSelectedSourceAgent] = useState<string>('');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [toAgentId, setToAgentId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchRescheduleData = async (agentFilter?: string) => {
    setLoading(true);
    try {
      const url = agentFilter
        ? `/api/customer-reschedule?agentId=${encodeURIComponent(agentFilter)}`
        : '/api/customer-reschedule';
      const res = await fetch(url);
      const json = await res.json();
      if (json.success && json.data) {
        setBlockedAgents(json.data.blockedAgents || []);
        setActiveAgents(json.data.activeAgents || []);
        setCustomers(json.data.customers || []);
        if (!toAgentId && json.data.activeAgents?.length > 0) {
          setToAgentId(json.data.activeAgents[0].agentId);
        }
      }
    } catch (err) {
      console.error('Reschedule fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRescheduleData(selectedSourceAgent || undefined);
  }, [selectedSourceAgent]);

  const toggleCustomer = (custId: string) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(custId) ? prev.filter((id) => id !== custId) : [...prev, custId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedCustomerIds.length === customers.length) {
      setSelectedCustomerIds([]);
    } else {
      setSelectedCustomerIds(customers.map((c) => c.customerId));
    }
  };

  const handleTransfer = async () => {
    if (selectedCustomerIds.length === 0 || !toAgentId) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/customer-reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerIds: selectedCustomerIds,
          toAgentId,
        }),
      });
      const json = await res.json();
      if (json.success) {
        setToast(json.message);
        setSelectedCustomerIds([]);
        fetchRescheduleData(selectedSourceAgent || undefined);
        setTimeout(() => setToast(null), 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ArrowRightLeft className="w-6 h-6 text-indigo-600" />
            <span>Customer Reschedule (Agent Transfer)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Transfer customers of Blocked / Resigned agents to Active agents. All remaining collections &amp; future commissions automatically shift to the new agent.
          </p>
        </div>

        <button
          onClick={() => fetchRescheduleData(selectedSourceAgent || undefined)}
          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Blocked Agents Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <ShieldBan className="w-4 h-4 text-rose-600" />
            Blocked / Inactive Agents
          </span>
          <p className="text-2xl font-extrabold text-rose-700 mt-1">{blockedAgents.length}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-600" />
            Customers Pending Reschedule
          </span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{customers.length}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-emerald-600" />
            Available Active Agents
          </span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{activeAgents.length}</p>
        </div>
      </div>

      {/* Filter & Bulk Reassign Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Filter by Blocked / Any Agent
            </label>
            <select
              value={selectedSourceAgent}
              onChange={(e) => setSelectedSourceAgent(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
            >
              <option value="">All Blocked / Inactive Agents ({blockedAgents.length})</option>
              {blockedAgents.map((a) => (
                <option key={a.agentId} value={a.agentId}>
                  [BLOCKED] {a.agentId} — {a.name}
                </option>
              ))}
              {activeAgents.map((a) => (
                <option key={a.agentId} value={a.agentId}>
                  [ACTIVE] {a.agentId} — {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
              Assign Selected ({selectedCustomerIds.length}) to Active Agent
            </label>
            <select
              value={toAgentId}
              onChange={(e) => setToAgentId(e.target.value)}
              className="px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-xl font-bold text-indigo-900 min-w-[220px]"
            >
              {activeAgents.length === 0 ? (
                <option value="">No Active Agents Available</option>
              ) : (
                activeAgents.map((a) => (
                  <option key={a.agentId} value={a.agentId}>
                    {a.agentId} — {a.name} ({a.branch || 'HQ'})
                  </option>
                ))
              )}
            </select>
          </div>

          <button
            type="button"
            disabled={submitting || selectedCustomerIds.length === 0 || !toAgentId}
            onClick={handleTransfer}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-sm transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting
              ? 'Transferring...'
              : `Transfer ${selectedCustomerIds.length} Customer(s)`}
          </button>
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
              <tr>
                <th className="py-3.5 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={customers.length > 0 && selectedCustomerIds.length === customers.length}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-indigo-600 cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Previous / Current Agent</th>
                <th className="py-3.5 px-4">Active Loans</th>
                <th className="py-3.5 px-4">Active DRD</th>
                <th className="py-3.5 px-4">Daily Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Loading customers for reschedule...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No customers found under blocked/inactive agents. You can also select any agent from the dropdown above to transfer their customers.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr
                    key={c.customerId}
                    onClick={() => toggleCustomer(c.customerId)}
                    className="hover:bg-slate-50/70 cursor-pointer"
                  >
                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedCustomerIds.includes(c.customerId)}
                        onChange={() => toggleCustomer(c.customerId)}
                        className="w-4 h-4 accent-indigo-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <strong className="text-slate-900 block">{c.name}</strong>
                      <span className="font-mono text-[11px] text-blue-600">
                        {c.customerId} • {c.mobile}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 block">{c.sourceAgentName}</span>
                      <span className="font-mono text-[10px] text-rose-600">
                        {c.sourceAgentId} ({c.sourceAgentStatus})
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold">{c.activeLoansCount}</td>
                    <td className="py-3.5 px-4 font-bold">{c.activeDrdCount}</td>
                    <td className="py-3.5 px-4 font-bold">{c.activeDailySavingsCount}</td>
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
