import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { Agent } from '@/models';

function formatTodayDate(): string {
  return new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Issue a warning to an Agent (Auto-blocks on the 3rd warning after 2 days/warnings)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { agentId, message = 'Collection target / compliance warning from Admin', issuedBy = 'Admin' } = body;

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

    const todayStr = formatTodayDate();
    const nextCount = (Number(agent.warningCount) || 0) + 1;
    const existingMsgs = Array.isArray(agent.warningMessages) ? agent.warningMessages : [];

    agent.warningCount = nextCount;
    agent.lastWarningDate = todayStr;
    agent.warningMessages = [
      { message, date: todayStr, issuedBy },
      ...existingMsgs,
    ].slice(0, 20);

    // After 2 days/warnings, on the 3rd warning automatically block the Agent ID
    let autoBlocked = false;
    if (nextCount >= 3) {
      agent.status = 'Blocked';
      agent.isBlocked = true;
      agent.blockedReason = `Auto-blocked after ${nextCount} warnings: ${message}`;
      agent.blockedAt = todayStr;
      autoBlocked = true;
    }

    await agent.save();

    return NextResponse.json({
      success: true,
      autoBlocked,
      message: autoBlocked
        ? `Warning #${nextCount} issued — Agent ${agent.name} (${agentId}) has been AUTO-BLOCKED!`
        : `Warning #${nextCount}/3 sent to ${agent.name} (${agentId}).`,
      data: agent,
    });
  } catch (err: any) {
    console.error('Agent Warning POST error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to issue warning' },
      { status: 400 }
    );
  }
}

// Block or Unblock an Agent ID manually
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { agentId, action, reason = 'Blocked by Admin' } = body;

    if (!agentId || !action) {
      return NextResponse.json(
        { success: false, message: 'agentId and action (block | unblock) are required' },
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

    const agent: any = await Agent.findOne({ agentId });
    if (!agent) {
      return NextResponse.json({ success: false, message: 'Agent not found' }, { status: 404 });
    }

    const todayStr = formatTodayDate();

    if (action === 'unblock') {
      agent.status = 'Active';
      agent.isBlocked = false;
      agent.warningCount = 0;
      agent.blockedReason = '';
      agent.blockedAt = '';
    } else if (action === 'block') {
      agent.status = 'Blocked';
      agent.isBlocked = true;
      agent.blockedReason = reason;
      agent.blockedAt = todayStr;
    }

    await agent.save();

    return NextResponse.json({
      success: true,
      message:
        action === 'unblock'
          ? `Agent ${agent.name} (${agentId}) has been UNBLOCKED and reactivated!`
          : `Agent ${agent.name} (${agentId}) has been BLOCKED.`,
      data: agent,
    });
  } catch (err: any) {
    console.error('Agent Block/Unblock PATCH error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Failed to update agent status' },
      { status: 400 }
    );
  }
}
