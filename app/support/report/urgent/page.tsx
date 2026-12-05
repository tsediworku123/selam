'use client';

import SupportShell from '@/components/support/SupportShell';
import UnifiedReportForm from '@/components/support/UnifiedReportForm';

export default function UrgentSinglePageReport() {
  return (
    <SupportShell
      title="Report an Incident"
      subtitle="Complete what feels safe, optionally attach or capture evidence, and submit or save to your private vault."
    >
      <UnifiedReportForm />
    </SupportShell>
  );
}
