import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import {
  Agent,
  Collection,
  Customer,
  DailyCollectionTask,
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

function buildSummary(tasks: any[]) {
  const totalTarget = tasks.reduce((sum, t) => sum + (Number(t.targetAmount) || 0), 0);
  const totalCollected = tasks.reduce((sum, t) => sum + (Number(t.collectedAmount) || 0), 0);
  const completedTasks = tasks.filter((t) => t.status === 'Collected').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'Collected').length;

  return {
    totalTasks: tasks.length,
    completedTasks,
    pendingTasks,
    totalTarget,
    totalCollected,
    remainingAmount: Math.max(0, totalTarget - totalCollected),
  };
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const agentId = searchParams.get('agentId');
    const dueDate = searchParams.get('date');
    const status = searchParams.get('status');

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({
        success: true,
        data: [],
        summary: buildSummary([]),
      });
    }

    const query: any = {};
    if (agentId) {
      query.agentId = agentId;
    }
    if (dueDate) {
      query.dueDate = dueDate;
    }
    if (status && status !== 'All') {
      query.status = status;
    }

    const tasks = await DailyCollectionTask.find(query).sort({ createdAt: -1 }).lean();

    return NextResponse.json({
      success: true,
      data: tasks,
      summary: buildSummary(tasks),
    });
  } catch (err: any) {
    console.error('DailyCollection GET error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to fetch daily collections' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    await connectToDatabase();

    // Support both single object and bulk { tasks: [...] }
    const rawTasks = Array.isArray(body.tasks) ? body.tasks : [body];
    if (rawTasks.length === 0) {
      return NextResponse.json(
        { success: false, message: 'At least one daily collection task is required' },
        { status: 400 }
      );
    }

    const createdTasks: any[] = [];
    for (const item of rawTasks) {
      const {
        agentId,
        agentName,
        customerId,
        customerName,
        customerMobile = '',
        accountNumber = '',
        loanId = '',
        collectionType = 'DAILY_LOAN',
        targetAmount,
        dueDate = formatTodayDate(),
        notes = '',
        assignedBy = 'Admin',
      } = item;

      if (!agentId || !customerName || !targetAmount) {
        return NextResponse.json(
          { success: false, message: 'agentId, customerName, and targetAmount are required' },
          { status: 400 }
        );
      }

      // Enrich agent & customer details from DB if available
      let resolvedAgentName = agentName || '';
      if (!resolvedAgentName) {
        const agentDoc: any = await Agent.findOne({ agentId }).lean();
        resolvedAgentName = agentDoc?.name || 'Assigned Agent';
      }

      let resolvedCustomerId = customerId || '';
      let resolvedMobile = customerMobile;
      let resolvedAccountNo = accountNumber;
      if (resolvedCustomerId) {
        const custDoc: any = await Customer.findOne({ customerId: resolvedCustomerId }).lean();
        if (custDoc) {
          resolvedMobile = resolvedMobile || custDoc.mobile || '';
          resolvedAccountNo = resolvedAccountNo || custDoc.accountNumber || '';
        }
      } else {
        resolvedCustomerId = `CUS-${Math.floor(1000 + Math.random() * 9000)}`;
      }

      const taskId = `DCT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

      const created = await DailyCollectionTask.create({
        taskId,
        agentId,
        agentName: resolvedAgentName,
        customerId: resolvedCustomerId,
        customerName,
        customerMobile: resolvedMobile,
        accountNumber: resolvedAccountNo,
        loanId,
        collectionType,
        targetAmount: Number(targetAmount),
        collectedAmount: 0,
        dueDate,
        status: 'Pending',
        notes,
        assignedBy,
      });

      createdTasks.push(created);
    }

    return NextResponse.json({
      success: true,
      message: `${createdTasks.length} daily collection task(s) assigned successfully`,
      data: createdTasks.length === 1 ? createdTasks[0] : createdTasks,
    });
  } catch (err: any) {
    console.error('DailyCollection POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to assign daily collection' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const {
      taskId,
      collectedAmount,
      paymentMode = 'Cash',
      remarks = '',
    } = body;

    if (!taskId || collectedAmount === undefined || Number(collectedAmount) <= 0) {
      return NextResponse.json(
        { success: false, message: 'taskId and positive collectedAmount are required' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const task: any = await DailyCollectionTask.findOne({ taskId });
    if (!task) {
      return NextResponse.json(
        { success: false, message: 'Daily collection task not found' },
        { status: 404 }
      );
    }

    const numCollected = Number(collectedAmount);
    const updatedCollected = (Number(task.collectedAmount) || 0) + numCollected;
    const isFull = updatedCollected >= Number(task.targetAmount);
    const receiptNo = `RC-${Math.floor(10000 + Math.random() * 90000)}`;
    const todayStr = formatTodayDate();

    task.collectedAmount = updatedCollected;
    task.status = isFull ? 'Collected' : 'Partial';
    task.receiptNo = receiptNo;
    task.collectedAt = todayStr;
    if (remarks) {
      task.notes = remarks;
    }
    await task.save();

    // Update linked Daily Loan if loanId is present
    if (task.loanId) {
      const linkedLoan: any = await LoanApplicationModel.findOne({ loanId: task.loanId });
      if (linkedLoan) {
        const dailyInst = linkedLoan.dailyInstallment || 100;
        const daysPaidCount = Math.max(1, Math.floor(numCollected / dailyInst));
        linkedLoan.daysPaid = (linkedLoan.daysPaid || 0) + daysPaidCount;
        linkedLoan.totalCollected = (linkedLoan.totalCollected || 0) + numCollected;
        linkedLoan.lastPaymentDate = todayStr;
        if (linkedLoan.daysPaid >= (linkedLoan.daysTotal || 100)) {
          linkedLoan.status = 'Closed';
        }
        await linkedLoan.save();
      }
    }

    // Create Collection receipt entry
    const collectionRecord = await Collection.create({
      receiptNo,
      customerName: task.customerName,
      customerId: task.customerId,
      agentName: task.agentName || 'Assigned Collector',
      agentId: task.agentId,
      loanId: task.loanId || '',
      type: task.collectionType || 'DAILY_LOAN',
      amount: numCollected,
      mode: paymentMode,
      date: todayStr,
    });

    // Credit direct commission (2.5%) to Agent wallet
    const directCommission = Math.round(numCollected * 0.025);
    const collectingAgent: any = await Agent.findOne({ agentId: task.agentId });
    if (collectingAgent) {
      collectingAgent.walletBalance = (Number(collectingAgent.walletBalance) || 0) + directCommission;
      collectingAgent.totalCommission = (Number(collectingAgent.totalCommission) || 0) + directCommission;
      collectingAgent.transactions = (collectingAgent.transactions || 0) + 1;
      await collectingAgent.save();

      distributeUnilevelCommission({
        fromAgentId: collectingAgent.agentId,
        fromAgentName: collectingAgent.name,
        eventType: 'COLLECTION',
        sourceAmount: numCollected,
        notes: `Daily collection task ${task.taskId} (${task.customerName})`,
        maxLevels: 14,
      }).catch((e) => console.warn('Daily collection MLM warning:', e));
    }

    // Log unified payment transaction
    await PaymentTransactionModel.create({
      transactionId: `TXN-DC-${Date.now()}`,
      userId: task.customerId,
      agentId: task.agentId,
      userType: 'Both',
      userName: task.customerName,
      agentName: task.agentName || 'Assigned Collector',
      type: `Daily Collection (${task.collectionType})`,
      category: 'COLLECTION',
      flow: 'CREDIT',
      amount: numCollected,
      paymentMode: paymentMode === 'Bank' ? 'Bank Transfer' : paymentMode,
      status: 'Success',
      referenceAccount: task.accountNumber || task.loanId || task.taskId,
      receiptNo,
      notes: remarks || `Admin assigned daily collection task ${task.taskId}`,
      date: todayStr,
    });

    return NextResponse.json({
      success: true,
      message: `Collected ₹${numCollected} for ${task.customerName}. Commission ₹${directCommission} credited!`,
      data: {
        task,
        collection: collectionRecord,
        commissionEarned: directCommission,
      },
    });
  } catch (err: any) {
    console.error('DailyCollection PATCH error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to update daily collection' },
      { status: 400 }
    );
  }
}
