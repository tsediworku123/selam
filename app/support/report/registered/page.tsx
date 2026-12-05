import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { ModeLandingView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredReportLandingPage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered">
      <ModeLandingView mode="registered" />
    </RegisteredAuthGuard>
  );
}
