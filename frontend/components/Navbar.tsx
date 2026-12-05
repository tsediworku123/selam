"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  BriefcaseMedical,
  HeartHandshake,
  Phone,
  ShieldAlert,
  Umbrella,
} from "lucide-react";

const links = [
  { href: "/tila-home", label: "Home", icon: null },
  { href: "/recipes", label: "Recipes", icon: BookOpen },
  { href: "/ussd-sim", label: "USSD Simulator", icon: Phone },
  { href: "/flash-sos", label: "Flash SOS", icon: ShieldAlert },
  { href: "/support/services", label: "Support Services", icon: HeartHandshake },
  { href: "/hew-dashboard", label: "HEW Dashboard", icon: BriefcaseMedical },
];

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="nav-inner page-shell">
        <Link aria-label="Tila home" className="brand" href="/tila-home">
          <span className="brand-mark"><Umbrella size={21} /></span>
          <span className="brand-name">Tila<span>.</span></span>
        </Link>
        <nav aria-label="Main navigation" className="main-nav">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`nav-link${active ? " nav-link-active" : ""}${href === "/flash-sos" ? " nav-link-sos" : ""}`}
                href={href}
                key={href}
              >
                {Icon && <Icon aria-hidden="true" size={15} />}
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
