import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import { GatewaySettingsModel } from '@/models';
import { INITIAL_GATEWAY_SETTINGS } from '@/data/mockData';

export async function GET() {
  try {
    try {
      const conn = await connectToDatabase();
      if (conn) {
        const settings = await GatewaySettingsModel.findOne({ configKey: 'GLOBAL_SETTINGS' }).lean();
        if (settings) {
          return NextResponse.json({ success: true, data: settings });
        }
      }
    } catch (err) {
      console.warn('DB gateway settings lookup error, falling back to mock:', err);
    }

    return NextResponse.json({ success: true, data: INITIAL_GATEWAY_SETTINGS });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Error fetching gateway settings' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      razorpayKeyId,
      razorpayKeySecret,
      razorpayWebhookSecret,
      isLiveMode = false,
      gatewayEnabled = true,
      currency = 'INR',
      onboardingCommission = 250,
      dailyBaseRatePer100Days,
      dailyMinInterestRate,
      dailyMaxInterestRate,
      loanIncentivePer50k,
      drdLoan200DayIncentivePer50k,
      drdLoan30DayIncentivePer50k,
      directLoanIncentivePer50k,
    } = body;

    const payload: Record<string, any> = {
      configKey: 'GLOBAL_SETTINGS',
      razorpayKeyId: razorpayKeyId || 'rzp_test_1DP5mmOlF5G5ag',
      razorpayKeySecret: razorpayKeySecret || 'sK_test_9019283921831',
      razorpayWebhookSecret: razorpayWebhookSecret || 'whsec_928391823',
      isLiveMode: Boolean(isLiveMode),
      gatewayEnabled: Boolean(gatewayEnabled),
      currency: currency || 'INR',
      onboardingCommission: Number(onboardingCommission) || 250,
    };

    if (dailyBaseRatePer100Days !== undefined) {
      payload.dailyBaseRatePer100Days = Number(dailyBaseRatePer100Days);
    }
    if (dailyMinInterestRate !== undefined) {
      payload.dailyMinInterestRate = Number(dailyMinInterestRate);
    }
    if (dailyMaxInterestRate !== undefined) {
      payload.dailyMaxInterestRate = Number(dailyMaxInterestRate);
    }
    if (loanIncentivePer50k !== undefined) {
      payload.loanIncentivePer50k = Number(loanIncentivePer50k);
    }
    if (drdLoan200DayIncentivePer50k !== undefined) {
      payload.drdLoan200DayIncentivePer50k = Number(drdLoan200DayIncentivePer50k);
    }
    if (drdLoan30DayIncentivePer50k !== undefined) {
      payload.drdLoan30DayIncentivePer50k = Number(drdLoan30DayIncentivePer50k);
    }
    if (directLoanIncentivePer50k !== undefined) {
      payload.directLoanIncentivePer50k = Number(directLoanIncentivePer50k);
    }

    try {
      const conn = await connectToDatabase();
      if (conn) {
        const updated = await GatewaySettingsModel.findOneAndUpdate(
          { configKey: 'GLOBAL_SETTINGS' },
          { $set: payload },
          { upsert: true, new: true }
        );
        return NextResponse.json({
          success: true,
          message: 'Razorpay payment gateway & commission settings saved!',
          data: updated,
        });
      }
    } catch (err) {
      console.warn('DB error saving gateway settings:', err);
    }

    return NextResponse.json({
      success: true,
      message: 'Razorpay payment gateway & commission settings saved (Mock Mode)!',
      data: payload,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Error updating gateway settings' },
      { status: 500 }
    );
  }
}
