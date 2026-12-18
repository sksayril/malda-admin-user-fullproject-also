'use client';

import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Users,
  CheckCircle2,
  XCircle,
  X,
  MapPin,
  Eye,
  EyeOff,
  Wallet,
  Tag,
  KeyRound,
  Award,
  RefreshCw,
  AlertTriangle,
  ShieldBan,
  ShieldCheck,
} from 'lucide-react';
import { Agent } from '@/types';

interface AgentsViewProps {
  agents: Agent[];
  onAddAgent: (agent: Agent) => void;
  onToggleStatus: (id: string) => void;
  onViewLocation: (agentId: string) => void;
}

export default function AgentsView({
  agents,
  onAddAgent,
  onToggleStatus,
  onViewLocation,
}: AgentsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'directory' | 'bonus'>('directory');
  const [bonusRows, setBonusRows] = useState<any[]>([]);
  const [bonusLoading, setBonusLoading] = useState(false);
  const [bonusToast, setBonusToast] = useState<string | null>(null);
  const [loanIncentiveConfig, setLoanIncentiveConfig] = useState({
    loanIncentivePer50k: 1500,
    drdLoan200DayIncentivePer50k: 2500,
    drdLoan30DayIncentivePer50k: 1000,
    directLoanIncentivePer50k: 2000,
  });
  const [customLoanIncentives, setCustomLoanIncentives] = useState<Record<string, number>>({});
  const [savingIncentiveConfig, setSavingIncentiveConfig] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Warning & Block Modal State
  const [warnTarget, setWarnTarget] = useState<Agent | null>(null);
  const [warnMessage, setWarnMessage] = useState('Daily collection target missed. Please complete collections.');
  const [warnSubmitting, setWarnSubmitting] = useState(false);

  const handleSendWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warnTarget) return;
    setWarnSubmitting(true);
    try {
      const res = await fetch('/api/agents/warning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: warnTarget.agentId,
          message: warnMessage,
          issuedBy: 'Admin',
        }),
      });
      const json = await res.json();
      if (json.success) {
        setBonusToast(json.message);
        setWarnTarget(null);
        setTimeout(() => window.location.reload(), 1200);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setWarnSubmitting(false);
    }
  };

  const handleBlockUnblock = async (agentId: string, action: 'block' | 'unblock') => {
    try {
      const res = await fetch('/api/agents/warning', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, action }),
      });
      const json = await res.json();
      if (json.success) {
        setBonusToast(json.message);
        setTimeout(() => window.location.reload(), 1000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAgentBonuses = async () => {
    setBonusLoading(true);
    try {
      const res = await fetch('/api/agent-bonus');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setBonusRows(json.data);
        if (json.data[0]?.incentiveSettings) {
          setLoanIncentiveConfig(json.data[0].incentiveSettings);
        }
      }
    } catch (err) {
      console.error('Failed to fetch agent bonuses:', err);
    } finally {
      setBonusLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'bonus') {
      fetchAgentBonuses();
    }
  }, [activeTab]);

  const handleCreditBonus = async (
    agentId: string,
    amount: number,
    creditType: 'SAVINGS_BONUS' | 'LOAN_INCENTIVE' = 'SAVINGS_BONUS'
  ) => {
    try {
      const res = await fetch('/api/agent-bonus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, amount, creditType }),
      });
      const json = await res.json();
      if (json.success) {
        setBonusToast(json.message);
        fetchAgentBonuses();
        setTimeout(() => setBonusToast(null), 4000);
      } else {
        setBonusToast(json.message || 'Could not credit bonus');
        setTimeout(() => setBonusToast(null), 4000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveLoanIncentiveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingIncentiveConfig(true);
    try {
      const res = await fetch('/api/settings/gateway', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loanIncentiveConfig),
      });
      const json = await res.json();
      if (json.success) {
        setBonusToast('✓ Admin Loan Incentive settings saved!');
        fetchAgentBonuses();
        setTimeout(() => setBonusToast(null), 4000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSavingIncentiveConfig(false);
    }
  };
  const [revealedPasswords, setRevealedPasswords] = useState<{ [id: string]: boolean }>({});

  const [formData, setFormData] = useState<Partial<Agent>>({
    agentId: `AGT00${agents.length + 1}`,
    name: '',
    mobile: '',
    email: '',
    password: 'agent123',
    branch: 'Kolkata HQ',
    status: 'Active',
  });

  const togglePasswordReveal = (id: string) => {
    setRevealedPasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filtered = agents.filter(
    (a) =>
      a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.agentId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.branch.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.referralCode?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.mobile.includes(searchTerm)
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.mobile) return;

    const cleanMob = formData.mobile.replace(/\D/g, '').slice(-10);
    onAddAgent({
      id: String(Date.now()),
      agentId: formData.agentId || `AGT00${agents.length + 1}`,
      name: formData.name,
      mobile: cleanMob,
      email: formData.email || `${formData.name.toLowerCase().replace(/\s+/g, '')}.agent@multicredit.com`,
      password: formData.password || 'agent123',
      branch: formData.branch || 'Kolkata HQ',
      status: 'Active',
      referralCode: `AGT-${cleanMob.slice(-4) || '3601'}`,
      sponsorReferralCode: formData.sponsorReferralCode || '',
      sponsorAgentId: formData.sponsorAgentId || '',
      directAgentsCount: 0,
      totalTeamCount: 0,
      walletBalance: 0,
      bonusWalletBalance: 0,
      totalCommission: 0,
      totalDirectCustomers: 0,
      online: true,
      lastActive: 'Just now',
      totalCollection: '₹ 0',
      transactions: 0,
      target: '₹ 1,00,000',
      achievementRate: 0,
    });

    setIsModalOpen(false);
    setFormData({
      agentId: `AGT00${agents.length + 2}`,
      name: '',
      mobile: '',
      email: '',
      password: 'agent123',
      branch: 'Kolkata HQ',
      status: 'Active',
      sponsorReferralCode: '',
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Header & Add Agent Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            All Agents & Advisors
          </h1>
          <p className="text-xs text-slate-500">
            Field collectors, referral codes, wallet balances, commissions and admin password audit
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-500/20 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Agent</span>
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab('directory')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'directory'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Agent Directory ({agents.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('bonus')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'bonus'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Daily ₹50k+ Extra Bonus Tracker</span>
        </button>
      </div>

      {bonusToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
          {bonusToast}
        </div>
      )}

      {activeTab === 'bonus' ? (
        <div className="space-y-4">
          {/* Admin Loan Incentive Configurator (Not Fixed — Admin Decides) */}
          <form
            onSubmit={handleSaveLoanIncentiveConfig}
            className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-2xs space-y-3 text-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Admin Loan Collection Incentive Rules (DRD Loan &amp; Direct Loan)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Unlike DRD/FD/RD (fixed ₹2,000/₹50k), Loan collection incentives are decided by Admin based on repayment tenure (e.g. 200d higher, 30d lower) or area.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingIncentiveConfig}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer self-start sm:self-auto"
              >
                {savingIncentiveConfig ? 'Saving...' : 'Save Loan Incentive Rules'}
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-600 mb-1">30-Day DRD Loan (₹/50k)</label>
                <input
                  type="number"
                  min={0}
                  value={loanIncentiveConfig.drdLoan30DayIncentivePer50k}
                  onChange={(e) =>
                    setLoanIncentiveConfig((p) => ({ ...p, drdLoan30DayIncentivePer50k: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">200-Day DRD Loan (₹/50k)</label>
                <input
                  type="number"
                  min={0}
                  value={loanIncentiveConfig.drdLoan200DayIncentivePer50k}
                  onChange={(e) =>
                    setLoanIncentiveConfig((p) => ({ ...p, drdLoan200DayIncentivePer50k: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Direct Loan 3–5 Yr (₹/50k)</label>
                <input
                  type="number"
                  min={0}
                  value={loanIncentiveConfig.directLoanIncentivePer50k}
                  onChange={(e) =>
                    setLoanIncentiveConfig((p) => ({ ...p, directLoanIncentivePer50k: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Default Loan Rate (₹/50k)</label>
                <input
                  type="number"
                  min={0}
                  value={loanIncentiveConfig.loanIncentivePer50k}
                  onChange={(e) =>
                    setLoanIncentiveConfig((p) => ({ ...p, loanIncentivePer50k: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>
            </div>
          </form>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/50">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Per-Agent Monthly Bonus &amp; Loan Incentive Tracker
              </h3>
              <p className="text-[11px] text-slate-600">
                Savings (DRD/FD/RD): ₹2,000/month per ₹50k daily • Loans (DRD Loan &amp; Direct Loan): Admin-decided incentive per ₹50k daily
              </p>
            </div>
            <button
              onClick={fetchAgentBonuses}
              className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${bonusLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-3.5 px-4">Agent</th>
                  <th className="py-3.5 px-4">DRD/FD/RD Today</th>
                  <th className="py-3.5 px-4">Savings Streak</th>
                  <th className="py-3.5 px-4">Loan Col Today</th>
                  <th className="py-3.5 px-4">Loan Incentive (Admin)</th>
                  <th className="py-3.5 px-4">Bonus Wallet</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bonusLoading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Evaluating daily streaks for all agents...
                    </td>
                  </tr>
                ) : bonusRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No agents found in database.
                    </td>
                  </tr>
                ) : (
                  bonusRows.map((row) => {
                    const loanCustomAmt =
                      customLoanIncentives[row.agentId] ?? row.projectedLoanIncentive ?? 0;
                    return (
                      <tr key={row.agentId} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <strong className="text-slate-900 block">{row.name}</strong>
                          <span className="font-mono text-[11px] text-indigo-600">{row.agentId}</span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          ₹ {Number(row.todayEligibleCollection || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold block">
                            {row.daysQualifiedCount}/{row.daysEvaluated} days
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              row.isQualified ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {row.isQualified
                              ? `Qualified: ₹${row.projectedMonthlyBonus}`
                              : 'Disqualified (₹0)'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-slate-900 block">
                            ₹ {Number(row.todayLoanCollection || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {row.loanDaysQualifiedCount}/{row.daysEvaluated}d (₹50k+)
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <input
                            type="number"
                            min={0}
                            value={loanCustomAmt}
                            onChange={(e) =>
                              setCustomLoanIncentives((prev) => ({
                                ...prev,
                                [row.agentId]: Number(e.target.value),
                              }))
                            }
                            className="w-24 px-2 py-1 bg-indigo-50 border border-indigo-200 rounded-lg font-bold text-indigo-900"
                          />
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-amber-700">
                          ₹ {Number(row.bonusWalletBalance || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={!row.isQualified || row.projectedMonthlyBonus <= 0}
                              onClick={() =>
                                handleCreditBonus(row.agentId, row.projectedMonthlyBonus, 'SAVINGS_BONUS')
                              }
                              className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-40"
                            >
                              +Savings Bonus
                            </button>
                            <button
                              type="button"
                              disabled={loanCustomAmt <= 0}
                              onClick={() =>
                                handleCreditBonus(row.agentId, loanCustomAmt, 'LOAN_INCENTIVE')
                              }
                              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold cursor-pointer disabled:opacity-40"
                            >
                              +Loan Incentive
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
        </div>
      ) : (
        <>
          {/* Search & Stats Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by agent name, ID, referral code, or mobile..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <span className="text-xs text-slate-400 font-medium hidden sm:inline">
          Total {agents.length} Registered Agents
        </span>
      </div>

      {/* Agents Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-700 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="py-3.5 px-4">Agent ID</th>
                <th className="py-3.5 px-4">Name</th>
                <th className="py-3.5 px-4">Referral Code</th>
                <th className="py-3.5 px-4">Mobile</th>
                <th className="py-3.5 px-4">Password (Admin View)</th>
                <th className="py-3.5 px-4">Wallet Bal</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filtered.map((agent) => {
                const isPasswordShown = revealedPasswords[agent.id];
                const agentPassword = agent.password || 'agent123';
                const refCode = agent.referralCode || `AGT-${agent.mobile.slice(-4)}`;
                const wallet = Number(agent.walletBalance) || 0;

                return (
                  <tr key={agent.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-bold text-indigo-600">{agent.agentId}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-[11px]">
                        {agent.name.charAt(0)}
                      </div>
                      <div>
                        <span className="block leading-tight">{agent.name}</span>
                        <span className="text-[10px] text-slate-400 font-normal">{agent.branch}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-700 bg-indigo-50/30">
                      {refCode}
                    </td>

                    <td className="py-3.5 px-4 text-slate-700">{agent.mobile}</td>

                    {/* Admin Original Password Viewer */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-mono">
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-900 font-bold text-[11px]">
                          {isPasswordShown ? agentPassword : '••••••••'}
                        </span>
                        <button
                          type="button"
                          onClick={() => togglePasswordReveal(agent.id)}
                          className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition cursor-pointer"
                          title={isPasswordShown ? 'Hide Password' : 'View Original Password'}
                        >
                          {isPasswordShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-extrabold text-emerald-700">
                      ₹ {wallet.toLocaleString('en-IN')}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            agent.status === 'Blocked' || agent.isBlocked
                              ? 'bg-rose-100 text-rose-700 border border-rose-300'
                              : agent.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {agent.status === 'Active' && !agent.isBlocked ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {agent.isBlocked ? 'Blocked' : agent.status}
                        </span>
                        {(agent.warningCount || 0) > 0 && (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            ⚠ Warn {agent.warningCount}/3
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setWarnTarget(agent)}
                          className="px-2 py-1 text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="Send Warning (3rd warning auto-blocks)"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>Warn</span>
                        </button>
                        {agent.status === 'Blocked' || agent.isBlocked ? (
                          <button
                            onClick={() => handleBlockUnblock(agent.agentId, 'unblock')}
                            className="px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg flex items-center gap-1 transition cursor-pointer"
                            title="Unblock Agent ID"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>Unblock</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBlockUnblock(agent.agentId, 'block')}
                            className="px-2 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg flex items-center gap-1 transition cursor-pointer"
                            title="Block Agent ID"
                          >
                            <ShieldBan className="w-3 h-3" />
                            <span>Block</span>
                          </button>
                        )}
                        <button
                          onClick={() => onViewLocation(agent.agentId)}
                          className="px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 rounded-lg flex items-center gap-1 transition cursor-pointer"
                          title="View Live Location"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Map</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Showing 1 to {filtered.length} of {agents.length} entries</span>
          <div className="flex items-center gap-1">
            <button className="px-2.5 py-1 rounded-md bg-indigo-600 text-white font-bold">1</button>
          </div>
        </div>
      </div>
      </>
      )}

      {/* Add Agent Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-xl max-w-md w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>Register New Agent</span>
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
                <label className="block font-semibold text-slate-700 mb-1">Agent ID</label>
                <input
                  type="text"
                  required
                  value={formData.agentId}
                  onChange={(e) => setFormData({ ...formData, agentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Agent Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Salim Ansari"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="9876543210"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Agent Password</label>
                  <input
                    type="text"
                    placeholder="agent123"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Sponsor Referral Code (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. AGT-3601 (Upline Sponsor)"
                  value={formData.sponsorReferralCode || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, sponsorReferralCode: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/50 uppercase font-mono text-xs font-bold text-indigo-900"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Connects this agent to upline's 14-level unilevel tree.
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assigned Branch</label>
                <select
                  value={formData.branch}
                  onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Kolkata HQ">Main Branch (Kolkata HQ)</option>
                  <option value="Bardhaman">Bardhaman Branch</option>
                  <option value="Durgapur">Durgapur Branch</option>
                  <option value="Asansol">Asansol Branch</option>
                  <option value="Siliguri">Siliguri Branch</option>
                </select>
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
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-sm"
                >
                  Save Agent
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Send Warning Modal */}
      {warnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <span>Issue Warning to {warnTarget.name}</span>
              </h3>
              <button
                onClick={() => setWarnTarget(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSendWarning} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                Current Warnings: <strong>{warnTarget.warningCount || 0} / 3</strong>.{' '}
                {(warnTarget.warningCount || 0) >= 2
                  ? '⚠ Sending this warning (3rd) will AUTO-BLOCK this Agent ID!'
                  : 'After 2 warnings, the 3rd warning will automatically block this Agent ID.'}
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Warning Message</label>
                <textarea
                  required
                  rows={3}
                  value={warnMessage}
                  onChange={(e) => setWarnMessage(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWarnTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={warnSubmitting}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  {warnSubmitting ? 'Sending...' : 'Send Warning'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
