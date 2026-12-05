import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'SafeSpace — Workspace',
  description: 'Private evidence vault and confidential reporting workspace.',
};

export default function SupportLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
