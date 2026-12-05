"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";

export function ConditionalNavbar() {
  const pathname = usePathname();
  if (
    pathname === "/" ||
    pathname?.startsWith("/recipes") ||
    pathname?.startsWith("/support") ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/hew-dashboard")
  ) {
    return null;
  }
  return <Navbar />;
}
