import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import {
  Agent,
  Customer,
  DailyCollectionTask,
  DailySavingsAccount,
  DrdSetting,
  LoanApplicationModel,
} from '@/models';

// GET: List blocked/inactive agents and customers under them (or under a specific sourceAgentId)
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sourceAgentId = searchParams.get('agentId');

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({
        success: true,
        data: { blockedAgents: [], activeAgents: [], customers: [] },
      });
    }

    const allAgents = await Agent.find().sort({ createdAt: -1 }).lean();
    const blockedAgents = allAgents.filter(
      (a: any) => a.status === 'Blocked' || a.isBlocked === true || a.status === 'Inactive'
    );
    const activeAgents = allAgents.filter(
      (a: any) => a.status === 'Active' && !a.isBlocked
    );

    // Filter customers belonging to blocked/selected agent
    const targetAgentIds = sourceAgentId
      ? [sourceAgentId]
      : blockedAgents.map((a: any) => a.agentId);

    const targetRefCodes = allAgents
      .filter((a: any) => targetAgentIds.includes(a.agentId))
      .map((a: any) => a.referralCode)
      .filter(Boolean);

    const customers =
      targetAgentIds.length > 0
        ? await Customer.find({
            $or: [
              { agentId: { $in: targetAgentIds } },
              ...(targetRefCodes.length > 0 ? [{ referralCode: { $in: targetRefCodes } }] : []),
            ],
          })
            .sort({ createdAt: -1 })
            .lean()
        : [];

    // Enrich each customer with pending/active Loan, DRD, and Daily Savings counts
    const enrichedCustomers = await Promise.all(
      customers.map(async (c: any) => {
        const [loansCount, drdCount, dailySavingsCount] = await Promise.all([
          LoanApplicationModel.countDocuments({
            customerId: c.customerId,
            status: { $in: ['Pending', 'Approved', 'Disbursed'] },
          }),
          DrdSetting.countDocuments({
            customerId: c.customerId,
            status: 'Active',
          }),
          DailySavingsAccount.countDocuments({
            customerId: c.customerId,
            status: { $in: ['Pending', 'Active'] },
          }),
        ]);

        const sourceAgent = allAgents.find(
          (a: any) => a.agentId === c.agentId || (c.referralCode && a.referralCode === c.referralCode)
        );

        return {
          ...c,
          sourceAgentId: sourceAgent?.agentId || c.agentId || '',
          sourceAgentName: sourceAgent?.name || 'Unassigned',
          sourceAgentStatus: sourceAgent?.status || 'Unknown',
          activeLoansCount: loansCount,
          activeDrdCount: drdCount,
          activeDailySavingsCount: dailySavingsCount,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: {
        blockedAgents,
        activeAgents,
        customers: enrichedCustomers,
      },
    });
  } catch (err: any) {
    console.error('CustomerReschedule GET error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to load reschedule data' },
      { status: 500 }
    );
  }
}

// POST: Reassign selected customer(s) & all their remaining collections to a new Active Agent
// From this point onward, all commissions automatically credit to the newly assigned Agent!
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { customerIds, toAgentId } = body;

    if (!Array.isArray(customerIds) || customerIds.length === 0 || !toAgentId) {
      return NextResponse.json(
        { success: false, message: 'customerIds array and toAgentId are required' },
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

    const targetAgent: any = await Agent.findOne({ agentId: toAgentId });
    if (!targetAgent || targetAgent.status === 'Blocked' || targetAgent.isBlocked) {
      return NextResponse.json(
        { success: false, message: 'Target Agent must be an Active (unblocked) Agent' },
        { status: 400 }
      );
    }

    // 1. Update Customer ownership
    await Customer.updateMany(
      { customerId: { $in: customerIds } },
      {
        $set: {
          agentId: targetAgent.agentId,
          referralCode: targetAgent.referralCode || '',
        },
      }
    );

    // 2. Update active/pending Loans
    await LoanApplicationModel.updateMany(
      {
        customerId: { $in: customerIds },
        status: { $in: ['Pending', 'Approved', 'Disbursed'] },
      },
      {
        $set: {
          agentId: targetAgent.agentId,
          agentName: targetAgent.name,
          agentReferralCode: targetAgent.referralCode || '',
        },
      }
    );

    // 3. Update active DRD Settings
    await DrdSetting.updateMany(
      {
        customerId: { $in: customerIds },
        status: { $in: ['Active', 'Paused'] },
      },
      {
        $set: {
          agentId: targetAgent.agentId,
          agentName: targetAgent.name,
        },
      }
    );

    // 4. Update active Daily Savings Accounts
    await DailySavingsAccount.updateMany(
      {
        customerId: { $in: customerIds },
        status: { $in: ['Pending', 'Active'] },
      },
      {
        $set: {
          agentId: targetAgent.agentId,
          agentName: targetAgent.name,
        },
      }
    );

    // 5. Update pending Daily Collection Tasks
    await DailyCollectionTask.updateMany(
      {
        customerId: { $in: customerIds },
        status: { $in: ['Pending', 'Partial'] },
      },
      {
        $set: {
          agentId: targetAgent.agentId,
          agentName: targetAgent.name,
        },
      }
    );

    // Update target Agent's direct customer count
    targetAgent.totalDirectCustomers = (Number(targetAgent.totalDirectCustomers) || 0) + customerIds.length;
    await targetAgent.save();

    return NextResponse.json({
      success: true,
      message: `${customerIds.length} customer(s) & all remaining collections transferred to ${targetAgent.name} (${targetAgent.agentId}). Future commissions will credit to ${targetAgent.name}!`,
    });
  } catch (err: any) {
    console.error('CustomerReschedule POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to reschedule customers' },
      { status: 400 }
    );
  }
}
