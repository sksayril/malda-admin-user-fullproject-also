'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import LoansView from '@/components/admin/views/LoansView';
import { useAdmin } from '@/context/AdminContext';

export default function LoansPage() {
  const router = useRouter();
  const { loans, agents, addLoan } = useAdmin();

  return (
    <LoansView
      loans={loans}
      agents={agents}
      onSelectLoan={(loan) => {
        router.push(`/admin/loans/${loan.loanId}`);
      }}
      onAddLoan={addLoan}
      onRefreshLoans={() => window.location.reload()}
    />
  );
}
