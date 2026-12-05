"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/lib/hew/i18n";

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5"
      role="group"
      aria-label="Language switcher"
    >
      <Languages className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
      <button
        type="button"
        onClick={() => setLang("en")}
        className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
          lang === "en"
            ? "bg-white text-slate-900 shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang("am")}
        className={`rounded-md px-2 py-1 text-xs font-semibold transition ${
          lang === "am"
            ? "bg-white text-slate-900 shadow-xs"
            : "text-slate-600 hover:text-slate-900"
        }`}
      >
        አማ
      </button>
    </div>
  );
}
