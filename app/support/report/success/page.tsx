import { redirect } from 'next/navigation';

export default function LegacySuccessRedirect() {
  redirect('/support/report/anonymous/success');
}
