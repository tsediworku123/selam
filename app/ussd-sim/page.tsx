"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, HeartHandshake, Phone, ShieldCheck } from "lucide-react";
import { useReports } from "@/context/ReportContext";
import Turnstile from "@/components/Turnstile";
import type { HelpResource } from "@/lib/help/types";

const incidentTypes = {
  "1": "Physical violence",
  "2": "Harassment / Online abuse",
  "3": "Early / Forced marriage",
  "4": "Other",
} as const;

const regionsByKey: Record<string, string> = {
  "1": "Addis Ababa",
  "2": "Oromia",
  "3": "Amhara",
  "4": "Tigray",
  "5": "Other Regions",
};

const cityMenus: Record<
  string,
  { label: "Sub-city" | "City"; manualKey: string; cities: Record<string, string> }
> = {
  "Addis Ababa": {
    label: "Sub-city",
    manualKey: "12",
    cities: {
      "1": "Bole",
      "2": "Yeka",
      "3": "Kirkos",
      "4": "Arada",
      "5": "Gulele",
      "6": "Lideta",
      "7": "Kolfe Keranio",
      "8": "Nifas Silk-Lafto",
      "9": "Akaki Kality",
      "10": "Addis Ketema",
      "11": "Lemi Kura",
    },
  },
  Oromia: {
    label: "City",
    manualKey: "6",
    cities: {
      "1": "Goba",
      "2": "Adama",
      "3": "Jimma",
      "4": "Bishoftu",
      "5": "Shashamane",
    },
  },
  Amhara: {
    label: "City",
    manualKey: "5",
    cities: {
      "1": "Bahir Dar",
      "2": "Gondar",
      "3": "Dessie",
      "4": "Debre Birhan",
    },
  },
  Tigray: {
    label: "City",
    manualKey: "5",
    cities: {
      "1": "Mekelle",
      "2": "Axum",
      "3": "Adigrat",
      "4": "Shire",
    },
  },
  "Other Regions": {
    label: "City",
    manualKey: "6",
    cities: {
      "1": "Hawassa",
      "2": "Dire Dawa",
      "3": "Jigjiga",
      "4": "Semera",
      "5": "Gambela",
    },
  },
};

const keypad = [
  ["1", ""], ["2", "ABC"], ["3", "DEF"],
  ["4", "GHI"], ["5", "JKL"], ["6", "MNO"],
  ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"],
  ["*", ""], ["0", "+"], ["#", ""],
];

const t9Letters: Record<string, string> = {
  "2": "abc",
  "3": "def",
  "4": "ghi",
  "5": "jkl",
  "6": "mno",
  "7": "pqrs",
  "8": "tuv",
  "9": "wxyz",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHelpResource(value: unknown): value is HelpResource {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.category === "string" &&
    (typeof value.description === "string" || value.description === null) &&
    typeof value.region === "string" &&
    typeof value.cityOrWoreda === "string" &&
    (typeof value.phone === "string" || value.phone === null) &&
    (typeof value.hours === "string" || value.hours === null) &&
    ((Array.isArray(value.languages) &&
      value.languages.every((language) => typeof language === "string")) ||
      value.languages === null) &&
    (typeof value.publicLocationNote === "string" ||
      value.publicLocationNote === null) &&
    typeof value.acceptsReferrals === "boolean"
  );
}

function isHelpResourceResponse(value: unknown): value is { resources: HelpResource[] } {
  return (
    isRecord(value) &&
    Array.isArray(value.resources) &&
    value.resources.every(isHelpResource)
  );
}

function getDialableNumbers(value: string) {
  return value
    .split(/\s*(?:\/|;|,|\bor\b)\s*/i)
    .map((number) => {
      const digits = number.replace(/\D/g, "");
      const dialNumber = number.trim().startsWith("+")
        ? `+${digits}`
        : digits;
      return { label: number.trim(), dialNumber };
    })
    .filter(({ dialNumber }) => {
      const digits = dialNumber.replace(/\D/g, "");
      return digits.length >= 3 && digits.length <= 15;
    });
}

export default function UssdSimulatorPage() {
  const { addReport } = useReports();
  const [currentScreen, setCurrentScreen] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9>(1);
  const [inputBuffer, setInputBuffer] = useState("");
  const [category, setCategory] = useState("");
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [helpLookupMode, setHelpLookupMode] = useState(false);
  const [selectedRegion, setSelectedRegion] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [typedLocation, setTypedLocation] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [callingPolice, setCallingPolice] = useState(false);
  const [selectedHelp, setSelectedHelp] = useState("");
  const [helpServices, setHelpServices] = useState<HelpResource[]>([]);
  const [helpLoading, setHelpLoading] = useState(false);
  const [helpError, setHelpError] = useState<string | null>(null);
  const [selectedTip, setSelectedTip] = useState("");
  const [exited, setExited] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const callTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const helpRequestRef = useRef(0);
  const lastT9PressRef = useRef<{
    key: string;
    timestamp: number;
    letterIndex: number;
  } | null>(null);

  useEffect(
    () => () => {
      if (callTimerRef.current) clearTimeout(callTimerRef.current);
    },
    [],
  );

  const fetchHelpServices = useCallback(async (region: string, city: string) => {
    const requestId = ++helpRequestRef.current;
    setHelpServices([]);
    setSelectedHelp("");
    setHelpError(null);
    setHelpLoading(true);

    try {
      const params = new URLSearchParams({ region, city });
      const response = await fetch(`/api/help-resources?${params}`, {
        cache: "no-store",
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("The help directory returned an unreadable response.");
      }

      if (!response.ok) {
        const message =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Unable to load help contacts right now.";
        throw new Error(message);
      }
      if (!isHelpResourceResponse(payload)) {
        throw new Error("The help directory returned invalid contact details.");
      }

      if (requestId === helpRequestRef.current) {
        setHelpServices(payload.resources);
      }
    } catch (error) {
      if (requestId === helpRequestRef.current) {
        setHelpError(
          error instanceof Error
            ? error.message
            : "Unable to load help contacts right now.",
        );
      }
    } finally {
      if (requestId === helpRequestRef.current) setHelpLoading(false);
    }
  }, []);

  const startReport = useCallback(() => {
    helpRequestRef.current += 1;
    setExited(false);
    setCategory("");
    setEmergencyMode(false);
    setHelpLookupMode(false);
    setHelpServices([]);
    setHelpError(null);
    setHelpLoading(false);
    setSelectedRegion("");
    setSelectedCity("");
    setIsTyping(false);
    setTypedLocation("");
    setEmergencyPhone("");
    setTrackingCode("");
    setCaptchaToken(null);
    setIdempotencyKey(crypto.randomUUID());
    setSubmissionError(null);
    setInputBuffer("");
    lastT9PressRef.current = null;
    setCurrentScreen(2);
  }, []);

  const submitReport = useCallback(async (
    region: string,
    city: string,
    phoneNumber?: string,
  ) => {
    const safeRegion = region.trim();
    const safeCity = city.trim();
    const reportLocation = `${safeRegion} / ${safeCity}`;
    if (!safeRegion || !safeCity || submittingRef.current) return;
    if (process.env.NODE_ENV === "production" && !captchaToken) {
      setSubmissionError("Complete the human-verification check to submit.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmissionError(null);
    const requestKey = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(requestKey);
    try {
      const report = await addReport({
        source: "USSD",
        category: emergencyMode ? "SOS EMERGENCY" : category,
        location: reportLocation,
        region: safeRegion,
        city: safeCity,
        phoneNumber,
        captchaToken: captchaToken ?? undefined,
      }, requestKey);
      setTrackingCode(report.trackingCode);
      setCurrentScreen(6);
      setInputBuffer("");
      setCaptchaToken(null);
      setIdempotencyKey(null);
    } catch (error) {
      setSubmissionError(
        error instanceof Error ? error.message : "Unable to submit your report.",
      );
      setCaptchaToken(null);
      setCaptchaResetKey((current) => current + 1);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [addReport, captchaToken, category, emergencyMode, idempotencyKey]);

  const choose = useCallback((choice: string) => {
    setInputBuffer("");
    if (currentScreen === 1) {
      if (choice === "1") startReport();
      if (choice === "2") {
        setExited(false);
        setHelpLookupMode(true);
        setEmergencyMode(false);
        setSelectedRegion("");
        setSelectedCity("");
        setHelpServices([]);
        setHelpError(null);
        setSelectedHelp("");
        setCurrentScreen(4);
      }
      if (choice === "3") {
        setExited(false);
        setSelectedTip("");
        setCurrentScreen(8);
      }
      if (choice === "4") setExited(true);
      return;
    }

    if (currentScreen === 2) {
      if (choice === "1") {
        setHelpLookupMode(false);
        setEmergencyMode(true);
        setCategory("SOS EMERGENCY");
        setSelectedRegion("");
        setSelectedCity("");
        setEmergencyPhone("");
        setCallingPolice(true);
        callTimerRef.current = setTimeout(() => {
          setCallingPolice(false);
          setCurrentScreen(4);
        }, 3000);
      }
      if (choice === "2") {
        setHelpLookupMode(false);
        setEmergencyMode(false);
        setCurrentScreen(3);
      }
      if (choice === "0") {
        setHelpLookupMode(false);
        setEmergencyMode(false);
        setCurrentScreen(1);
      }
      return;
    }

    if (currentScreen === 3) {
      if (choice === "0") {
        setCurrentScreen(2);
        return;
      }
      if (choice in incidentTypes) {
        setCategory(incidentTypes[choice as keyof typeof incidentTypes]);
        setCurrentScreen(4);
      }
      return;
    }

    if (currentScreen === 4) {
      if (choice === "0") {
        if (helpLookupMode) {
          setHelpLookupMode(false);
          setCurrentScreen(1);
        } else if (emergencyMode) {
          setEmergencyMode(false);
          setCategory("");
          setCurrentScreen(2);
        } else {
          setCurrentScreen(3);
        }
      } else {
        if (choice in regionsByKey) {
          setSelectedRegion(regionsByKey[choice]);
          setSelectedCity("");
          setTypedLocation("");
          setIsTyping(false);
          lastT9PressRef.current = null;
          setCurrentScreen(5);
        }
      }
      return;
    }

    if (currentScreen === 5) {
      const cityMenu = cityMenus[selectedRegion];
      if (choice === "0") {
        setCurrentScreen(4);
        setSelectedCity("");
        setTypedLocation("");
        setIsTyping(false);
        lastT9PressRef.current = null;
      } else if (cityMenu && choice === cityMenu.manualKey) {
        setTypedLocation("");
        lastT9PressRef.current = null;
        setIsTyping(true);
      } else {
        const city = cityMenu?.cities[choice];
        if (city) {
          setSelectedCity(city);
          setIsTyping(false);
          if (helpLookupMode) {
            setCurrentScreen(7);
            void fetchHelpServices(selectedRegion, city);
          } else if (emergencyMode) {
            setEmergencyPhone("");
            setCurrentScreen(9);
            void fetchHelpServices(selectedRegion, city);
          } else {
            void fetchHelpServices(selectedRegion, city);
            void submitReport(selectedRegion, city);
          }
        }
      }
      return;
    }

    if (currentScreen === 6) {
      if (choice === "1") {
        setCurrentScreen(1);
        setExited(false);
      }
      return;
    }

    if (currentScreen === 7) {
      if (choice === "0") {
        setCurrentScreen(5);
        setSelectedHelp("");
      } else {
        const selected = helpServices.slice(0, 3)[Number(choice) - 1];
        if (selected) setSelectedHelp(selected.id);
      }
      return;
    }

    if (currentScreen === 8) {
      if (choice === "0") {
        setCurrentScreen(1);
        setSelectedTip("");
      } else {
        const tips: Record<string, string> = {
          "1": "Keep a trusted friend informed.",
          "2": "Save emergency numbers.",
          "3": "Trust your instincts.",
        };
        setSelectedTip(tips[choice] ?? "");
      }
    }
  }, [
    currentScreen,
    emergencyMode,
    fetchHelpServices,
    helpLookupMode,
    helpServices,
    selectedRegion,
    startReport,
    submitReport,
  ]);

  const handleSelect = useCallback(() => {
    if (isSubmitting || callingPolice) return;
    if (currentScreen === 5 && isTyping) {
      const enteredCity = typedLocation.trim();
      if ((emergencyMode || helpLookupMode) && !enteredCity) {
        setSubmissionError("Enter your city or town to continue.");
        return;
      }
      const city = enteredCity || "Anonymous";
      setSelectedCity(city);
      lastT9PressRef.current = null;
      if (helpLookupMode) {
        setSubmissionError(null);
        setCurrentScreen(7);
        void fetchHelpServices(selectedRegion, city);
      } else if (emergencyMode) {
        setEmergencyPhone("");
        setSubmissionError(null);
        setCurrentScreen(9);
        void fetchHelpServices(selectedRegion, city);
      } else {
        setIsTyping(false);
        void fetchHelpServices(selectedRegion, city);
        void submitReport(selectedRegion, city);
      }
      return;
    }
    if (currentScreen === 9) {
      const phoneNumber = emergencyPhone.trim().replace(/[\s()-]/g, "");
      if (!/^\+?[0-9]{7,15}$/.test(phoneNumber)) {
        setSubmissionError("Enter a valid phone number, including its country code if possible.");
        return;
      }
      void submitReport(selectedRegion, selectedCity, phoneNumber);
      return;
    }
    choose(inputBuffer);
  }, [
    callingPolice,
    choose,
    currentScreen,
    emergencyMode,
    fetchHelpServices,
    helpLookupMode,
    emergencyPhone,
    inputBuffer,
    isSubmitting,
    isTyping,
    selectedRegion,
    selectedCity,
    submitReport,
    typedLocation,
  ]);

  const handleKeyPress = useCallback((key: string) => {
    if (isSubmitting || callingPolice) return;
    if (currentScreen === 9) {
      if (key === "*") {
        setEmergencyPhone((current) => current.slice(0, -1));
        setSubmissionError(null);
      } else if (/^[0-9]$/.test(key)) {
        setEmergencyPhone((current) =>
          current.length < 20 ? `${current}${key}` : current,
        );
        setSubmissionError(null);
      } else if (key === "#") {
        handleSelect();
      }
      return;
    }

    if (currentScreen === 5 && isTyping) {
      if (key === "*") {
        lastT9PressRef.current = null;
        setTypedLocation((current) => current.slice(0, -1));
        setInputBuffer((current) => current.slice(0, -1));
      } else if (key === "0") {
        lastT9PressRef.current = null;
        setTypedLocation((current) =>
          current && !current.endsWith(" ") ? `${current} ` : current,
        );
        setInputBuffer((current) => `${current}0`.slice(-40));
      } else if (key === "#") {
        handleSelect();
      } else if (t9Letters[key]) {
        const letters = t9Letters[key];
        const now = Date.now();
        const previous = lastT9PressRef.current;
        const cycleExistingLetter =
          previous?.key === key &&
          now - previous.timestamp < 2_000 &&
          typedLocation.length > 0;
        if (typedLocation.length >= 70 && !cycleExistingLetter) return;

        const letterIndex = cycleExistingLetter && previous
          ? (previous.letterIndex + 1) % letters.length
          : 0;
        lastT9PressRef.current = { key, timestamp: now, letterIndex };
        if (cycleExistingLetter) {
          setTypedLocation((current) =>
            `${current.slice(0, -1)}${letters[letterIndex]}`,
          );
        } else {
          setTypedLocation((current) => `${current}${letters[letterIndex]}`);
        }
        setInputBuffer((current) => `${current}${key}`.slice(-40));
      } else if (/^[a-z]$/i.test(key)) {
        lastT9PressRef.current = null;
        const letter = key.toLowerCase();
        setTypedLocation((current) => `${current}${letter}`.slice(0, 70));
        setInputBuffer((current) => `${current}${letter}`.slice(-40));
      }
      return;
    }

    if (key === "*") return;
    if (key === "#") {
      handleSelect();
      return;
    }
    if (key === "0" && currentScreen !== 5) {
      choose("0");
      return;
    }
    setInputBuffer((current) => `${current}${key}`.slice(-40));
  }, [
    callingPolice,
    choose,
    currentScreen,
    handleSelect,
    isSubmitting,
    isTyping,
    typedLocation,
  ]);

  useEffect(() => {
    if (currentScreen !== 9 && (currentScreen !== 5 || !isTyping)) return;

    const handlePhysicalKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (currentScreen === 9) {
        if (/^[0-9]$/.test(key)) {
          event.preventDefault();
          handleKeyPress(key);
        } else if (event.key === "Backspace") {
          event.preventDefault();
          handleKeyPress("*");
        } else if (event.key === "Enter") {
          event.preventDefault();
          handleSelect();
        }
        return;
      }
      if (/^[2-9]$/.test(key) || /^[a-z]$/.test(key)) {
        event.preventDefault();
        handleKeyPress(key);
      } else if (event.key === " ") {
        event.preventDefault();
        handleKeyPress("0");
      } else if (event.key === "Backspace") {
        event.preventDefault();
        handleKeyPress("*");
      } else if (event.key === "Enter") {
        event.preventDefault();
        handleSelect();
      }
    };

    window.addEventListener("keydown", handlePhysicalKeyDown);
    return () => window.removeEventListener("keydown", handlePhysicalKeyDown);
  }, [currentScreen, handleKeyPress, handleSelect, isTyping]);

  const goBack = () => {
    if (isSubmitting) return;
    if (callingPolice) {
      if (callTimerRef.current) clearTimeout(callTimerRef.current);
      setCallingPolice(false);
      setEmergencyMode(false);
      setCategory("");
      setCurrentScreen(2);
      setInputBuffer("");
      return;
    }
    if (currentScreen === 3) setCurrentScreen(2);
    else if (currentScreen === 4) {
      if (helpLookupMode) {
        setHelpLookupMode(false);
        setCurrentScreen(1);
      } else if (emergencyMode) {
        setEmergencyMode(false);
        setCategory("");
        setCurrentScreen(2);
      } else {
        setCurrentScreen(3);
      }
    } else if (currentScreen === 9) {
      setCurrentScreen(5);
      setEmergencyPhone("");
      setSubmissionError(null);
    } else if (currentScreen === 7 && helpLookupMode) {
      setCurrentScreen(5);
      setSelectedHelp("");
    } else if (currentScreen === 5) {
      setCurrentScreen(4);
      setSelectedCity("");
      setTypedLocation("");
      setIsTyping(false);
      lastT9PressRef.current = null;
    } else if (currentScreen === 2) {
      setEmergencyMode(false);
      setCurrentScreen(1);
    } else if (currentScreen !== 1) setCurrentScreen(1);
    setInputBuffer("");
    setSelectedHelp("");
    setSelectedTip("");
  };

  const selectedHelpService = helpServices.find(
    (service) => service.id === selectedHelp,
  );
  const isReportLocationStep =
    currentScreen === 5 &&
    Boolean(selectedCity) &&
    !emergencyMode &&
    !helpLookupMode;
  const showPoliceContacts = currentScreen === 6 || isReportLocationStep;
  const displayedHelpServices = showPoliceContacts
    ? helpServices.filter(
        (service) =>
          service.category.toLowerCase().includes("police") ||
          service.name.toLowerCase().includes("police"),
      )
    : helpServices;
  const helpResultText = helpLoading
    ? "Searching the help directory..."
    : helpError
      ? "Help contacts could not be loaded."
      : helpServices.length === 0
        ? "No active contacts are listed for this location."
        : helpServices
            .slice(0, 3)
            .map((service, index) =>
              `${index + 1}. ${service.category}: ${service.name}\n${service.phone ?? "Phone not listed"}`,
            )
            .join("\n\n");

  let screenText = "";
  if (callingPolice) {
    screenText = "Simulating an emergency call...\n\nThis prototype cannot contact police. Next, enter your location and phone number.";
  } else if (exited) {
    screenText = "Thank you for using Tila.\nYou can dial *800# again whenever you need support.";
  } else if (currentScreen === 1) {
    screenText = "Welcome to Tila. Your safety is our priority.\n\n1. Report an incident\n2. Find help near me\n3. Safety tips & rights\n4. Exit";
  } else if (currentScreen === 2) {
    screenText = "Report an Incident.\nAre you in immediate danger?\n\n1. Yes (Call Police)\n2. No, but I need help\n0. Back";
  } else if (currentScreen === 3) {
    screenText = "What is the nature of the incident?\n\n1. Physical violence\n2. Harassment / Online abuse\n3. Early / Forced marriage\n4. Other\n0. Back";
  } else if (currentScreen === 4) {
    screenText = "Select your Region:\n1. Addis Ababa\n2. Oromia\n3. Amhara\n4. Tigray\n5. Other Regions\n0. Back";
  } else if (currentScreen === 5 && isTyping) {
    const action = helpLookupMode
      ? "find help"
      : emergencyMode
        ? "continue"
        : "submit";
    screenText = `Write your City / Town:\n[ ${typedLocation} ]\n(Press Select to ${action})`;
  } else if (currentScreen === 5) {
    const cityMenu = cityMenus[selectedRegion];
    screenText = cityMenu
      ? `Select ${cityMenu.label}:\n${Object.entries(cityMenu.cities)
          .map(([key, city]) => `${key}. ${city}`)
          .join("\n")}\n${cityMenu.manualKey}. Other / Type manually\n0. Back`
      : "Select a region first.\n0. Back";
  } else if (currentScreen === 6) {
    screenText = `${emergencyMode ? "Emergency report submitted securely." : "Thank you. Your report is secure."}\n\nYour tracking code is: ${trackingCode}\nKeep this code to follow up with the support team.\nArea: ${selectedRegion} / ${selectedCity}\n\n1. Exit`;
  } else if (currentScreen === 7) {
    screenText = `Find Help Near You:\n${selectedCity}, ${selectedRegion}\n\n${helpResultText}\n0. Back${selectedHelpService ? `\n\n${selectedHelpService.name}\n${selectedHelpService.phone ?? "Phone not listed"}` : ""}`;
  } else if (currentScreen === 8) {
    screenText = `Safety Tips:\n\n1. Keep a trusted friend informed.\n2. Save emergency numbers.\n3. Trust your instincts.\n0. Back${selectedTip ? `\n\n${selectedTip}` : ""}`;
  } else if (currentScreen === 9) {
    screenText = `Emergency contact phone:\n[ ${emergencyPhone} ]\nEnter the number support can safely use to contact you.\nPress Select to submit the emergency report.`;
  }

  return (
    <main className="page-section">
      <div className="page-shell">
        <div className="page-heading">
          <span className="eyebrow-small"><Phone size={13} /> USSD experience</span>
          <h1>Try the *800# flow</h1>
          <p>
            Explore a private, simple reporting experience designed to work on
            any mobile phone. Choose menu options on the keypad or type them below.
          </p>
        </div>

        <div className="ussd-layout">
          <section aria-label="Interactive feature phone simulator">
            <div className="sim-phone">
              <div className="sim-earpiece" />
              <div aria-live="polite" className="sim-phone-screen">
                <div className="sim-screen-status">
                  <span>TILA</span><span>◉ 4G ▰</span>
                </div>
                <div className="sim-screen-message">
                  {currentScreen === 6 && (
                    <strong><Check size={12} style={{ display: "inline", verticalAlign: "middle" }} /> Securely submitted</strong>
                  )}
                  {screenText}
                  {!callingPolice && !exited && inputBuffer && (
                    <div className="mt-2 border-t border-emerald-900/20 pt-1 text-[10px]">
                      Selection: {inputBuffer}
                    </div>
                  )}
                  {(currentScreen === 5 || currentScreen === 9) && isSubmitting && (
                    <div className="mt-2 border-t border-emerald-900/20 pt-1 text-[10px]">
                      Sending your report securely…
                    </div>
                  )}
                </div>
                <div className="sim-softkeys">
                  <span>Back</span>
                  <button
                    disabled={isSubmitting || callingPolice}
                    onClick={handleSelect}
                    style={{
                      padding: 0,
                      border: 0,
                      color: "inherit",
                      background: "transparent",
                      cursor: "pointer",
                      font: "inherit",
                    }}
                    type="button"
                  >
                    Select
                  </button>
                </div>
              </div>
              <div aria-label="Phone keypad" className="sim-keypad">
                {keypad.map(([digit, letters]) => (
                  <button
                    aria-label={`Press ${digit}`}
                    className="sim-key"
                    key={digit}
                    onClick={() => handleKeyPress(digit)}
                    type="button"
                  >
                    {digit}<small>{letters}</small>
                  </button>
                ))}
                <button className="sim-key sim-key-action" onClick={goBack} type="button">Back</button>
                <button className="sim-key sim-key-action" onClick={handleSelect} type="button">OK</button>
                <button
                  aria-label="Clear selection"
                  className="sim-key sim-key-action"
                  onClick={() => {
                    setInputBuffer("");
                    if (currentScreen === 5 && isTyping) {
                      lastT9PressRef.current = null;
                      setTypedLocation("");
                    }
                    if (currentScreen === 9) {
                      setEmergencyPhone("");
                      setSubmissionError(null);
                    }
                  }}
                  type="button"
                >
                  C
                </button>
              </div>
              {(currentScreen === 5 || currentScreen === 9) && (
                <div className="sim-controls">
                  <Turnstile
                    onTokenChange={setCaptchaToken}
                    resetKey={captchaResetKey}
                  />
                  {currentScreen === 5 && isTyping && (
                    <>
                      <label className="sim-input-label" htmlFor="ussd-manual-city">
                        Or type your city / town
                      </label>
                      <input
                        autoComplete="address-level2"
                        className="sim-text-input"
                        id="ussd-manual-city"
                        maxLength={70}
                        onChange={(event) => {
                          lastT9PressRef.current = null;
                          setTypedLocation(event.target.value);
                          setInputBuffer("");
                        }}
                        placeholder="Type your location"
                        type="text"
                        value={typedLocation}
                      />
                      <div className="sim-hint">
                        Tap repeatedly to cycle letters. 0=space · *=erase
                      </div>
                    </>
                  )}
                  {currentScreen === 9 && (
                    <>
                      <label className="sim-input-label" htmlFor="ussd-emergency-phone">
                        Emergency contact phone number
                      </label>
                      <input
                        autoComplete="tel"
                        className="sim-text-input"
                        id="ussd-emergency-phone"
                        inputMode="tel"
                        maxLength={20}
                        disabled={isSubmitting}
                        onChange={(event) => {
                          setEmergencyPhone(event.target.value);
                          setSubmissionError(null);
                        }}
                        placeholder="+251 9..."
                        type="tel"
                        value={emergencyPhone}
                      />
                      <div className="sim-hint">
                        This number is shared with authorized support partners only.
                      </div>
                    </>
                  )}
                  {submissionError && <p className="captcha-error" role="alert">{submissionError}</p>}
                </div>
              )}
              {submissionError && currentScreen !== 5 && currentScreen !== 9 && (
                <p className="captcha-error" role="alert">{submissionError}</p>
              )}
            </div>
            {(currentScreen === 7 ||
              (currentScreen === 9 && emergencyMode) ||
              isReportLocationStep ||
              currentScreen === 6) && (
              <section
                aria-live="polite"
                aria-label={
                  showPoliceContacts
                    ? "Location-based police contacts"
                    : "Location-based help contacts"
                }
                className="mt-5 space-y-3"
              >
                <h2 className="text-lg font-semibold text-slate-900">
                  {showPoliceContacts ? "Police contacts" : "Help"} near{" "}
                  {selectedCity}, {selectedRegion}
                </h2>
                {helpLoading && (
                  <p className="text-sm text-slate-600">
                    {showPoliceContacts
                      ? "Looking up nearby police contacts…"
                      : "Searching the help directory…"}
                  </p>
                )}
                {helpError && (
                  <p className="text-sm text-red-700" role="alert">{helpError}</p>
                )}
                {!helpLoading && !helpError && displayedHelpServices.length === 0 && (
                  <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                    {showPoliceContacts
                      ? "No active police phone numbers are listed for this location."
                      : "No active help contacts are listed for this location yet."}
                  </p>
                )}
                {displayedHelpServices.map((service) => {
                  const phoneNumbers = service.phone
                    ? getDialableNumbers(service.phone)
                    : [];
                  return (
                    <article
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                      key={service.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-slate-900">{service.name}</h3>
                          <p className="text-xs capitalize text-slate-600">
                            {service.category} · {service.cityOrWoreda}, {service.region}
                          </p>
                        </div>
                        {service.acceptsReferrals && (
                          <span className="rounded-full bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800">
                            Accepts referrals
                          </span>
                        )}
                      </div>
                      {service.description && (
                        <p className="mt-2 text-sm text-slate-700">{service.description}</p>
                      )}
                      {phoneNumbers.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-3">
                          {phoneNumbers.map((number, index) => (
                            <a
                              aria-label={`Call ${service.name} at ${number.label}`}
                              className="inline-flex items-center gap-2 font-semibold text-teal-800 underline"
                              href={`tel:${number.dialNumber}`}
                              key={`${number.dialNumber}-${index}`}
                            >
                              <Phone size={15} /> {number.label}
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-slate-600">
                          {service.phone || "Phone number not listed."}
                        </p>
                      )}
                      {service.hours && (
                        <p className="mt-2 text-sm text-slate-600">Hours: {service.hours}</p>
                      )}
                      {service.languages?.length ? (
                        <p className="mt-1 text-sm text-slate-600">
                          Languages: {service.languages.join(", ")}
                        </p>
                      ) : null}
                      {service.publicLocationNote && (
                        <p className="mt-2 text-sm text-slate-600">
                          Location: {service.publicLocationNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </section>
            )}
          </section>

          <aside className="sim-info">
            <span className="eyebrow-small"><HeartHandshake size={13} /> Safe by design</span>
            <h2>Simple steps. Your choice.</h2>
            <p>
              This simulator demonstrates how Tila can offer support through a
              familiar phone menu, without needing mobile data or a smartphone.
            </p>
            <div className="sim-step-list">
              <div className="sim-step"><span className="sim-step-number">1</span><span>Choose a menu option with a number key or type in the selection field.</span></div>
              <div className="sim-step"><span className="sim-step-number">2</span><span>Share only the general information needed to connect you with help.</span></div>
              <div className="sim-step"><span className="sim-step-number">3</span><span>Your case appears in the partner dashboard immediately.</span></div>
            </div>
            <div className="safety-note">
              <ShieldCheck size={17} />
              <span>If you are in immediate danger, use your local emergency number. The police option in this demo is simulated and does not place a real call.</span>
            </div>
            <Link className="text-link" href="/dashboard">View the partner dashboard <ArrowRight size={14} /></Link>
          </aside>
        </div>
      </div>
    </main>
  );
}
