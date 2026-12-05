import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { EvidenceStepView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredEvidencePage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered/evidence">
      <EvidenceStepView mode="registered" />
    </RegisteredAuthGuard>
  );
}
