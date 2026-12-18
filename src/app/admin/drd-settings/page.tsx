'use client';

import React from 'react';
import DrdSettingsView from '@/components/admin/views/DrdSettingsView';
import { useAdmin } from '@/context/AdminContext';

export default function DrdSettingsPage() {
  const { customers, agents, loans } = useAdmin();

  return <DrdSettingsView customers={customers} agents={agents} loans={loans} />;
}
