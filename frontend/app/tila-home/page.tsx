import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  HeartHandshake,
  LockKeyhole,
  MessageCircle,
  Phone,
  ShieldCheck,
  Signal,
  Sparkles,
} from "lucide-react";

const pathways = [
  {
    number: "01",
    icon: Phone,
    title: "No smartphone needed",
    description:
      "A simple *800# menu makes secure reporting available on any mobile phone.",
    href: "/ussd-sim",
    label: "Try the USSD flow",
  },
  {
    number: "02",
    icon: ShieldCheck,
    title: "Help, in one moment",
    description:
      "A discreet SOS signal creates an urgent case for a support partner to follow up.",
    href: "/flash-sos",
    label: "Open Flash SOS",
  },
  {
    number: "03",
    icon: MessageCircle,
    title: "Stay connected",
    description:
      "Continue the conversation with a support team through a familiar SMS-style chat.",
    href: "/sms-simulator",
    label: "Explore SMS chat",
  },
];

export default function Home() {
  return (
    <main>
      <section className="hero-section">
        <div className="hero-grid page-shell">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              A safer way to reach out
            </div>
            <h1>
              Tila: Safe reporting.
              <span className="text-teal"> Real support.</span>
            </h1>
            <p className="hero-description">
              Your voice matters. Report safely, find trusted help, and stay
              connected with people who are ready to listen.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary button-large" href="/ussd-sim">
                Try the USSD simulator <ArrowRight size={18} />
              </Link>
              <Link className="button button-secondary button-large" href="/dashboard">
                Partner dashboard <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="trust-note">
              <LockKeyhole size={15} strokeWidth={2} />
              Private by design <span className="trust-separator">·</span> Support
              at your pace
            </div>
          </div>

          <div className="hero-visual" aria-label="Feature phone showing the Tila USSD code">
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="visual-sticker sticker-top">
              <ShieldCheck size={17} />
              Private & secure
            </div>
            <div className="feature-phone">
              <div className="phone-speaker" />
              <div className="phone-camera" />
              <div className="feature-screen">
                <div className="phone-status">
                  <span>TILA</span>
                  <span className="phone-status-right">
                    <Signal size={11} /> 100%
                  </span>
                </div>
                <div className="phone-screen-content">
                  <span className="phone-screen-mark">
                    <HeartHandshake size={20} />
                  </span>
                  <span className="phone-screen-greeting">Welcome to Tila</span>
                  <span className="phone-screen-label">Your safety comes first.</span>
                  <span className="dial-code">Dial *800#</span>
                </div>
                <div className="phone-softkeys">
                  <span>Call</span>
                  <span>Menu</span>
                </div>
              </div>
              <div className="phone-controls">
                <div className="phone-control-row">
                  <span className="phone-softkey" />
                  <span className="phone-nav-key"><span /></span>
                  <span className="phone-softkey" />
                </div>
                <div className="phone-keypad">
                  {[
                    ["1", ""],
                    ["2", "ABC"],
                    ["3", "DEF"],
                    ["4", "GHI"],
                    ["5", "JKL"],
                    ["6", "MNO"],
                    ["7", "PQRS"],
                    ["8", "TUV"],
                    ["9", "WXYZ"],
                    ["*", "+"],
                    ["0", "_"],
                    ["#", ""],
                  ].map(([digit, letters]) => (
                    <span className="phone-key" key={digit}>
                      {digit}<small>{letters}</small>
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="visual-sticker sticker-bottom">
              <Sparkles size={16} />
              Here when you need us
            </div>
            <div className="hero-visual-caption">
              <span className="caption-dot" />
              Works on any mobile phone
            </div>
          </div>
        </div>
      </section>

      <section className="pathways-section page-shell">
        <div className="section-heading">
          <div>
            <span className="section-kicker">Support that meets you where you are</span>
            <h2>One safe place. Many ways to get help.</h2>
          </div>
          <p>
            Choose the way that feels right. Tila helps connect people to
            compassionate, local support.
          </p>
        </div>
        <div className="pathway-grid">
          {pathways.map(({ number, icon: Icon, title, description, href, label }) => (
            <article className="pathway-card" key={number}>
              <div className="pathway-card-top">
                <span className="pathway-number">{number}</span>
                <span className="pathway-icon"><Icon size={20} /></span>
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
              <Link className="text-link" href={href}>
                {label} <ArrowRight size={15} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="closing-banner page-shell">
        <div className="closing-icon"><HeartHandshake size={24} /></div>
        <div>
          <h2>You are not alone.</h2>
          <p>Start when you are ready. You are in control of what you share.</p>
        </div>
        <Link className="button button-light" href="/ussd-sim">
          Get started <ArrowRight size={17} />
        </Link>
      </section>
    </main>
  );
}
