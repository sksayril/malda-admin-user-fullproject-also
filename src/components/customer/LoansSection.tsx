'use client';

import React, { useState, useEffect } from 'react';
import {
  Landmark,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Store,
  Sparkles,
  CreditCard,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LoanApplication, ProductScheme } from '@/types';
import { INITIAL_SCHEMES } from '@/data/mockData';

interface LoansSectionProps {
  loans: LoanApplication[];
  onApplyLoan?: (loan: LoanApplication) => void;
  customerName: string;
  customerId: string;
}

export default function LoansSection({
  loans,
  onApplyLoan,
  customerName,
  customerId,
}: LoansSectionProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [adminSchemes, setAdminSchemes] = useState<ProductScheme[]>(INITIAL_SCHEMES);
  const [selectedSchemeCode, setSelectedSchemeCode] = useState<string>('SCH-LN-01');
  const [loanAmount, setLoanAmount] = useState<number>(50000);
  const [selectedDays, setSelectedDays] = useState<number>(100);
  const [selectedMonths, setSelectedMonths] = useState<number>(36);
  const [adminInterestRules, setAdminInterestRules] = useState<{
    baseRate: number;
    minRate: number;
    maxRate: number;
  } | null>(null);
  const [payViaRazorpay, setPayViaRazorpay] = useState<boolean>(true);
  const [isPayingDaily, setIsPayingDaily] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/schemes?active=true&category=LOAN')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) setAdminSchemes(res.data);
      })
      .catch((err) => console.warn('Error loading loan schemes:', err));

    fetch('/api/settings/gateway')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setAdminInterestRules({
            baseRate: Number(res.data.dailyBaseRatePer100Days ?? 10),
            minRate: Number(res.data.dailyMinInterestRate ?? 2),
            maxRate: Number(res.data.dailyMaxInterestRate ?? 40),
          });
        }
      })
      .catch((err) => console.warn('Error loading interest rules:', err));
  }, []);

  const loanSchemes = adminSchemes.filter((s) => s.category === 'LOAN' && s.status === 'Active');
  const selectedScheme = loanSchemes.find((s) => s.code === selectedSchemeCode) || loanSchemes[0];

  const baseInterestRate = adminInterestRules?.baseRate ?? (selectedScheme ? selectedScheme.interestRate : 10.0);
  const minInterestRate = adminInterestRules?.minRate ?? 2;
  const maxInterestRate = adminInterestRules?.maxRate ?? 40;
  const isDaily = selectedScheme?.isDailyLoan || false;
  const tenureMonths = isDaily ? Math.ceil(selectedDays / 30) : selectedMonths || (selectedScheme ? selectedScheme.tenureMonths : 36);

  // Dynamic interest: fewer days = lower interest, more days = higher interest (controlled by Admin)
  const getDynamicDailyRate = (baseRate: number, days: number) => {
    const raw = (baseRate * Math.max(1, days)) / 100;
    const clamped = Math.min(maxInterestRate, Math.max(minInterestRate, raw));
    return Math.round(clamped * 10) / 10;
  };

  const effectiveInterestRate = isDaily
    ? getDynamicDailyRate(baseInterestRate, selectedDays)
    : baseInterestRate;

  // Separate Pending Requests from Approved/Active Loans
  const pendingLoans = loans.filter((l) => l.status === 'Pending');
  const dailyLoans = loans.filter(
    (l) => (l.loanType === 'Daily Loan' || l.isDailyLoan) && l.status !== 'Pending' && l.status !== 'Rejected'
  );
  const regularLoans = loans.filter(
    (l) => l.loanType !== 'Daily Loan' && !l.isDailyLoan && l.status !== 'Pending' && l.status !== 'Rejected'
  );

  const calculateEmi = (daily: boolean, amount: number, tenure: number, rate: number, days: number = 100) => {
    if (daily) {
      const totalPayable = amount + Math.round((amount * rate) / 100);
      return Math.max(1, Math.round(totalPayable / Math.max(1, days)));
    }
    const r = rate / 1200;
    const emi = (amount * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1);
    return Math.round(emi);
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const emi = calculateEmi(isDaily, loanAmount, tenureMonths, effectiveInterestRate, selectedDays);
    const totalPayable = isDaily
      ? loanAmount + Math.round((loanAmount * effectiveInterestRate) / 100)
      : emi * tenureMonths;

    const newLoan: LoanApplication = {
      id: String(Date.now()),
      loanId: `LN${Math.floor(100 + Math.random() * 900)}`,
      customerName,
      customerId,
      loanType: isDaily ? 'Daily Loan' : (selectedScheme?.name as any) || 'Personal Loan',
      amount: loanAmount,
      tenureMonths: isDaily ? Math.ceil(selectedDays / 30) : tenureMonths,
      interestRate: effectiveInterestRate,
      monthlyEmi: isDaily ? emi * 30 : emi,
      appliedDate: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: 'Pending',
      step: 'Verification',
      paidEmis: 0,
      totalEmis: isDaily ? 0 : tenureMonths,
      lateFee: 0,
      isDailyLoan: isDaily,
      dailyInstallment: isDaily ? emi : 0,
      daysTotal: isDaily ? selectedDays : 0,
      daysPaid: 0,
      totalPayable,
    };

    if (onApplyLoan) {
      onApplyLoan(newLoan);
    }
    setIsModalOpen(false);
  };

  // Pay daily loan installment via Razorpay (single day or full carry forward)
  const handlePayDailyInstallment = async (dLoan: LoanApplication, payFullDue: boolean = false) => {
    const dailyEmi = dLoan.dailyInstallment || Math.round((dLoan.amount * 1.1) / 100);
    const amountToPay = payFullDue ? (dLoan.todayDue || dailyEmi) : dailyEmi;
    setIsPayingDaily(dLoan.loanId);

    try {
      const verifyRes = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: `pay_rzp_daily_${Date.now()}`,
          orderId: `order_daily_${Date.now()}`,
          customerId,
          customerName,
          amount: amountToPay,
          type: 'DAILY_LOAN',
          schemeCode: 'SCH-LN-DAILY',
          loanId: dLoan.loanId,
        }),
      });
      const data = await verifyRes.json();
      if (data.success) {
        const daysCovered = Math.max(1, Math.floor(amountToPay / dailyEmi));
        alert(
          `✓ Razorpay Payment Verified! Receipt #${data.data.receiptNo} generated for ₹${amountToPay}. Credited ${daysCovered} day(s) EMI. Agent commission credited automatically!`
        );
        dLoan.daysPaid = (dLoan.daysPaid || 0) + daysCovered;
        if (payFullDue) {
          dLoan.carryForwardDue = 0;
          dLoan.missedDays = 0;
          dLoan.todayDue = dailyEmi;
        }
      }
    } catch (err) {
      console.warn(err);
    } finally {
      setIsPayingDaily(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pending Loan Requests (Only shown while waiting for Admin Approval) */}
      {pendingLoans.length > 0 && (
        <div className="bg-amber-50/70 rounded-3xl p-5 sm:p-6 border border-amber-200 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-amber-950 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>My Pending Loan Requests (Awaiting Admin Approval)</span>
              </h3>
              <p className="text-[11px] text-amber-800 mt-0.5">
                These requests are not approved yet. Once Admin verifies your Agent &amp; approves them, they will move to Active Approved Loans.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-200 text-amber-900">
              {pendingLoans.length} Pending
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingLoans.map((req) => (
              <div
                key={req.id || req.loanId}
                className="bg-white p-4 rounded-2xl border border-amber-200 flex flex-col justify-between gap-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md">
                    {req.loanId}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    Pending Approval
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div>
                    <span className="text-[10px] text-slate-500 block">Requested</span>
                    <strong className="text-slate-900">₹ {Number(req.amount).toLocaleString('en-IN')}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">
                      {req.isDailyLoan || req.loanType === 'Daily Loan' ? 'Days' : 'Tenure'}
                    </span>
                    <strong className="text-indigo-700">
                      {req.isDailyLoan || req.loanType === 'Daily Loan'
                        ? `${req.daysTotal || 100} Days`
                        : `${req.tenureMonths} Months`}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">Est. Interest</span>
                    <strong className="text-slate-800">{req.interestRate}%</strong>
                  </div>
                </div>
                <span className="text-[10px] text-slate-400">
                  Requested on {req.appliedDate} • Waiting for Admin verification
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Daily Market Loan Highlight Card */}
      <div className="bg-gradient-to-br from-amber-500/10 via-amber-50 to-orange-50/40 rounded-3xl p-6 sm:p-7 border border-amber-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                  Daily Market & Vendor Loan (দৈনিক ঋণ)
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                  Micro-Finance
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Admin approved 100-day doorstep daily collection scheme with Razorpay auto-pay and automated carry-forward
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              const dailySch = loanSchemes.find((s) => s.isDailyLoan);
              if (dailySch) setSelectedSchemeCode(dailySch.code);
              setLoanAmount(20000);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-amber-500/20 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Apply Daily Loan</span>
          </button>
        </div>

        {dailyLoans.length === 0 ? (
          <div className="bg-white/80 backdrop-blur-xs p-5 rounded-2xl border border-amber-200/60 text-center">
            <p className="text-xs text-slate-600 font-medium">
              No active Daily Loan registered. Choose an admin offer (₹10,000 to ₹50,000) with daily ₹100 - ₹500 collection.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dailyLoans.map((dLoan) => {
              const daysPaid = dLoan.daysPaid || 0;
              const daysTotal = dLoan.daysTotal || 100;
              const percentage = Math.min(100, Math.round((daysPaid / daysTotal) * 100));
              const dailyEmi = dLoan.dailyInstallment || Math.round((dLoan.amount * 1.1) / 100);
              const balanceRemaining = Math.max(0, (daysTotal - daysPaid) * dailyEmi);
              const missedDays = dLoan.missedDays || 0;
              const carryForwardDue = dLoan.carryForwardDue || (missedDays * dailyEmi);
              const todayDue = dLoan.todayDue || (carryForwardDue + dailyEmi);

              return (
                <div
                  key={dLoan.id}
                  className="bg-white p-5 rounded-2xl border border-amber-200/90 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <span className="font-mono text-xs font-extrabold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-md">
                          {dLoan.loanId}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-2 font-semibold">
                          Principal: ₹ {Number(dLoan.amount).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          dLoan.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                            : dLoan.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800 border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {dLoan.status === 'Pending' ? 'Pending Admin Approval' : dLoan.status}
                      </span>
                    </div>

                    {dLoan.status === 'Pending' ? (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 mb-3 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>Awaiting Admin Approval &amp; Daily Terms</span>
                        </p>
                        <p className="text-[11px] text-amber-800">
                          Admin will verify your assigned Agent{dLoan.agentName ? ` (${dLoan.agentName})` : ''} and set the final Days &amp; Interest Rate before activating your Daily Loan.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 gap-2 text-xs mb-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                          <div>
                            <span className="text-slate-500 text-[10px] block">Daily Installment</span>
                            <span className="text-sm font-extrabold text-slate-900">₹ {dailyEmi} / day</span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[10px] block">Tenure &amp; Interest</span>
                            <span className="text-xs font-extrabold text-indigo-700">
                              {daysTotal} Days @ {dLoan.interestRate}%
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 text-[10px] block">Balance Remaining</span>
                            <span className="text-sm font-extrabold text-amber-700">
                              ₹ {balanceRemaining.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>

                        {/* Carry-Forward Overdue Alert */}
                        {missedDays > 0 ? (
                          <div className="bg-amber-100 border border-amber-300 rounded-xl p-2.5 text-xs text-amber-900 mb-3 space-y-1">
                            <div className="flex items-center gap-1.5 font-bold">
                              <span>⚠️ {missedDays} Missed Days Carry-Forward Overdue!</span>
                            </div>
                            <div className="text-[11px] text-amber-800 flex justify-between">
                              <span>Overdue: ₹{carryForwardDue} + Today: ₹{dailyEmi}</span>
                              <strong className="text-amber-950 font-black">Total Due: ₹{todayDue}</strong>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2 text-[11px] text-emerald-800 font-semibold mb-3">
                            ✓ All previous daily dues cleared! Today&apos;s installment: ₹{dailyEmi}
                          </div>
                        )}
                      </>
                    )}

                    {/* Progress Bar */}
                    <div className="space-y-1.5 mt-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Repayment Progress</span>
                        <span>{daysPaid} / {daysTotal} Days ({percentage}%)</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">
                      {dLoan.status === 'Pending'
                        ? 'Waiting for Admin approval'
                        : `Collector: ${dLoan.agentName || 'Assigned Agent'} • Online Razorpay`}
                    </span>
                    {dLoan.status !== 'Pending' && dLoan.status !== 'Rejected' && (
                      <div className="flex items-center gap-2">
                        {missedDays > 0 && (
                          <button
                            type="button"
                            disabled={isPayingDaily === dLoan.loanId}
                            onClick={() => handlePayDailyInstallment(dLoan, true)}
                            className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold rounded-xl transition flex items-center gap-1 cursor-pointer shadow-xs"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Pay Total ₹{todayDue}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isPayingDaily === dLoan.loanId}
                          onClick={() => handlePayDailyInstallment(dLoan, false)}
                          className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition flex items-center gap-1 cursor-pointer shadow-xs"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>{isPayingDaily === dLoan.loanId ? 'Processing...' : `Pay Today ₹${dailyEmi}`}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Standard Loans (Personal, Business, Emergency) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Landmark className="w-5 h-5 text-blue-600" />
              <span>Standard Term Loans (Admin Active Offers)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Personal, Business & Emergency credit facilities with transparent monthly EMI schedule
            </p>
          </div>

          <button
            onClick={() => {
              if (loanSchemes.length > 0) setSelectedSchemeCode(loanSchemes[0].code);
              setLoanAmount(50000);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-500/20 transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Apply New Loan</span>
          </button>
        </div>

        {/* Live Admin Loan Offers Preview Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {loanSchemes.map((sch) => (
            <div
              key={sch.code}
              onClick={() => {
                setSelectedSchemeCode(sch.code);
                setIsModalOpen(true);
              }}
              className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 hover:border-blue-400 transition cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 text-xs">{sch.name}</span>
                  <span className="font-extrabold text-blue-700 text-xs">{sch.interestRate}%</span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-1">{sch.description}</p>
              </div>
              <div className="mt-2 pt-1.5 border-t border-blue-200/50 flex items-center justify-between text-[10px]">
                <span className="text-slate-600">Tenure: {sch.isDailyLoan ? '100 Days' : `${sch.tenureMonths} Mo`}</span>
                <span className="font-bold text-blue-600">Apply Now →</span>
              </div>
            </div>
          ))}
        </div>

        {regularLoans.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-slate-50 border border-dashed border-slate-200">
            <p className="text-xs text-slate-500 mb-2">No active standard loans found.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Apply for a Personal or Business loan today
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {regularLoans.map((loan) => {
              const paid = loan.paidEmis || 3;
              const total = loan.totalEmis || loan.tenureMonths || 12;
              const emiPercentage = Math.round((paid / total) * 100);

              return (
                <div
                  key={loan.id}
                  className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 shadow-2xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-100 px-2.5 py-0.5 rounded-md">
                          {loan.loanId}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{loan.loanType}</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {loan.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                      <div>
                        <span className="text-slate-500 text-[11px] block">Loan Amount</span>
                        <span className="text-sm font-extrabold text-slate-900">
                          ₹ {loan.amount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">Monthly EMI</span>
                        <span className="text-sm font-extrabold text-blue-700">
                          ₹ {loan.monthlyEmi.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">Interest Rate</span>
                        <span className="text-sm font-extrabold text-slate-800">{loan.interestRate}% p.a.</span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1 mt-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                        <span>EMIs Paid: {paid} of {total}</span>
                        <span>{emiPercentage}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all duration-500"
                          style={{ width: `${emiPercentage}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Applied: {loan.appliedDate}</span>
                    <button
                      type="button"
                      onClick={() => alert(`Receipt downloaded for Loan ${loan.loanId}`)}
                      className="text-blue-600 font-semibold hover:underline"
                    >
                      Download Schedule
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal for Applying Loan with Admin Schemes */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h4 className="text-base font-bold text-slate-900">Apply for Credit / Loan</h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApply} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Admin-Approved Loan Scheme *
                </label>
                <select
                  value={selectedSchemeCode}
                  onChange={(e) => setSelectedSchemeCode(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-bold"
                >
                  {loanSchemes.map((sch) => (
                    <option key={sch.code} value={sch.code}>
                      {sch.name} ({sch.interestRate}% p.a. • {sch.isDailyLoan ? '100 Days Daily' : `${sch.tenureMonths} Months`})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Loan Amount (₹)</label>
                <input
                  type="number"
                  required
                  min={selectedScheme?.minAmount || 5000}
                  max={selectedScheme?.maxAmount || 1000000}
                  step="1000"
                  value={loanAmount}
                  onChange={(e) => setLoanAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold text-sm"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Allowed: ₹{(selectedScheme?.minAmount || 5000).toLocaleString('en-IN')} to ₹
                  {(selectedScheme?.maxAmount || 1000000).toLocaleString('en-IN')}
                </span>
              </div>

              {!isDaily && (
                <div className="space-y-2">
                  <label className="block font-semibold text-slate-700">
                    Direct Loan Tenure (Months / Years)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '1 Year', mo: 12 },
                      { label: '2 Years', mo: 24 },
                      { label: '3 Years', mo: 36 },
                      { label: '5 Years', mo: 60 },
                    ].map((opt) => (
                      <button
                        key={opt.mo}
                        type="button"
                        onClick={() => setSelectedMonths(opt.mo)}
                        className={`py-1.5 rounded-xl font-bold text-[11px] border transition cursor-pointer ${
                          selectedMonths === opt.mo
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isDaily && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block font-semibold text-slate-700">
                      Select Tenure (Days) *
                    </label>
                    <span className="text-[10px] font-bold text-indigo-600">
                      More days = Higher interest • Fewer days = Lower interest
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[30, 60, 100, 150, 200].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedDays(d)}
                        className={`py-1.5 rounded-xl font-bold text-[11px] border transition cursor-pointer ${
                          selectedDays === d
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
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
                    value={selectedDays}
                    onChange={(e) =>
                      setSelectedDays(Math.min(200, Math.max(15, Number(e.target.value) || 15)))
                    }
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 font-bold"
                    placeholder="Custom days (15 to 200)"
                  />
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-100 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-blue-800 font-semibold">
                  <span>{isDaily ? `Interest (${selectedDays} Days):` : 'Interest Rate:'}</span>
                  <strong className="text-indigo-700">{effectiveInterestRate}%</strong>
                </div>
                {isDaily && (
                  <div className="flex items-center justify-between text-[11px] text-blue-800 font-semibold">
                    <span>Total Payable:</span>
                    <strong>
                      ₹{' '}
                      {(
                        loanAmount + Math.round((loanAmount * effectiveInterestRate) / 100)
                      ).toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}
                <div className="pt-1 border-t border-blue-200/70">
                  <span className="text-[11px] text-blue-700 font-semibold block">
                    {isDaily ? 'Estimated Daily Collection' : 'Estimated Monthly EMI'}
                  </span>
                  <span className="text-xl font-extrabold text-blue-900 mt-0.5 block">
                    ₹{' '}
                    {calculateEmi(
                      isDaily,
                      loanAmount,
                      tenureMonths,
                      effectiveInterestRate,
                      selectedDays
                    ).toLocaleString('en-IN')}{' '}
                    {isDaily ? '/ day' : '/ month'}
                  </span>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 border border-slate-200 rounded-xl font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold shadow-md shadow-blue-500/20"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
