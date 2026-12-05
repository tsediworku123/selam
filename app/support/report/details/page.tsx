import { redirect } from 'next/navigation';

export default function LegacyDetailsRedirect() {
  redirect('/support/report/anonymous/details');
}
