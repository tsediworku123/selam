import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { CategoryStepView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredCategoryPage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered/category">
      <CategoryStepView mode="registered" />
    </RegisteredAuthGuard>
  );
}
