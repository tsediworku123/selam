import type { Metadata } from "next";
import type { ReactNode } from "react";
import Navbar from "@/components/Navbar";
import { ReportProvider } from "@/context/ReportContext";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tila | Safe reporting. Real support.",
  description:
    "A safer way to reach out, report an incident, and connect with trusted support.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ReportProvider>
          <Navbar />
          {children}
        </ReportProvider>
      </body>
    </html>
  );
}
