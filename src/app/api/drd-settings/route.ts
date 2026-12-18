import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import {
  Agent,
  Collection,
  Customer,
  DailyCollectionTask,
  DrdSetting,
  LoanApplicationModel,
  PaymentTransactionModel,
} from '@/models';
import { distributeUnilevelCommission } from '@/lib/mlmService';

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildSummary(settings: any[], todayStr: string) {
  const activeSettings = settings.filter((s) => s.status === 'Active');
  const totalLoanAmount = settings.reduce((sum, s) => sum + (Number(s.loanAmount) || 0), 0);
  const totalDailyTarget = activeSettings.reduce((sum, s) => sum + (Number(s.dailyAmount) || 0), 0);
  const totalCollected = settings.reduce((sum, s) => sum + (Number(s.totalCollected) || 0), 0);
  const totalRemaining = settings.reduce((sum, s) => sum + (Number(s.remainingAmount) || 0), 0);
  const collectedTodayCount = activeSettings.filter((s) => s.lastCollectedDate === todayStr).length;

  return {
    totalSettings: settings.length,
    activeCount: activeSettings.length,
    totalLoanAmount,
    totalDailyTarget,
    totalCollected,
    totalRemaining,
    collectedTodayCount,
    pendingTodayCount: Math.max(0, activeSettings.length - collectedTodayCount),
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const customerId = searchParams.get('customerId');
    const agentId = searchParams.get('agentId');
    const status = searchParams.get('status');
    const planType = searchParams.get('planType');
    const search = searchParams.get('search')?.trim();

    const todayStr = formatTodayDate();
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
    if (planType && planType !== 'All') query.planType = planType;
    if (search) {
      query.$or = [
        { customerId: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { drdId: { $regex: search, $options: 'i' } },
        { loanId: { $regex: search, $options: 'i' } },
        { agentId: { $regex: search, $options: 'i' } },
      ];
    }

    const rawSettings = await DrdSetting.find(query).sort({ createdAt: -1 }).lean();
    const enriched = rawSettings.map((s: any) => ({
      ...s,
      collectedToday: s.lastCollectedDate === todayStr,
    }));

    return NextResponse.json({
      success: true,
      data: enriched,
      summary: buildSummary(enriched, todayStr),
    });
  } catch (err: any) {
    console.error('DrdSetting GET error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to fetch DRD settings' },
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
      agentId,
      agentName = '',
      loanId = '',
      planType = 'DRD',
      loanAmount,
      interestRate = 10,
      totalDays = 100,
      dailyAmount,
      totalPayable,
      notes = '',
      createdBy = 'Admin',
    } = body;

    if (!customerId || !agentId || !loanAmount) {
      return NextResponse.json(
        { success: false, message: 'customerId, agentId, and loanAmount are required' },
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

    // Enrich customer from DB if available
    const custDoc: any = await Customer.findOne({ customerId }).lean();
    const resolvedCustomerName = customerName || custDoc?.name || 'Valued Member';
    const resolvedCustomerMobile = customerMobile || custDoc?.mobile || '';

    // Enrich agent from DB if available
    const agentDoc: any = await Agent.findOne({ agentId }).lean();
    const resolvedAgentName = agentName || agentDoc?.name || 'Assigned Agent';

    const numLoan = Number(loanAmount);
    const numRate = Number(interestRate);
    const numDays = Math.max(1, Number(totalDays));
    const computedPayable =
      totalPayable !== undefined && Number(totalPayable) > 0
        ? Number(totalPayable)
        : numLoan + Math.round((numLoan * numRate) / 100);
    const computedDaily =
      dailyAmount !== undefined && Number(dailyAmount) > 0
        ? Number(dailyAmount)
        : Math.max(1, Math.round(computedPayable / numDays));

    const drdId = `DRD-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 90)}`;
    const todayStr = formatTodayDate();

    const created = await DrdSetting.create({
      drdId,
      customerId,
      customerName: resolvedCustomerName,
      customerMobile: resolvedCustomerMobile,
      agentId,
      agentName: resolvedAgentName,
      loanId,
      planType,
      loanAmount: numLoan,
      interestRate: numRate,
      totalPayable: computedPayable,
      dailyAmount: computedDaily,
      totalDays: numDays,
      daysPaid: 0,
      totalCollected: 0,
      remainingAmount: computedPayable,
      startDate: todayStr,
      status: 'Active',
      notes,
      createdBy,
    });

    return NextResponse.json({
      success: true,
      message: `DRD Daily Collection setting created for ${resolvedCustomerName} (₹${computedDaily}/day)`,
      data: created,
    });
  } catch (err: any) {
    console.error('DrdSetting POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to create DRD setting' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { action = 'update' } = body;

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    if (action === 'collect') {
      const {
        drdId,
        customerId,
        amount,
        paymentMode = 'Cash',
        agentId,
        agentName,
        remarks = '',
      } = body;

      const numAmount = Number(amount);
      if ((!drdId && !customerId) || !numAmount || numAmount <= 0) {
        return NextResponse.json(
          { success: false, message: 'drdId or customerId and a positive amount are required' },
          { status: 400 }
        );
      }

      const setting: any = drdId
        ? await DrdSetting.findOne({ drdId })
        : await DrdSetting.findOne({ customerId, status: 'Active' }).sort({ createdAt: -1 });

      if (!setting) {
        return NextResponse.json(
          { success: false, message: 'No active DRD setting found for this user' },
          { status: 404 }
        );
      }

      const todayStr = formatTodayDate();
      const receiptNo = `DRD-RC-${Math.floor(10000 + Math.random() * 90000)}`;
      const daysCovered = Math.max(1, Math.round(numAmount / Math.max(1, Number(setting.dailyAmount))));

      setting.totalCollected = (Number(setting.totalCollected) || 0) + numAmount;
      setting.daysPaid = (Number(setting.daysPaid) || 0) + daysCovered;
      setting.remainingAmount = Math.max(0, Number(setting.totalPayable) - setting.totalCollected);
      setting.lastCollectedDate = todayStr;
      if (setting.remainingAmount <= 0 || setting.daysPaid >= setting.totalDays) {
        setting.status = 'Completed';
      }
      await setting.save();

      // Update linked LoanApplicationModel if loanId is set
      if (setting.loanId) {
        const linkedLoan: any = await LoanApplicationModel.findOne({ loanId: setting.loanId });
        if (linkedLoan) {
          linkedLoan.daysPaid = (linkedLoan.daysPaid || 0) + daysCovered;
          linkedLoan.totalCollected = (linkedLoan.totalCollected || 0) + numAmount;
          linkedLoan.lastPaymentDate = todayStr;
          if (linkedLoan.daysPaid >= (linkedLoan.daysTotal || setting.totalDays)) {
            linkedLoan.status = 'Closed';
          }
          await linkedLoan.save();
        }
      }

      // Sync with today's DailyCollectionTask if one exists
      const todayTask: any = await DailyCollectionTask.findOne({
        customerId: setting.customerId,
        dueDate: todayStr,
        status: { $ne: 'Collected' },
      });
      if (todayTask) {
        todayTask.collectedAmount = (Number(todayTask.collectedAmount) || 0) + numAmount;
        todayTask.status = todayTask.collectedAmount >= todayTask.targetAmount ? 'Collected' : 'Partial';
        todayTask.receiptNo = receiptNo;
        todayTask.collectedAt = todayStr;
        await todayTask.save();
      }

      // Normalize payment mode for Collection and PaymentTransaction enums
      const normalizedCollectionMode =
        paymentMode === 'Online' ? 'Online' : paymentMode === 'Bank Transfer' ? 'Bank' : paymentMode;
      const normalizedTxnMode =
        paymentMode === 'Bank' ? 'Bank Transfer' : paymentMode === 'Online' ? 'Online' : paymentMode;

      const resolvedAgentId = agentId || setting.agentId;
      const resolvedAgentName = agentName || setting.agentName || 'Assigned Collector';

      // Create Collection receipt
      const collectionRecord = await Collection.create({
        receiptNo,
        customerName: setting.customerName,
        customerId: setting.customerId,
        agentName: resolvedAgentName,
        agentId: resolvedAgentId,
        loanId: setting.loanId || setting.drdId,
        type: setting.planType || 'DRD',
        amount: numAmount,
        mode: normalizedCollectionMode,
        daysPaidCount: daysCovered,
        date: todayStr,
      });

      // Credit direct commission (2.5%) to Agent wallet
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
            eventType: 'COLLECTION',
            sourceAmount: numAmount,
            notes: `DRD Daily Collection ${setting.drdId} (${setting.customerName}) via ${paymentMode}`,
            maxLevels: 14,
          }).catch((e) => console.warn('DRD MLM commission warning:', e));
        }
      }

      // Log unified PaymentTransaction
      await PaymentTransactionModel.create({
        transactionId: `TXN-DRD-${Date.now()}`,
        userId: setting.customerId,
        agentId: resolvedAgentId,
        userType: 'Both',
        userName: setting.customerName,
        agentName: resolvedAgentName,
        type: `DRD Daily Collection (${setting.planType})`,
        category: 'COLLECTION',
        flow: 'CREDIT',
        amount: numAmount,
        paymentMode: normalizedTxnMode,
        status: 'Success',
        referenceAccount: setting.drdId,
        receiptNo,
        notes: remarks || `DRD daily collection for ${setting.customerId} (${daysCovered} day(s))`,
        date: todayStr,
      });

      return NextResponse.json({
        success: true,
        message: `₹${numAmount} collected via ${paymentMode} for ${setting.customerName}! Receipt: ${receiptNo}`,
        data: {
          setting: { ...setting.toObject(), collectedToday: true },
          collection: collectionRecord,
          receiptNo,
          commissionEarned: directCommission,
        },
      });
    }

    // Standard Admin update of DRD setting
    const {
      drdId,
      dailyAmount,
      loanAmount,
      interestRate,
      totalDays,
      totalPayable,
      agentId,
      agentName,
      planType,
      status,
      notes,
    } = body;

    if (!drdId) {
      return NextResponse.json(
        { success: false, message: 'drdId is required for update' },
        { status: 400 }
      );
    }

    const setting: any = await DrdSetting.findOne({ drdId });
    if (!setting) {
      return NextResponse.json(
        { success: false, message: 'DRD setting not found' },
        { status: 404 }
      );
    }

    if (loanAmount !== undefined) setting.loanAmount = Number(loanAmount);
    if (interestRate !== undefined) setting.interestRate = Number(interestRate);
    if (totalDays !== undefined) setting.totalDays = Math.max(1, Number(totalDays));
    if (totalPayable !== undefined) {
      setting.totalPayable = Number(totalPayable);
    } else if (loanAmount !== undefined || interestRate !== undefined) {
      setting.totalPayable =
        setting.loanAmount + Math.round((setting.loanAmount * setting.interestRate) / 100);
    }
    if (dailyAmount !== undefined) setting.dailyAmount = Math.max(1, Number(dailyAmount));
    if (agentId !== undefined) {
      setting.agentId = agentId;
      if (agentName) {
        setting.agentName = agentName;
      } else {
        const agentDoc: any = await Agent.findOne({ agentId }).lean();
        if (agentDoc) setting.agentName = agentDoc.name;
      }
    }
    if (planType !== undefined) setting.planType = planType;
    if (status !== undefined) setting.status = status;
    if (notes !== undefined) setting.notes = notes;

    setting.remainingAmount = Math.max(0, Number(setting.totalPayable) - (Number(setting.totalCollected) || 0));
    await setting.save();

    return NextResponse.json({
      success: true,
      message: `DRD setting ${drdId} updated successfully`,
      data: setting,
    });
  } catch (err: any) {
    console.error('DrdSetting PATCH error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to update DRD setting' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const drdId = searchParams.get('drdId');

    if (!drdId) {
      return NextResponse.json({ success: false, message: 'drdId is required' }, { status: 400 });
    }

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }
    const deleted = await DrdSetting.findOneAndDelete({ drdId });
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'DRD setting not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: `DRD setting ${drdId} deleted` });
  } catch (err: any) {
    console.error('DrdSetting DELETE error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to delete DRD setting' },
      { status: 500 }
    );
  }
}
