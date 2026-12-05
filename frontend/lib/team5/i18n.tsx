"use client";

import { createContext, useContext, useState } from "react";
import type { ServiceCategory } from "./types";

export type Team5Locale = "en" | "am";

interface Team5I18nContextValue {
  locale: Team5Locale;
  setLocale: (locale: Team5Locale) => void;
  toggleLocale: () => void;
}

const Team5I18nContext = createContext<Team5I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  toggleLocale: () => {},
});

/**
 * In-memory only (no localStorage/sessionStorage) to respect MULU's zero-device-trace rule.
 */
export function Team5I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Team5Locale>("en");

  function toggleLocale() {
    setLocale((prev) => (prev === "en" ? "am" : "en"));
  }

  return (
    <Team5I18nContext.Provider value={{ locale, setLocale, toggleLocale }}>
      {children}
    </Team5I18nContext.Provider>
  );
}

export function useTeam5I18n() {
  return useContext(Team5I18nContext);
}

export const TEAM5_CATEGORY_LABELS: Record<
  Team5Locale,
  Record<ServiceCategory, string>
> = {
  en: {
    one_stop_center: "One-Stop Center",
    medical: "Medical / Ambulance",
    legal: "Legal Aid",
    shelter: "Safe Shelter",
    hotline: "National Hotline",
    psychosocial: "Psychosocial / Protection",
    police: "Police & Emergency",
    pheoc: "Public Health (PHEOC)",
  },
  am: {
    one_stop_center: "የአንድ ማዕከል አገልግሎት",
    medical: "የሕክምና / አምቡላንስ",
    legal: "የሕግ ድጋፍ",
    shelter: "ደህንነቱ የተጠበቀ መጠለያ",
    hotline: "ብሔራዊ የእርዳታ መስመር",
    psychosocial: "የሥነ-ልቦና / ጥበቃ",
    police: "ፖሊስ እና ድንገተኛ",
    pheoc: "የሕዝብ ጤና (PHEOC)",
  },
};

export const TEAM5_TEXT = {
  en: {
    brand: "Tila Support",
    navServices: "Services",
    navReferral: "Request referral",
    navStatus: "Check status",
    quickExit: "Quick exit (Esc)",
    privacyNoteBefore:
      "No GPS or device location is used. Nothing is saved on your phone or browser. Press",
    privacyNoteAfter: "anytime to return to recipes.",
    // Services page
    servicesTitle: "Support service directory",
    servicesSubtitle:
      "Choose your region and area to see the nearest police stations, One-Stop Centres, and support organizations immediately—no approval needed.",
    regionLabel: "1. Your region",
    allRegions: "All regions",
    areaLabel: "2. Nearest area / sub-city (optional)",
    areaPlaceholder: "e.g. Bole, Kirkos, Hawassa...",
    searchLabel: "3. Search keyword",
    searchPlaceholder: "Police, EWLA, 7711, ambulance...",
    allCategories: "All",
    acceptsOnlineOnly: "Accepts online referrals",
    immediateHelpTitle: "Immediate help near",
    yourArea: "your area",
    noApprovalNeeded: "(no waiting or approval needed)",
    emergencySummary: "Emergency: 911 · Police: 991 · Ambulance: 907 · EWLA: 7711",
    callLabel: "Call:",
    loadingServices: "Loading support services...",
    noMatches: "No services match your current filters.",
    nearestMatch: "Nearest match",
    pheocBadge: "Public health line (not police)",
    verifiedBadge: "Verified contact",
    locationLabel: "Location:",
    hoursLabel: "Hours:",
    phoneLabel: "Phone:",
    shelterHiddenShort: "Hidden for safety (HEW-coordinated)",
    seeDetails: "See details",
    detailsBtn: "Details",
    requestReferralBtn: "Request referral",
    callDirectly: "Call directly",
    // Service detail page
    detailDefaultTitle: "Service details",
    detailSubtitle:
      "Review service information and request a consent-based referral if participating.",
    allSupportServices: "← All support services",
    loadingDetails: "Loading service details...",
    serviceNotFound: "Service not found.",
    verifiedPublicInfo: "Verified public information",
    demoEntry: "Synthetic demo entry",
    shelterProtectionTitle: "Safe house address protection:",
    shelterProtectionBody:
      "Shelter street addresses are never displayed online to protect survivors and staff. Access is coordinated discreetly by a Health Extension Worker after referral consent.",
    regionField: "Region",
    locationField: "Location",
    hoursField: "Hours",
    phoneField: "Phone",
    languagesField: "Languages",
    withheldForSafety: "Withheld for safety (HEW-coordinated)",
    notSpecified: "Not specified",
    contactForHours: "Contact for hours",
    coordinatedViaReferral: "Coordinated via referral",
    requestConsentReferral: "Request consent-based referral",
    infoOnlyNotice:
      "This entry is verified public information and does not accept direct online referrals. Please use the phone number listed above.",
    // Referral page
    referralTitle: "Request a referral",
    referralSubtitle:
      "Choose your region and area to see nearest immediate help right away, or submit a consent-based anonymous referral (MLU-XXXX).",
    loadingForm: "Loading referral form...",
    referralSubmitted: "Referral submitted",
    yourAnonCode: "Your anonymous reference code",
    serviceWord: "Service:",
    statusWord: "Status:",
    noSaveNotice:
      "Nothing was saved on this phone or browser. If it is safe to do so, memorize or write down this code to check your referral status later.",
    checkStatusBtn: "Check referral status",
    newReferralBtn: "New referral",
    backToServicesBtn: "Back to services",
    selectRegionOption: "Select your region...",
    subcityLabel: "2. Sub-city / Woreda / Area",
    subcityPlaceholder: "e.g. Bole, Kirkos, Hawassa...",
    immediateDangerPrefix: "In immediate danger? Nearest help in",
    immediateDangerSuffix: "(call or go directly—no approval needed):",
    chooseOrgLabel: "Or choose an organization for a discreet referral",
    urgencyLabel: "Support urgency",
    urgencyStandard: "Standard support",
    urgencyMedical: "Medical attention needed",
    urgencyUrgent: "Urgent safety support",
    followupLabel: "Preferred follow-up method",
    followupHew: "Discreet HEW community follow-up",
    followupInPerson: "I will visit or check status myself",
    followupSafeCall: "Safe time call (arranged via HEW)",
    followupNone: "No follow-up contact",
    notesLabel:
      "Non-identifying note (optional — do not include names or phone numbers)",
    notesPlaceholder:
      "Optional context such as preferred language or safe hours...",
    consentLegend: "Explicit consent",
    consentRequiredPrefix: "Required:",
    consentRequiredText:
      "I consent to share this anonymous referral request with the selected support service.",
    consentHewText:
      "I consent to discreet coordination by a trained Health Extension Worker (HEW).",
    consentNoDeviceText:
      "I understand that no personal phone number or device data is stored.",
    submittingReferral: "Submitting referral...",
    submitReferralBtn: "Submit consent-based referral",
    errSelectService: "Please select a participating support service.",
    errConsentRequired:
      "Explicit consent is required to share your anonymous referral with the selected service.",
    // Status page
    statusTitle: "Check referral status",
    statusSubtitle:
      "Enter your anonymous reference code (MLU-XXXX) to see the current status of your referral.",
    loadingStatus: "Loading status lookup...",
    anonCodeLabel: "Anonymous reference code",
    checkingBtn: "Checking...",
    checkBtn: "Check status",
    errEnterCode: "Please enter your reference code (e.g. MLU-4F2A).",
    refCodeLabel: "Reference code",
    serviceField: "Service",
    submittedField: "Submitted",
    browseServicesLink: "← Browse support services",
    // Admin page
    adminBrand: "Tila Admin",
    adminTitle: "Support Services Management",
    publicDirectoryBtn: "Public directory",
    signOutBtn: "Sign out",
    adminSignInTitle: "Admin sign in",
    adminSignInDesc:
      "Enter your admin username and 4-digit PIN to manage support services.",
    usernameLabel: "Username",
    pinLabel: "4-digit PIN",
    signingInBtn: "Signing in...",
    signInBtn: "Sign in",
    addServiceTitle: "Add support service",
    serviceNameLabel: "Service name",
    categoryLabel: "Category",
    cityWoredaLabel: "City / Woreda",
    phoneOptionalLabel: "Phone (optional)",
    hoursOptionalLabel: "Hours (optional)",
    languagesCommaLabel: "Languages (comma-separated)",
    publicLocationNoteLabel: "Public location note",
    shelterHiddenAuto: "Hidden automatically for shelters",
    descriptionLabel: "Description",
    acceptsReferralsCheck:
      "Accepts online referrals (only check if service agreed)",
    markDemoCheck: "Mark as synthetic demo entry",
    savingBtn: "Saving...",
    createServiceBtn: "Create service",
    activeServicesTitle: "Active services",
    disableReferrals: "Disable referrals",
    enableReferrals: "Enable referrals",
    deactivateBtn: "Deactivate",
  },
  am: {
    brand: "ጥላ ድጋፍ",
    navServices: "አገልግሎቶች",
    navReferral: "ሪፈራል ጠይቅ",
    navStatus: "ሁኔታን አረጋግጥ",
    quickExit: "በፍጥነት ውጣ (Esc)",
    privacyNoteBefore:
      "ምንም GPS ወይም የመሣሪያ መገኛ አይጠቀምም። በስልክዎ ወይም በአሳሽዎ ላይ ምንም አይቀመጥም። ወደ ምግብ ዝግጅት ለመመለስ በማንኛውም ጊዜ",
    privacyNoteAfter: "ይጫኑ።",
    // Services page
    servicesTitle: "የድጋፍ አገልግሎቶች ማውጫ",
    servicesSubtitle:
      "በአቅራቢያዎ የሚገኙ ፖሊስ ጣቢያዎችን፣ የአንድ ማዕከል አገልግሎቶችን እና የድጋፍ ድርጅቶችን ወዲያውኑ ለማየት ክልልዎን እና አካባቢዎን ይምረጡ—ማንኛውም ፈቃድ አያስፈልግም።",
    regionLabel: "1. ክልልዎ",
    allRegions: "ሁሉም ክልሎች",
    areaLabel: "2. የቅርብ አካባቢ / ክፍለ ከተማ (አማራጭ)",
    areaPlaceholder: "ለምሳሌ ቦሌ፣ ቂርቆስ፣ ሀዋሳ...",
    searchLabel: "3. ቃል ይፈልጉ",
    searchPlaceholder: "ፖሊስ፣ EWLA፣ 7711፣ አምቡላንስ...",
    allCategories: "ሁሉም",
    acceptsOnlineOnly: "በኦንላይን ሪፈራል የሚቀበሉ",
    immediateHelpTitle: "በቅርብ የሚገኝ አፋጣኝ እርዳታ —",
    yourArea: "አካባቢዎ",
    noApprovalNeeded: "(ያለ ምንም ፈቃድ ወይም መጠበቅ)",
    emergencySummary: "ድንገተኛ: 911 · ፖሊስ: 991 · አምቡላንስ: 907 · EWLA: 7711",
    callLabel: "ይደውሉ:",
    loadingServices: "የድጋፍ አገልግሎቶችን በመጫን ላይ...",
    noMatches: "ከምርጫዎ ጋር የሚዛመድ አገልግሎት አልተገኘም።",
    nearestMatch: "የቅርብ አማራጭ",
    pheocBadge: "የሕዝብ ጤና መስመር (ፖሊስ አይደለም)",
    verifiedBadge: "የተረጋገጠ አድራሻ",
    locationLabel: "ቦታ:",
    hoursLabel: "ሰዓታት:",
    phoneLabel: "ስልክ:",
    shelterHiddenShort: "ለደህንነት ሲባል ተደብቋል (በጤና ኤክስቴንሽን በኩል)",
    seeDetails: "ዝርዝሩን ይመልከቱ",
    detailsBtn: "ዝርዝር",
    requestReferralBtn: "ሪፈራል ጠይቅ",
    callDirectly: "በቀጥታ ይደውሉ",
    // Service detail page
    detailDefaultTitle: "የአገልግሎት ዝርዝር",
    detailSubtitle:
      "የአገልግሎቱን መረጃ ይመልከቱ እና ተሳታፊ ከሆነ በፈቃድ ላይ የተመሠረተ ሪፈራል ይጠይቁ።",
    allSupportServices: "← ሁሉም የድጋፍ አገልግሎቶች",
    loadingDetails: "የአገልግሎት ዝርዝር በመጫን ላይ...",
    serviceNotFound: "አገልግሎቱ አልተገኘም።",
    verifiedPublicInfo: "የተረጋገጠ የሕዝብ መረጃ",
    demoEntry: "የማሳያ (Demo) መረጃ",
    shelterProtectionTitle: "የመጠለያ አድራሻ ጥበቃ:",
    shelterProtectionBody:
      "የተጎጂዎችንና የሠራተኞችን ደህንነት ለመጠበቅ የመጠለያ ቤቶች የመንገድ አድራሻ በኦንላይን አይታይም። ከሪፈራል ፈቃድ በኋላ በጤና ኤክስቴንሽን ባለሙያ በሚስጥር ይመቻቻል።",
    regionField: "ክልል",
    locationField: "ቦታ",
    hoursField: "ሰዓታት",
    phoneField: "ስልክ",
    languagesField: "ቋንቋዎች",
    withheldForSafety: "ለደህንነት ተደብቋል (በጤና ኤክስቴንሽን በኩል)",
    notSpecified: "አልተገለጸም",
    contactForHours: "ሰዓታትን ለማወቅ ይደውሉ",
    coordinatedViaReferral: "በሪፈራል ይመቻቻል",
    requestConsentReferral: "በፈቃድ ላይ የተመሠረተ ሪፈራል ጠይቅ",
    infoOnlyNotice:
      "ይህ መረጃ ለማሳወቂያ ብቻ ነው፤ ቀጥታ የኦንላይን ሪፈራል አይቀበልም። እባክዎ ከላይ ያለውን ስልክ ቁጥር ይጠቀሙ።",
    // Referral page
    referralTitle: "ሪፈራል ጠይቅ",
    referralSubtitle:
      "አፋጣኝ የቅርብ እርዳታን ወዲያውኑ ለማየት ክልልዎንና አካባቢዎን ይምረጡ፣ ወይም ስም-አልባ ሪፈራል (MLU-XXXX) ይላኩ።",
    loadingForm: "የሪፈራል ቅጹን በመጫን ላይ...",
    referralSubmitted: "ሪፈራሉ ተልኳል",
    yourAnonCode: "የእርስዎ ስም-አልባ መለያ ኮድ",
    serviceWord: "አገልግሎት:",
    statusWord: "ሁኔታ:",
    noSaveNotice:
      "በዚህ ስልክ ወይም አሳሽ ላይ ምንም አልተቀመጠም። ደህንነቱ የተጠበቀ ከሆነ፣ በኋላ ሁኔታውን ለማየት ይህን ኮድ ያስታውሱ ወይም ይጻፉ።",
    checkStatusBtn: "የሪፈራል ሁኔታን አረጋግጥ",
    newReferralBtn: "አዲስ ሪፈራል",
    backToServicesBtn: "ወደ አገልግሎቶች ተመለስ",
    selectRegionOption: "ክልልዎን ይምረጡ...",
    subcityLabel: "2. ክፍለ ከተማ / ወረዳ / አካባቢ",
    subcityPlaceholder: "ለምሳሌ ቦሌ፣ ቂርቆስ፣ ሀዋሳ...",
    immediateDangerPrefix: "አፋጣኝ አደጋ ላይ ነዎት? በቅርብ የሚገኝ እርዳታ —",
    immediateDangerSuffix: "(በቀጥታ ይደውሉ ወይም ይሂዱ—ፈቃድ አያስፈልግም):",
    chooseOrgLabel: "ወይም ለሚስጥራዊ ሪፈራል ድርጅት ይምረጡ",
    urgencyLabel: "የእርዳታው አስቸኳይነት",
    urgencyStandard: "መደበኛ ድጋፍ",
    urgencyMedical: "የሕክምና እርዳታ ያስፈልጋል",
    urgencyUrgent: "አስቸኳይ የደህንነት ድጋፍ",
    followupLabel: "የሚመርጡት የመገናኛ ዘዴ",
    followupHew: "በጤና ኤክስቴንሽን ባለሙያ በሚስጥር መከታተል",
    followupInPerson: "ራሴ እሄዳለሁ ወይም ሁኔታውን እከታተላለሁ",
    followupSafeCall: "በተመቻቸ ሰዓት ስልክ (በጤና ኤክስቴንሽን በኩል)",
    followupNone: "ምንም መልሶ መገናኘት አያስፈልግም",
    notesLabel: "ማንነትን የማይገልጽ ማስታወሻ (አማራጭ — ስም ወይም ስልክ አይጻፉ)",
    notesPlaceholder: "ለምሳሌ የሚመርጡት ቋንቋ ወይም የሚመች ሰዓት...",
    consentLegend: "ግልጽ ፈቃድ",
    consentRequiredPrefix: "ግዴታ:",
    consentRequiredText:
      "ይህን ስም-አልባ የሪፈራል ጥያቄ ለተመረጠው የድጋፍ አገልግሎት ለማጋራት ፈቃደኛ ነኝ።",
    consentHewText:
      "በሰለጠነ የጤና ኤክስቴንሽን ባለሙያ (HEW) በሚስጥር እንዲመቻች ፈቃደኛ ነኝ።",
    consentNoDeviceText:
      "ምንም የግል ስልክ ቁጥር ወይም የመሣሪያ መረጃ እንደማይቀመጥ ተረድቻለሁ።",
    submittingReferral: "ሪፈራሉን በመላክ ላይ...",
    submitReferralBtn: "በፈቃድ ላይ የተመሠረተ ሪፈራል ላክ",
    errSelectService: "እባክዎ ተሳታፊ የድጋፍ አገልግሎት ይምረጡ።",
    errConsentRequired:
      "ስም-አልባ ሪፈራልዎን ከተመረጠው አገልግሎት ጋር ለማጋራት ግልጽ ፈቃድ ያስፈልጋል።",
    // Status page
    statusTitle: "የሪፈራል ሁኔታን አረጋግጥ",
    statusSubtitle:
      "የሪፈራልዎን ወቅታዊ ሁኔታ ለማየት ስም-አልባ መለያ ኮድዎን (MLU-XXXX) ያስገቡ።",
    loadingStatus: "የሁኔታ መፈለጊያን በመጫን ላይ...",
    anonCodeLabel: "ስም-አልባ መለያ ኮድ",
    checkingBtn: "በማረጋገጥ ላይ...",
    checkBtn: "ሁኔታን አረጋግጥ",
    errEnterCode: "እባክዎ መለያ ኮድዎን ያስገቡ (ለምሳሌ MLU-4F2A)።",
    refCodeLabel: "መለያ ኮድ",
    serviceField: "አገልግሎት",
    submittedField: "የተላከበት ጊዜ",
    browseServicesLink: "← የድጋፍ አገልግሎቶችን ይመልከቱ",
    // Admin page
    adminBrand: "ጥላ አስተዳዳሪ",
    adminTitle: "የድጋፍ አገልግሎቶች አስተዳደር",
    publicDirectoryBtn: "የሕዝብ ማውጫ",
    signOutBtn: "ውጣ",
    adminSignInTitle: "የአስተዳዳሪ መግቢያ",
    adminSignInDesc:
      "የድጋፍ አገልግሎቶችን ለማስተዳደር የተጠቃሚ ስም እና ባለ 4-አሃዝ ፒን ያስገቡ።",
    usernameLabel: "የተጠቃሚ ስም",
    pinLabel: "ባለ 4-አሃዝ ፒን",
    signingInBtn: "በመግባት ላይ...",
    signInBtn: "ግባ",
    addServiceTitle: "አዲስ የድጋፍ አገልግሎት ጨምር",
    serviceNameLabel: "የአገልግሎት ስም",
    categoryLabel: "ምድብ",
    cityWoredaLabel: "ከተማ / ወረዳ",
    phoneOptionalLabel: "ስልክ (አማራጭ)",
    hoursOptionalLabel: "ሰዓታት (አማራጭ)",
    languagesCommaLabel: "ቋንቋዎች (በኮማ የተለዩ)",
    publicLocationNoteLabel: "የቦታ ማስታወሻ",
    shelterHiddenAuto: "ለመጠለያ ቤቶች በራስ-ሰር ይደበቃል",
    descriptionLabel: "መግለጫ",
    acceptsReferralsCheck: "በኦንላይን ሪፈራል ይቀበላል (አገልግሎቱ ከተስማማ ብቻ ይምረጡ)",
    markDemoCheck: "የማሳያ (Demo) መረጃ አድርግ",
    savingBtn: "በማስቀመጥ ላይ...",
    createServiceBtn: "አገልግሎት ፍጠር",
    activeServicesTitle: "ንቁ አገልግሎቶች",
    disableReferrals: "ሪፈራል አቁም",
    enableReferrals: "ሪፈራል ፍቀድ",
    deactivateBtn: "አቦዝን",
  },
} as const;
