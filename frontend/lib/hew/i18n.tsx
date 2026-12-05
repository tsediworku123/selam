"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

export type HewLang = "en" | "am";

const STORAGE_KEY = "mulu_hew_lang_v1";

export const HEW_DICT = {
  en: {
    brandName: "Tila",
    dashboardTitle: "Responder Dashboard",
    live: "Live",
    demoLive: "Demo Live",
    signOut: "Sign out",
    safetyBanner:
      "Simulated HEW Network (Hackathon Prototype) — No GPS tracking, no survivor phone numbers, shelter addresses withheld.",
    nav: {
      overview: "Overview",
      alerts: "Live Alerts",
      reports: "Report Inbox",
      cases: "Cases",
      notifications: "Notifications",
    },
    login: {
      title: "Tila HEW Portal",
      subtitle: "Health Extension Worker Responder Login",
      notice:
        "Simulated Responder Dashboard (Hackathon Demo). Only authorized responders may access consented reports shared with their unit.",
      emailLabel: "Responder Email",
      passwordLabel: "Password",
      submit: "Sign in with Supabase Auth",
      submitting: "Signing in...",
      or: "or",
      demoBtn: "Continue with Demo HEW Account (Selamawit Bekele)",
      supabaseStatus: "Supabase connection:",
      configured: "Configured",
      demoFallback: "Demo fallback active",
    },
    common: {
      verifying: "Verifying responder session...",
      loadingDashboard: "Loading responder dashboard...",
      simulated: "Simulated",
      consentLocation: "Consent-only location:",
      needs: "Needs:",
      manageCase: "Manage Case",
      all: "All",
      justNow: "Just now",
      addressHidden: "Address hidden for safety",
      shelterWithheld: "Shelter address withheld for safety",
    },
    priorities: {
      urgent: "Urgent",
      medical: "Medical",
      standard: "Standard",
    },
    alertStatuses: {
      new: "New",
      seen: "Seen",
      followed_up: "Followed up",
    },
    caseStatuses: {
      New: "New",
      Received: "Received",
      "Under Review": "Under Review",
      Assigned: "Assigned",
      "Referral Offered": "Referral Offered",
      "Support in Progress": "Support in Progress",
      Closed: "Closed",
    },
    overview: {
      title: "Responder Overview",
      subtitlePrefix: "Real-time USSD & Web emergency requests shared with",
      simulateBtn: "Simulate Incoming Alert",
      simulatingBtn: "Sending...",
      urgentDesc: "Immediate safety follow-up",
      medicalDesc: "One-Stop Center / clinical care",
      standardDesc: "Service information & referrals",
      feedTitle: "Live Alert Feed",
      emptyTitle: "No alerts yet",
      emptyDesc: "Incoming USSD and Web alerts will appear here in real time.",
      servicesTitle: "Verified Ethiopian Services",
      servicesDesc:
        "Quick referral reference for HEWs. Shelter addresses are strictly withheld.",
    },
    alertsPage: {
      title: "Emergency Alerts Queue",
      subtitle: "Filter by channel (USSD / Web), priority, or status.",
      simulateBtn: "Simulate Alert",
      searchPlaceholder: "Search MLU ref, region, need...",
      allChannels: "All channels",
      ussdChannel: "USSD (Feature phone)",
      webChannel: "Web (Enat's Kitchen)",
      allPriorities: "All priorities",
      allStatuses: "All statuses",
      empty: "No alerts match your current filters.",
    },
    reportsPage: {
      title: "Consented Report Inbox",
      subtitlePrefix: "Only reports explicitly consented and shared with",
      subtitleSuffix: "appear here.",
      accessNotice:
        "Access control enforced: Unconsented drafts and reports for other organizations are never exposed. Evidence files remain server-side with SHA-256 integrity hashes.",
      empty: "No consented reports shared with your organization yet.",
      category: "Category:",
      evidenceAttached: "Server-side evidence attached",
      noAttachment: "No attachment",
    },
    casesPage: {
      title: "Case Management",
      subtitle:
        "Track assigned responder cases, follow-up notes, and service referrals.",
      allStatuses: "All statuses",
      empty:
        "No cases found. Open a case from any live alert in the Overview or Alerts queue.",
      updated: "Updated",
      unassigned: "Unassigned",
      openCase: "Open case",
    },
    caseDetail: {
      loading: "Loading case record...",
      notFound: "Case not found",
      backToCases: "Back to Cases",
      permittedInfo: "Permitted Case Information",
      recordFollowUp: "Record Follow-up Activity",
      notePlaceholder:
        "Document discreet HEW follow-up, community check-in, or coordination notes (do not enter sensitive PII)...",
      saveNote: "Save Follow-up Note",
      activityHistory: "Activity History",
      noActivity: "No activity logged yet.",
      caseStatus: "Case Status",
      assignedResponder: "Assigned Responder",
      selectResponder: "Select responder...",
      serviceReferral: "Ethiopian Service Referral",
      selectService: "Select verified service...",
    },
    notificationsPage: {
      title: "Notifications",
      subtitle: "Real-time alert notifications and case assignment updates.",
      markAllRead: "Mark all as read",
      markRead: "Mark as read",
      empty: "No notifications yet.",
    },
  },
  am: {
    brandName: "ጥላ",
    dashboardTitle: "የጤና ኤክስቴንሽን ምላሽ ሰጪ ዳሽቦርድ",
    live: "ቀጥታ",
    demoLive: "ማሳያ ቀጥታ",
    signOut: "ውጣ",
    safetyBanner:
      "የጥላ የማሳያ የጤና ኤክስቴንሽን መረብ (ፕሮቶታይፕ) — የጂፒኤስ ክትትል የለም፣ የተጎጂ ስልክ ቁጥር አይቀመጥም፣ የመጠለያ አድራሻ በሚስጥር ይያዛል።",
    nav: {
      overview: "አጠቃላይ እይታ",
      alerts: "የቀጥታ ማስጠንቀቂያዎች",
      reports: "የሪፖርት ሳጥን",
      cases: "ጉዳዮች",
      notifications: "ማሳወቂያዎች",
    },
    login: {
      title: "የጥላ HEW መግቢያ",
      subtitle: "የጤና ኤክስቴንሽን ሰራተኛ መግቢያ",
      notice:
        "የማሳያ ምላሽ ሰጪ ዳሽቦርድ። የተፈቀደላቸው ምላሽ ሰጪዎች ብቻ ለክፍላቸው የተጋሩ ሪፖርቶችን ማየት ይችላሉ።",
      emailLabel: "የምላሽ ሰጪ ኢሜይል",
      passwordLabel: "የይለፍ ቃል",
      submit: "በSupabase Auth ግባ",
      submitting: "በመግባት ላይ...",
      or: "ወይም",
      demoBtn: "በማሳያ HEW መለያ ቀጥል (ሰላማዊት በቀለ)",
      supabaseStatus: "የSupabase ግንኙነት:",
      configured: "ተዘጋጅቷል",
      demoFallback: "የማሳያ ሁነታ ነቅቷል",
    },
    common: {
      verifying: "የምላሽ ሰጪ መግቢያ በመረጋገጥ ላይ...",
      loadingDashboard: "ዳሽቦርድ በመጫን ላይ...",
      simulated: "ማሳያ",
      consentLocation: "በፈቃድ የተሰጠ አካባቢ:",
      needs: "ፍላጎት:",
      manageCase: "ጉዳይ አስተዳድር",
      all: "ሁሉም",
      justNow: "አሁን",
      addressHidden: "ለደህንነት አድራሻው ተደብቋል",
      shelterWithheld: "ለደህንነት የመጠለያ አድራሻ ተደብቋል",
    },
    priorities: {
      urgent: "አስቸኳይ",
      medical: "ህክምና",
      standard: "መደበኛ",
    },
    alertStatuses: {
      new: "አዲስ",
      seen: "ታይቷል",
      followed_up: "ክትትል ተደርጓል",
    },
    caseStatuses: {
      New: "አዲስ",
      Received: "ተቀብሏል",
      "Under Review": "በግምገማ ላይ",
      Assigned: "ተመድቧል",
      "Referral Offered": "ሪፈራል ቀርቧል",
      "Support in Progress": "ድጋፍ በሂደት ላይ",
      Closed: "ተዘግቷል",
    },
    overview: {
      title: "የምላሽ ሰጪ አጠቃላይ እይታ",
      subtitlePrefix: "የቀጥታ USSD እና ድር የአደጋ ጥሪዎች የተጋሩት ለ",
      simulateBtn: "አዲስ ማስጠንቀቂያ አስመስል",
      simulatingBtn: "በመላክ ላይ...",
      urgentDesc: "አፋጣኝ የደህንነት ክትትል",
      medicalDesc: "የአንድ-ማቆሚያ ማዕከል / ህክምና",
      standardDesc: "የአገልግሎት መረጃ እና ሪፈራል",
      feedTitle: "የቀጥታ ማስጠንቀቂያዎች ዝርዝር",
      emptyTitle: "እስካሁን ምንም ማስጠንቀቂያ የለም",
      emptyDesc: "ከUSSD እና ከድር የሚመጡ ጥሪዎች እዚህ በቀጥታ ይታያሉ።",
      servicesTitle: "የተረጋገጡ የኢትዮጵያ አገልግሎቶች",
      servicesDesc:
        "ለጤና ኤክስቴንሽን ሰራተኞች ፈጣን ማጣቀሻ። የመጠለያ አድራሻዎች በጥብቅ ይደበቃሉ።",
    },
    alertsPage: {
      title: "የአደጋ ማስጠንቀቂያዎች ወረፋ",
      subtitle: "በመንገድ (USSD / Web)፣ በቅድሚያ ወይም በሁኔታ ያጣሩ።",
      simulateBtn: "ማስጠንቀቂያ አስመስል",
      searchPlaceholder: "MLU ኮድ፣ ክልል ወይም ፍላጎት ይፈልጉ...",
      allChannels: "ሁሉም መንገዶች",
      ussdChannel: "USSD (መደበኛ ስልክ)",
      webChannel: "Web (የእናት ኩሽና)",
      allPriorities: "ሁሉም ቅድሚያዎች",
      allStatuses: "ሁሉም ሁኔታዎች",
      empty: "ከማጣሪያዎ ጋር የሚዛመድ ማስጠንቀቂያ የለም።",
    },
    reportsPage: {
      title: "በፈቃድ የተጋሩ ሪፖርቶች",
      subtitlePrefix: "በግልጽ ፈቃድ ለ",
      subtitleSuffix: "የተጋሩ ሪፖርቶች ብቻ እዚህ ይታያሉ።",
      accessNotice:
        "የመዳረሻ ቁጥጥር ተግባራዊ ሆኗል፦ ፈቃድ ያልተሰጠባቸው ወይም የሌሎች ተቋማት ሪፖርቶች አይታዩም። ማስረጃዎች በSHA-256 ሃሽ በሰርቨር ላይ ይጠበቃሉ።",
      empty: "እስካሁን ለድርጅትዎ የተጋራ ሪፖርት የለም።",
      category: "ምድብ:",
      evidenceAttached: "በሰርቨር ላይ ማስረጃ ተያይዟል",
      noAttachment: "ምንም አባሪ የለም",
    },
    casesPage: {
      title: "የጉዳይ አስተዳደር",
      subtitle: "የተመደቡ ጉዳዮችን፣ የክትትል ማስታወሻዎችን እና ሪፈራሎችን ይከታተሉ።",
      allStatuses: "ሁሉም ሁኔታዎች",
      empty:
        "ምንም ጉዳይ አልተገኘም። ከአጠቃላይ እይታ ወይም ከማስጠንቀቂያዎች ገጽ ጉዳይ ይክፈቱ።",
      updated: "ተሻሽሏል",
      unassigned: "ያልተመደበ",
      openCase: "ጉዳይ ክፈት",
    },
    caseDetail: {
      loading: "የጉዳይ መዝገብ በመጫን ላይ...",
      notFound: "ጉዳዩ አልተገኘም",
      backToCases: "ወደ ጉዳዮች ተመለስ",
      permittedInfo: "የተፈቀደ የጉዳይ መረጃ",
      recordFollowUp: "የክትትል ተግባር መዝግብ",
      notePlaceholder:
        "ሚስጥራዊ የHEW ክትትል ወይም የማስተባበር ማስታወሻ ይጻፉ (የግል መለያ መረጃ አያስገቡ)...",
      saveNote: "የክትትል ማስታወሻ አስቀምጥ",
      activityHistory: "የተግባር ታሪክ",
      noActivity: "እስካሁን የተመዘገበ ተግባር የለም።",
      caseStatus: "የጉዳይ ሁኔታ",
      assignedResponder: "የተመደበ ምላሽ ሰጪ",
      selectResponder: "ምላሽ ሰጪ ይምረጡ...",
      serviceReferral: "የኢትዮጵያ አገልግሎት ሪፈራል",
      selectService: "የተረጋገጠ አገልግሎት ይምረጡ...",
    },
    notificationsPage: {
      title: "ማሳወቂያዎች",
      subtitle: "የቀጥታ ማስጠንቀቂያዎች እና የጉዳይ ምደባ መረጃዎች።",
      markAllRead: "ሁሉንም እንደተነበበ ምልክት አድርግ",
      markRead: "እንደተነበበ ምልክት አድርግ",
      empty: "እስካሁን ምንም ማሳወቂያ የለም።",
    },
  },
} as const;

export type HewTranslations = (typeof HEW_DICT)["en"] | (typeof HEW_DICT)["am"];

interface LanguageContextValue {
  lang: HewLang;
  setLang: (lang: HewLang) => void;
  toggleLang: () => void;
  t: HewTranslations;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const langListeners = new Set<() => void>();

function subscribeLang(listener: () => void) {
  langListeners.add(listener);
  return () => langListeners.delete(listener);
}

function getLangSnapshot(): HewLang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "am" || saved === "en") return saved;
  } catch {
    // Ignore storage errors
  }
  return "en";
}

function getLangServerSnapshot(): HewLang {
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getLangServerSnapshot
  );

  function setLang(next: HewLang) {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    langListeners.forEach((fn) => fn());
  }

  function toggleLang() {
    setLang(lang === "en" ? "am" : "en");
  }

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, toggleLang, t: HEW_DICT[lang] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
