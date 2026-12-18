'use client';

import React from 'react';
import DailySavingsView from '@/components/admin/views/DailySavingsView';
import { useAdmin } from '@/context/AdminContext';

export default function DailySavingsPage() {
  const { customers, agents } = useAdmin();

  return <DailySavingsView customers={customers} agents={agents} />;
}
