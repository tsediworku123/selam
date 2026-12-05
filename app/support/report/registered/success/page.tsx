import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { SuccessStepView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredSuccessPage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered/success">
      <SuccessStepView mode="registered" />
    </RegisteredAuthGuard>
  );
}
