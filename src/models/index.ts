import mongoose, { Schema, model, models } from 'mongoose';

// Society Schema
const SocietySchema = new Schema(
  {
    name: { type: String, required: true },
    regNumber: { type: String, required: true },
    panNumber: { type: String },
    contact: { type: String },
    email: { type: String },
    address: { type: String },
    logo: { type: String },
    bankName: { type: String },
    accountNumber: { type: String },
    ifscCode: { type: String },
    terms: { type: String },
    privacyPolicy: { type: String },
    loanPolicy: { type: String },
    depositConfig: { type: String },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Branch Schema
const BranchSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    manager: { type: String, required: true },
    location: { type: String, required: true },
    agentsCount: { type: Number, default: 0 },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Agent Schema
const AgentSchema = new Schema(
  {
    agentId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, default: '' },
    password: { type: String, default: 'agent123' },
    branch: { type: String, required: true },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    referralCode: { type: String, default: 'AGT-3601' },
    sponsorAgentId: { type: String, default: '' },
    sponsorReferralCode: { type: String, default: '' },
    upline: [{ type: String }], // List of ancestor agent IDs from Level 1 up to top
    level: { type: Number, default: 1 }, // Current unlocked rank/tier (1 to 14)
    directAgentsCount: { type: Number, default: 0 },
    totalTeamCount: { type: Number, default: 0 },
    mlmCommissionEarned: { type: Number, default: 0 },
    walletBalance: { type: Number, default: 0 },
    bonusWalletBalance: { type: Number, default: 0 },
    totalMonthlyBonusEarned: { type: Number, default: 0 },
    totalCommission: { type: Number, default: 0 },
    totalDirectCustomers: { type: Number, default: 24 },
    online: { type: Boolean, default: true },
    lastActive: { type: String, default: 'Just now' },
    location: {
      lat: { type: Number, default: 22.5726 },
      lng: { type: Number, default: 88.3639 },
      address: { type: String, default: 'Kolkata, West Bengal' },
    },
    totalCollection: { type: String, default: '₹ 2,50,000' },
    transactions: { type: Number, default: 120 },
    target: { type: String, default: '₹ 3,00,000' },
    achievementRate: { type: Number, default: 83 },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Customer Schema
const CustomerSchema = new Schema(
  {
    customerId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String },
    password: { type: String, default: 'cust123' },
    panNumber: { type: String, default: '' },
    panImage: { type: String, default: '' },
    adhaarNumber: { type: String, default: '' },
    adhaarImage: { type: String, default: '' },
    address: { type: String, default: '' },
    pincode: { type: String, default: '' },
    referralCode: { type: String, default: '' },
    agentId: { type: String, default: '' },
    accountNumber: { type: String },
    debitCardNumber: { type: String },
    debitCardExpiry: { type: String, default: '09/31' },
    debitCardCvv: { type: String, default: '834' },
    savingsBalance: { type: Number, default: 25400 },
    dob: { type: String, default: '' },
    type: { type: String, enum: ['Loan', 'FD', 'RD', 'MIS'], default: 'Loan' },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    kycStatus: {
      type: String,
      enum: ['Verified', 'Pending', 'Rejected', 'Under Review'],
      default: 'Verified',
    },
    photo: { type: String },
    accountsCount: { type: Number, default: 1 },
    loansCount: { type: Number, default: 0 },
    depositsCount: { type: Number, default: 0 },
    collectionsCount: { type: Number, default: 0 },
    documentsCount: { type: Number, default: 4 },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Loan Application Schema
const LoanApplicationSchema = new Schema(
  {
    loanId: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    agentId: { type: String, default: '', index: true },
    agentName: { type: String, default: '' },
    agentReferralCode: { type: String, default: '' },
    loanType: {
      type: String,
      enum: ['Personal Loan', 'Business Loan', 'Emergency Loan', 'Small Loan', 'Daily Loan', 'Direct Loan'],
      default: 'Personal Loan',
    },
    amount: { type: Number, required: true },
    tenureMonths: { type: Number, required: true },
    interestRate: { type: Number, required: true },
    monthlyEmi: { type: Number, required: true },
    appliedDate: { type: String, required: true },
    disbursedDate: { type: String, default: '' },
    lastPaymentDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Disbursed', 'Rejected', 'Closed'],
      default: 'Approved',
    },
    step: {
      type: String,
      enum: ['Application', 'Documents', 'Verification', 'Approval', 'Disbursement'],
      default: 'Disbursement',
    },
    paidEmis: { type: Number, default: 3 },
    totalEmis: { type: Number, default: 12 },
    lateFee: { type: Number, default: 0 },
    isDailyLoan: { type: Boolean, default: false },
    dailyInstallment: { type: Number, default: 0 },
    daysTotal: { type: Number, default: 100 },
    dailyTenureDays: { type: Number, default: 100 },
    daysPaid: { type: Number, default: 0 },
    carryForwardDue: { type: Number, default: 0 },
    missedDays: { type: Number, default: 0 },
    totalPayable: { type: Number, default: 0 },
    totalCollected: { type: Number, default: 0 },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Deposit Account Schema
const DepositSchema = new Schema(
  {
    accountId: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    customerId: { type: String },
    type: { type: String, enum: ['FD', 'RD', 'MIS'], required: true },
    amount: { type: Number, required: true },
    interestRate: { type: Number, default: 8.5 },
    tenureMonths: { type: Number, default: 12 },
    startDate: { type: String, required: true },
    maturityDate: { type: String, required: true },
    maturityAmount: { type: Number, default: 0 },
    monthlyPayout: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Active', 'Matured', 'Pending', 'Premature Request'],
      default: 'Active',
    },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Collection Schema
const CollectionSchema = new Schema(
  {
    receiptNo: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    agentName: { type: String, required: true },
    agentId: { type: String, default: '', index: true },
    loanId: { type: String, default: '', index: true },
    type: { type: String, default: 'EMI' },
    amount: { type: Number, required: true },
    mode: { type: String, enum: ['UPI', 'Cash', 'Bank', 'Wallet', 'Online', 'Razorpay'], default: 'UPI' },
    daysPaidCount: { type: Number, default: 1 },
    carryForwardSettled: { type: Number, default: 0 },
    date: { type: String, required: true },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// White Label Partner Schema
const PartnerSchema = new Schema(
  {
    partnerId: { type: String, required: true, unique: true },
    companyName: { type: String, required: true },
    domain: { type: String, required: true },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    plan: { type: String, enum: ['Basic', 'Professional', 'Enterprise'], default: 'Professional' },
    branchesCount: { type: Number, default: 1 },
  },
  { timestamps: true }
);

// S3 Document Metadata Schema
const DocumentMetadataSchema = new Schema(
  {
    fileKey: { type: String, required: true, unique: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    fileSize: { type: Number },
    s3Url: { type: String, required: true },
    tenantId: { type: String, default: 'TNT001' },
    entityType: { type: String }, // 'customer', 'loan', 'society_logo', 'receipt'
    entityId: { type: String },
  },
  { timestamps: true }
);

// User / Staff Schema
const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: [
        'Super Admin',
        'Society Admin',
        'Branch Manager',
        'Loan Officer',
        'Collection Manager',
        'Agent',
        'Accountant',
        'Viewer',
      ],
      default: 'Super Admin',
    },
    mobile: { type: String, default: '+91 98765 43210' },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    tenantId: { type: String, default: 'TNT001', index: true },
    lastLogin: { type: String, default: 'Just now' },
  },
  { timestamps: true }
);

// Product Scheme Schema (Loan, FD, RD, MIS Offers created by Admin)
const ProductSchemeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    category: { type: String, enum: ['LOAN', 'FD', 'RD', 'MIS'], required: true },
    name: { type: String, required: true },
    interestRate: { type: Number, required: true },
    minAmount: { type: Number, required: true },
    maxAmount: { type: Number, required: true },
    tenureMonths: { type: Number, required: true },
    agentCommissionPercent: { type: Number, default: 2.0 },
    isDailyLoan: { type: Boolean, default: false },
    dailyTenureDays: { type: Number, default: 100 },
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    description: { type: String },
    features: [{ type: String }],
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Gateway Settings Schema (Razorpay Config & Global Commission)
const GatewaySettingsSchema = new Schema(
  {
    configKey: { type: String, default: 'GLOBAL_SETTINGS', unique: true },
    razorpayKeyId: { type: String, default: 'rzp_test_1DP5mmOlF5G5ag' },
    razorpayKeySecret: { type: String, default: 'sK_test_9019283921831' },
    razorpayWebhookSecret: { type: String, default: 'whsec_928391823' },
    isLiveMode: { type: Boolean, default: false },
    gatewayEnabled: { type: Boolean, default: true },
    currency: { type: String, default: 'INR' },
    onboardingCommission: { type: Number, default: 250 },
    dailyBaseRatePer100Days: { type: Number, default: 10 },
    dailyMinInterestRate: { type: Number, default: 2 },
    dailyMaxInterestRate: { type: Number, default: 40 },
    loanIncentivePer50k: { type: Number, default: 1500 },
    drdLoan200DayIncentivePer50k: { type: Number, default: 2500 },
    drdLoan30DayIncentivePer50k: { type: Number, default: 1000 },
    directLoanIncentivePer50k: { type: Number, default: 2000 },
  },
  { timestamps: true }
);

// MLM Level Configuration Schema (Admin sets level criteria, commission % and bonuses)
const MlmLevelConfigSchema = new Schema(
  {
    level: { type: Number, required: true, unique: true }, // 1 to 14
    name: { type: String, required: true }, // e.g. "Level 1 - Direct Advisor"
    commissionPercent: { type: Number, required: true, default: 5.0 }, // % earned on team volume
    fixedBonus: { type: Number, default: 0 }, // Flat joining / trigger bonus ₹
    minDirectReferrals: { type: Number, default: 0 }, // Condition: min direct agents required
    minBusinessVolume: { type: Number, default: 0 }, // Condition: min total team volume (₹)
    status: { type: String, enum: ['Active', 'Inactive', 'Blocked'], default: 'Active' },
    warningCount: { type: Number, default: 0 },
    warningMessages: [
      {
        message: { type: String },
        date: { type: String },
        issuedBy: { type: String, default: 'Admin' },
      },
    ],
    lastWarningDate: { type: String, default: '' },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: '' },
    blockedAt: { type: String, default: '' },
    description: { type: String, default: '' },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// MLM Commission Log Schema (Audit history of every unilevel distribution)
const MlmCommissionLogSchema = new Schema(
  {
    transactionId: { type: String, required: true, unique: true },
    fromAgentId: { type: String, required: true },
    fromAgentName: { type: String, required: true },
    toAgentId: { type: String, required: true, index: true },
    toAgentName: { type: String, required: true },
    level: { type: Number, required: true }, // 1 to 14
    eventType: {
      type: String,
      enum: ['AGENT_JOIN', 'CUSTOMER_ONBOARD', 'COLLECTION', 'DEPOSIT', 'LOAN_EMI', 'MANUAL_PAYOUT'],
      default: 'AGENT_JOIN',
    },
    sourceAmount: { type: Number, default: 0 },
    commissionPercent: { type: Number, default: 0 },
    commissionAmount: { type: Number, required: true },
    status: { type: String, enum: ['Credited', 'Pending', 'Rejected'], default: 'Credited' },
    notes: { type: String, default: '' },
    date: { type: String, required: true },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Payment Transaction Schema (Unified Ledger for Customer Banking & Agent Commission/Collections)
const PaymentTransactionSchema = new Schema(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true }, // customerId
    agentId: { type: String, index: true }, // agentId
    userType: { type: String, enum: ['Customer', 'Agent', 'Both'], default: 'Customer' },
    userName: { type: String, default: '' },
    agentName: { type: String, default: '' },
    type: { type: String, required: true }, // e.g. 'Savings Deposit', 'Loan EMI Payment', 'RD Renewal', 'Agent Commission Payout'
    category: {
      type: String,
      enum: ['DEPOSIT', 'WITHDRAWAL', 'LOAN_EMI', 'RENEWAL', 'COMMISSION', 'PAYOUT', 'COLLECTION'],
      required: true,
    },
    flow: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    amount: { type: Number, required: true },
    balanceAfter: { type: Number, default: 0 },
    paymentMode: {
      type: String,
      enum: ['UPI', 'Cash', 'Bank Transfer', 'Razorpay', 'Wallet', 'Online'],
      default: 'UPI',
    },
    status: {
      type: String,
      enum: ['Success', 'Pending', 'Failed', 'Refunded'],
      default: 'Success',
    },
    referenceAccount: { type: String, default: '' },
    receiptNo: { type: String, default: '' },
    notes: { type: String, default: '' },
    date: { type: String, required: true },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Daily Collection Assignment Schema (Admin assigns daily collection targets to Agents)
const DailyCollectionTaskSchema = new Schema(
  {
    taskId: { type: String, required: true, unique: true },
    agentId: { type: String, required: true, index: true },
    agentName: { type: String, default: '' },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerMobile: { type: String, default: '' },
    accountNumber: { type: String, default: '' },
    loanId: { type: String, default: '' },
    collectionType: {
      type: String,
      enum: ['DAILY_LOAN', 'RD', 'EMI', 'FD', 'OTHER'],
      default: 'DAILY_LOAN',
    },
    targetAmount: { type: Number, required: true },
    collectedAmount: { type: Number, default: 0 },
    dueDate: { type: String, required: true, index: true },
    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Collected', 'Missed'],
      default: 'Pending',
    },
    notes: { type: String, default: '' },
    assignedBy: { type: String, default: 'Admin' },
    collectedAt: { type: String, default: '' },
    receiptNo: { type: String, default: '' },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// DRD / FDRD Daily Collection Setting Schema (Admin configures per-customer daily collection based on loan amount)
const DrdSettingSchema = new Schema(
  {
    drdId: { type: String, required: true, unique: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerMobile: { type: String, default: '' },
    agentId: { type: String, required: true, index: true },
    agentName: { type: String, default: '' },
    loanId: { type: String, default: '' },
    planType: {
      type: String,
      enum: ['DRD', 'FDRD', 'DAILY_LOAN'],
      default: 'DRD',
    },
    loanAmount: { type: Number, required: true },
    interestRate: { type: Number, default: 10 },
    totalPayable: { type: Number, required: true },
    dailyAmount: { type: Number, required: true },
    totalDays: { type: Number, default: 100 },
    daysPaid: { type: Number, default: 0 },
    totalCollected: { type: Number, default: 0 },
    remainingAmount: { type: Number, default: 0 },
    lastCollectedDate: { type: String, default: '' },
    startDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Active', 'Paused', 'Completed'],
      default: 'Active',
    },
    notes: { type: String, default: '' },
    createdBy: { type: String, default: 'Admin' },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Daily Savings Scheme Account Schema (Based on 365-Day Slabs Rs. 10 to Rs. 2,000)
const DailySavingsAccountSchema = new Schema(
  {
    accountId: { type: String, required: true, unique: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerMobile: { type: String, default: '' },
    agentId: { type: String, default: '', index: true },
    agentName: { type: String, default: '' },
    dailyDeposit: { type: Number, required: true }, // Rs. 10 to Rs. 2,000
    totalDays: { type: Number, default: 365 },
    daysPaid: { type: Number, default: 0 },
    totalDepositTarget: { type: Number, required: true }, // dailyDeposit * 365
    estimatedInterest: { type: Number, required: true }, // dailyDeposit * 20
    maturityAmount: { type: Number, required: true }, // dailyDeposit * 385
    totalDeposited: { type: Number, default: 0 },
    lastDepositDate: { type: String, default: '' },
    startDate: { type: String, default: '' },
    maturityDate: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Active', 'Matured', 'Closed'],
      default: 'Active',
    },
    createdBy: { type: String, default: 'Admin' },
    notes: { type: String, default: '' },
    tenantId: { type: String, default: 'TNT001', index: true },
  },
  { timestamps: true }
);

// Export Mongoose Models (re-use if already compiled in Next.js hot reload)
export const User = models.User || model('User', UserSchema);
export const Society = models.Society || model('Society', SocietySchema);
export const Branch = models.Branch || model('Branch', BranchSchema);
export const Agent = models.Agent || model('Agent', AgentSchema);
export const Customer = models.Customer || model('Customer', CustomerSchema);
export const LoanApplicationModel = models.LoanApplication || model('LoanApplication', LoanApplicationSchema);
export const Deposit = models.Deposit || model('Deposit', DepositSchema);
export const Collection = models.Collection || model('Collection', CollectionSchema);
export const Partner = models.Partner || model('Partner', PartnerSchema);
export const DocumentMetadata = models.DocumentMetadata || model('DocumentMetadata', DocumentMetadataSchema);
export const ProductSchemeModel = models.ProductScheme || model('ProductScheme', ProductSchemeSchema);
export const GatewaySettingsModel = models.GatewaySettings || model('GatewaySettings', GatewaySettingsSchema);
export const MlmLevelConfig = models.MlmLevelConfig || model('MlmLevelConfig', MlmLevelConfigSchema);
export const MlmCommissionLog = models.MlmCommissionLog || model('MlmCommissionLog', MlmCommissionLogSchema);
export const PaymentTransactionModel =
  models.PaymentTransaction || model('PaymentTransaction', PaymentTransactionSchema);
export const DailyCollectionTask =
  models.DailyCollectionTask || model('DailyCollectionTask', DailyCollectionTaskSchema);
export const DrdSetting =
  models.DrdSetting || model('DrdSetting', DrdSettingSchema);
export const DailySavingsAccount =
  models.DailySavingsAccount || model('DailySavingsAccount', DailySavingsAccountSchema);


