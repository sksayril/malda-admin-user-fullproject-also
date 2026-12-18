import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { Agent, Collection, GatewaySettingsModel, PaymentTransactionModel } from '@/models';
import { evaluateAgentLoanIncentive, evaluateAgentMonthlyBonus } from '@/lib/agentBonus';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const agentId = searchParams.get('agentId');
    const month = searchParams.get('month') || undefined;

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json({ success: true, data: [] });
    }

    const gwSettings: any = await GatewaySettingsModel.findOne({ configKey: 'GLOBAL_SETTINGS' }).lean();
    const incentiveSettings = {
      loanIncentivePer50k: Number(gwSettings?.loanIncentivePer50k ?? 1500),
      drdLoan200DayIncentivePer50k: Number(gwSettings?.drdLoan200DayIncentivePer50k ?? 2500),
      drdLoan30DayIncentivePer50k: Number(gwSettings?.drdLoan30DayIncentivePer50k ?? 1000),
      directLoanIncentivePer50k: Number(gwSettings?.directLoanIncentivePer50k ?? 2000),
    };

    const agentQuery: any = agentId ? { agentId } : {};
    const agents = await Agent.find(agentQuery).sort({ createdAt: -1 }).lean();

    const results = await Promise.all(
      agents.map(async (ag: any) => {
        const cols = await Collection.find({
          $or: [{ agentId: ag.agentId }, { agentName: ag.name }],
        })
          .select('type amount date createdAt')
          .lean();

        const evaluation = evaluateAgentMonthlyBonus(cols, month);
        const loanEvaluation = evaluateAgentLoanIncentive(
          cols,
          incentiveSettings.loanIncentivePer50k,
          month
        );

        return {
          agentId: ag.agentId,
          name: ag.name,
          branch: ag.branch || 'MALDA HQ',
          mobile: ag.mobile,
          bonusWalletBalance: Number(ag.bonusWalletBalance || 0),
          totalMonthlyBonusEarned: Number(ag.totalMonthlyBonusEarned || 0),
          ...evaluation,
          ...loanEvaluation,
          incentiveSettings,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: agentId ? results[0] || null : results,
    });
  } catch (err: any) {
    console.error('AgentBonus GET error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to evaluate agent bonus' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { agentId, month, amount, creditType = 'SAVINGS_BONUS', notes = '' } = body;

    if (!agentId) {
      return NextResponse.json({ success: false, message: 'agentId is required' }, { status: 400 });
    }

    const conn = await connectToDatabase();
    if (!conn) {
      return NextResponse.json(
        { success: false, message: 'Database connection unavailable' },
        { status: 503 }
      );
    }

    const agent: any = await Agent.findOne({ agentId });
    if (!agent) {
      return NextResponse.json({ success: false, message: 'Agent not found' }, { status: 404 });
    }

    const cols = await Collection.find({
      $or: [{ agentId: agent.agentId }, { agentName: agent.name }],
    })
      .select('type amount date createdAt')
      .lean();

    const evaluation = evaluateAgentMonthlyBonus(cols, month);
    const creditAmount = amount !== undefined ? Number(amount) : evaluation.projectedMonthlyBonus;

    if (!creditAmount || creditAmount <= 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            evaluation.disqualificationReason ||
            'Agent is not qualified for monthly extra bonus (₹50,000+ daily required in DRD/FD/RD).',
        },
        { status: 400 }
      );
    }

    agent.bonusWalletBalance = (Number(agent.bonusWalletBalance) || 0) + creditAmount;
    agent.totalMonthlyBonusEarned = (Number(agent.totalMonthlyBonusEarned) || 0) + creditAmount;
    await agent.save();

    const todayStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    await PaymentTransactionModel.create({
      transactionId: `TXN-BNS-${Date.now()}`,
      agentId: agent.agentId,
      userType: 'Agent',
      agentName: agent.name,
      type:
        creditType === 'LOAN_INCENTIVE'
          ? `Admin Loan Collection Incentive (${evaluation.monthKey})`
          : `Monthly Daily-Target Extra Bonus (${evaluation.monthKey})`,
      category: 'COMMISSION',
      flow: 'CREDIT',
      amount: creditAmount,
      balanceAfter: agent.bonusWalletBalance,
      paymentMode: 'Wallet',
      status: 'Success',
      referenceAccount: `BONUS-WALLET-${agent.agentId}`,
      notes:
        notes ||
        (creditType === 'LOAN_INCENTIVE'
          ? `Admin-decided Loan Collection Incentive (${evaluation.monthKey})`
          : `Extra Bonus credited for ₹50k+ daily DRD/FD/RD collection (${evaluation.monthKey})`),
      date: todayStr,
    });

    return NextResponse.json({
      success: true,
      message: `₹${creditAmount.toLocaleString('en-IN')} Extra Bonus credited to ${agent.name}'s Bonus Wallet!`,
      data: {
        agentId: agent.agentId,
        bonusWalletBalance: agent.bonusWalletBalance,
        totalMonthlyBonusEarned: agent.totalMonthlyBonusEarned,
      },
    });
  } catch (err: any) {
    console.error('AgentBonus POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to credit bonus' },
      { status: 400 }
    );
  }
}
