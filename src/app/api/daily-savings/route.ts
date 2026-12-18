import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import {
  Agent,
  Collection,
  Customer,
  DailySavingsAccount,
  PaymentTransactionModel,
} from '@/models';
import { calculateDailySavings, DAILY_SAVINGS_DAYS } from '@/lib/dailySavings';
import { distributeUnilevelCommission } from '@/lib/mlmService';

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildSummary(accounts: any[], todayStr: string) {
  const active = accounts.filter((a) => a.status === 'Active');
  const pending = accounts.filter((a) => a.status === 'Pending');
  const dailyTarget = active.reduce((s, a) => s + (Number(a.dailyDeposit) || 0), 0);
  const totalDeposited = accounts.reduce((s, a) => s + (Number(a.totalDeposited) || 0), 0);
  const totalMaturity = active.reduce((s, a) => s + (Number(a.maturityAmount) || 0), 0);
  const depositedTodayCount = active.filter((a) => a.lastDepositDate === todayStr).length;

  return {
    totalAccounts: accounts.length,
    activeCount: active.length,
    pendingCount: pending.length,
    dailyTarget,
    totalDeposited,
    totalMaturity,
    depositedTodayCount,
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const customerId = searchParams.get('customerId');
    const agentId = searchParams.get('agentId');
    const status = searchParams.get('status');
    const search = searchParams.get('search')?.trim();

    const todayStr = formatDate(new Date());
    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({
        success: true,
        data: [],
        summary: buildSummary([], todayStr),
      });
    }

    const query: any = {};
    if (customerId) query.customerId = customerId;
    if (agentId) query.agentId = agentId;
    if (status && status !== 'All') query.status = status;
    if (search) {
      query.$or = [
        { accountId: { $regex: search, $options: 'i' } },
        { customerId: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { agentId: { $regex: search, $options: 'i' } },
      ];
    }

    const raw = await DailySavingsAccount.find(query).sort({ createdAt: -1 }).lean();
    const enriched = raw.map((item: any) => ({
      ...item,
      depositedToday: item.lastDepositDate === todayStr,
    }));

    return NextResponse.json({
      success: true,
      data: enriched,
      summary: buildSummary(enriched, todayStr),
    });
  } catch (err: any) {
    console.error('DailySavings GET error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to fetch daily savings accounts' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      customerId,
      customerName,
      customerMobile = '',
      agentId = '',
      agentName = '',
      dailyDeposit,
      totalDays = DAILY_SAVINGS_DAYS,
      createdBy = 'Admin',
      status,
      notes = '',
    } = body;

    if (!customerId || !dailyDeposit) {
      return NextResponse.json(
        { success: false, message: 'customerId and dailyDeposit are required' },
        { status: 400 }
      );
    }

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    // Resolve customer & agent
    const custDoc: any = await Customer.findOne({ customerId }).lean();
    const resolvedCustName = customerName || custDoc?.name || 'Valued Member';
    const resolvedCustMobile = customerMobile || custDoc?.mobile || '';

    let resolvedAgentId = agentId || custDoc?.agentId || '';
    let resolvedAgentName = agentName || '';
    if (resolvedAgentId && !resolvedAgentName) {
      const agentDoc: any = await Agent.findOne({ agentId: resolvedAgentId }).lean();
      resolvedAgentName = agentDoc?.name || 'Assigned Collector';
    } else if (!resolvedAgentId && custDoc?.referralCode) {
      const agentDoc: any = await Agent.findOne({ referralCode: custDoc.referralCode }).lean();
      if (agentDoc) {
        resolvedAgentId = agentDoc.agentId;
        resolvedAgentName = agentDoc.name;
      }
    }

    const calc = calculateDailySavings(Number(dailyDeposit), Number(totalDays));
    const start = new Date();
    const maturity = new Date(start.getTime() + calc.totalDays * 24 * 60 * 60 * 1000);

    const accountId = `DSS-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 90)}`;
    const resolvedStatus = status || (createdBy === 'Customer' ? 'Pending' : 'Active');

    const created = await DailySavingsAccount.create({
      accountId,
      customerId,
      customerName: resolvedCustName,
      customerMobile: resolvedCustMobile,
      agentId: resolvedAgentId,
      agentName: resolvedAgentName,
      dailyDeposit: calc.dailyDeposit,
      totalDays: calc.totalDays,
      daysPaid: 0,
      totalDepositTarget: calc.totalDeposit,
      estimatedInterest: calc.estimatedInterest,
      maturityAmount: calc.maturityAmount,
      totalDeposited: 0,
      startDate: formatDate(start),
      maturityDate: formatDate(maturity),
      status: resolvedStatus,
      createdBy,
      notes,
    });

    return NextResponse.json({
      success: true,
      message:
        resolvedStatus === 'Pending'
          ? `Daily Savings request (${accountId} @ ₹${calc.dailyDeposit}/day) sent for Admin approval!`
          : `Daily Savings account ${accountId} activated (₹${calc.dailyDeposit}/day for ${calc.totalDays} days)!`,
      data: created,
    });
  } catch (err: any) {
    console.error('DailySavings POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to create daily savings account' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { action = 'deposit' } = body;

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    if (action === 'deposit') {
      const {
        accountId,
        customerId,
        amount,
        paymentMode = 'Cash',
        agentId,
        agentName,
        remarks = '',
      } = body;

      const numAmount = Number(amount);
      if ((!accountId && !customerId) || !numAmount || numAmount <= 0) {
        return NextResponse.json(
          { success: false, message: 'accountId or customerId and positive amount are required' },
          { status: 400 }
        );
      }

      const acc: any = accountId
        ? await DailySavingsAccount.findOne({ accountId })
        : await DailySavingsAccount.findOne({ customerId, status: 'Active' }).sort({ createdAt: -1 });

      if (!acc) {
        return NextResponse.json(
          { success: false, message: 'No active Daily Savings account found' },
          { status: 404 }
        );
      }

      const todayStr = formatDate(new Date());
      const receiptNo = `DSS-RC-${Math.floor(10000 + Math.random() * 90000)}`;
      const daysCovered = Math.max(1, Math.round(numAmount / Math.max(1, Number(acc.dailyDeposit))));

      acc.totalDeposited = (Number(acc.totalDeposited) || 0) + numAmount;
      acc.daysPaid = (Number(acc.daysPaid) || 0) + daysCovered;
      acc.lastDepositDate = todayStr;
      if (acc.daysPaid >= acc.totalDays || acc.totalDeposited >= acc.totalDepositTarget) {
        acc.status = 'Matured';
      }
      await acc.save();

      const resolvedAgentId = agentId || acc.agentId || '';
      const resolvedAgentName = agentName || acc.agentName || 'Assigned Collector';
      const normalizedColMode =
        paymentMode === 'Bank Transfer' ? 'Bank' : paymentMode;
      const normalizedTxnMode =
        paymentMode === 'Bank' ? 'Bank Transfer' : paymentMode;

      const collectionRecord = await Collection.create({
        receiptNo,
        customerName: acc.customerName,
        customerId: acc.customerId,
        agentName: resolvedAgentName,
        agentId: resolvedAgentId,
        loanId: acc.accountId,
        type: 'DRD',
        amount: numAmount,
        mode: normalizedColMode,
        daysPaidCount: daysCovered,
        date: todayStr,
      });

      const directCommission = Math.round(numAmount * 0.025);
      if (resolvedAgentId) {
        const collectingAgent: any = await Agent.findOne({ agentId: resolvedAgentId });
        if (collectingAgent) {
          collectingAgent.walletBalance = (Number(collectingAgent.walletBalance) || 0) + directCommission;
          collectingAgent.totalCommission = (Number(collectingAgent.totalCommission) || 0) + directCommission;
          collectingAgent.transactions = (collectingAgent.transactions || 0) + 1;
          await collectingAgent.save();

          distributeUnilevelCommission({
            fromAgentId: collectingAgent.agentId,
            fromAgentName: collectingAgent.name,
            eventType: 'DEPOSIT',
            sourceAmount: numAmount,
            notes: `Daily Savings Deposit ${acc.accountId} (${acc.customerName}) via ${paymentMode}`,
            maxLevels: 14,
          }).catch((e) => console.warn('DailySavings MLM warning:', e));
        }
      }

      await PaymentTransactionModel.create({
        transactionId: `TXN-DSS-${Date.now()}`,
        userId: acc.customerId,
        agentId: resolvedAgentId,
        userType: 'Both',
        userName: acc.customerName,
        agentName: resolvedAgentName,
        type: 'Daily Savings Scheme Deposit (365d)',
        category: 'DEPOSIT',
        flow: 'CREDIT',
        amount: numAmount,
        paymentMode: normalizedTxnMode,
        status: 'Success',
        referenceAccount: acc.accountId,
        receiptNo,
        notes: remarks || `Daily Savings deposit (${daysCovered} day(s))`,
        date: todayStr,
      });

      return NextResponse.json({
        success: true,
        message: `₹${numAmount} deposited to Daily Savings ${acc.accountId}! Receipt: ${receiptNo}`,
        data: {
          account: { ...acc.toObject(), depositedToday: true },
          collection: collectionRecord,
          receiptNo,
          commissionEarned: directCommission,
        },
      });
    }

    // Status or plan update (e.g. Admin approves Pending request)
    const { accountId, status, dailyDeposit, agentId, agentName } = body;
    if (!accountId) {
      return NextResponse.json({ success: false, message: 'accountId is required' }, { status: 400 });
    }

    const acc: any = await DailySavingsAccount.findOne({ accountId });
    if (!acc) {
      return NextResponse.json({ success: false, message: 'Account not found' }, { status: 404 });
    }

    if (status) acc.status = status;
    if (dailyDeposit) {
      const calc = calculateDailySavings(Number(dailyDeposit), acc.totalDays || DAILY_SAVINGS_DAYS);
      acc.dailyDeposit = calc.dailyDeposit;
      acc.totalDepositTarget = calc.totalDeposit;
      acc.estimatedInterest = calc.estimatedInterest;
      acc.maturityAmount = calc.maturityAmount;
    }
    if (agentId !== undefined) {
      acc.agentId = agentId;
      acc.agentName = agentName || acc.agentName;
    }
    await acc.save();

    return NextResponse.json({
      success: true,
      message: `Daily Savings ${accountId} updated (${acc.status})`,
      data: acc,
    });
  } catch (err: any) {
    console.error('DailySavings PATCH error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to update daily savings' },
      { status: 400 }
    );
  }
}
