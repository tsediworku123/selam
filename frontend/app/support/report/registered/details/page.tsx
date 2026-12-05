import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { DetailsStepView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredDetailsPage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered/details">
      <DetailsStepView mode="registered" />
    </RegisteredAuthGuard>
  );
}
