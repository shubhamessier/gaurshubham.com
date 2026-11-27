import { useState, useRef, useLayoutEffect, useEffect } from "react";
import "@/App.css";
import Lenis from "lenis";
import { Toaster, toast } from "sonner";
import SitePet from "@/SitePet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  profile,
  about,
  experience,
  projects,
  openSource,
  skills,
  education,
  connect,
  personal,
  contactClosing,
} from "@/data";

// SitePet (pikachu) companion widget - local dev only, hidden on the deployed site.
const SHOW_SITE_PET = ["localhost", "127.0.0.1"].includes(window.location.hostname);

const poke = (topic) => {
  window.dispatchEvent(new CustomEvent("sitepet:react", { detail: { topic } }));
};

/* Clean single-column section */
const Section = ({ id, title, children }) => (
  <section id={id} className="section">
    <div className="wrap">
      <h2 className="section-heading">{title}</h2>
      <div className="section-body">{children}</div>
    </div>
  </section>
);

const Hero = () => {
  const heroRef = useRef(null);

  // Centers the hero block within the viewport once, on load/resize, by
  // measuring only up to the "read the longer story" trigger - never the
  // collapsible content - so opening the story can't recompute (and shift)
  // this padding.
  useLayoutEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const trigger = hero.querySelector('[data-testid="personal-toggle"]');
    if (!trigger) return;

    const compute = () => {
      hero.style.paddingTop = "0px";
      const heroTop = hero.getBoundingClientRect().top;
      const triggerBottom = trigger.getBoundingClientRect().bottom;
      const contentHeight = triggerBottom - heroTop;
      const viewportHeight = window.innerHeight - 60; // minus sticky nav height
      const pad = Math.max(28, (viewportHeight - contentHeight) / 2);
      hero.style.paddingTop = `${Math.round(pad)}px`;
    };

    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);

  return (
    <header className="hero" ref={heroRef}>
      <div className="wrap">
        <h1 className="hero-title hero-enter hero-enter-1" data-testid="hero-heading">
          <span className="hero-title-line">Hey, I&apos;m Shubham.</span>
          <span className="hero-title-thesis">
            <em>I build systems that move internet capital markets.</em>
          </span>
        </h1>
        <p className="hero-sub hero-enter hero-enter-2">
          Researching execution systems, market microstructure, and on-chain
          infrastructure, and building the open-source tools beneath them.
        </p>

        <div className="hero-cta hero-enter hero-enter-3">
          <a
            href="#research"
            className="btn btn-solid"
            data-testid="hero-cta-research"
            onClick={() => poke("research")}
          >
            View Research <span className="arrow" aria-hidden="true">&rarr;</span>
          </a>
          <a
            href="#work"
            className="btn btn-ghost"
            data-testid="hero-cta-work"
            onClick={() => poke("work")}
          >
            Selected Work <span className="arrow" aria-hidden="true">&rarr;</span>
          </a>
          <a
            href="https://github.com/shubhamessier"
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost"
            data-testid="hero-cta-github"
            onClick={() => poke("github")}
          >
            GitHub <span className="arrow arrow-ext" aria-hidden="true">&#8599;</span>
          </a>
        </div>

        <div className="hero-panel hero-enter hero-enter-4">
          <div className="fact">
            <div className="fact-label">Currently</div>
            <div className="fact-value">
              <span className="status-dot" aria-hidden="true" />
              Open to quant &amp; research roles
            </div>
          </div>
          <div className="fact">
            <div className="fact-label">Focus</div>
            <div className="fact-value">Execution &middot; MEV &middot; Microstructure</div>
          </div>
        </div>

        <div className="hero-profile hero-enter hero-enter-5">
          <p className="lead">{about}</p>
        </div>

        <div className="hero-enter hero-enter-5">
          <LongerStory />
        </div>
      </div>
    </header>
  );
};

/* Collapsible long-form bio - lives inside Profile, not its own section */
const LongerStory = () => {
  const [open, setOpen] = useState(false);
  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) poke("story");
  };
  return (
    <div id="life" className="longer-story">
      <Collapsible open={open} onOpenChange={handleOpenChange} className="disclosure">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="disclosure-trigger"
            data-testid="personal-toggle"
          >
            <span className="disclosure-title">
              {open ? "The longer story" : "Read the longer story"}
            </span>
            <span
              className={`disclosure-sign${open ? " is-open" : ""}`}
              aria-hidden="true"
            >
              +
            </span>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="collapsible-content">
          <div className="longer-story-body">
            {personal.chapters.map((c) => (
              <div className="chapter" key={c.no}>
                <h3>{c.title}</h3>
                {c.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {c.books && (
                  <ul className="booklist">
                    {c.books.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            <div className="chapter">
              <h3>Timeline</h3>
              <div className="timeline-list">
                {personal.timeline.map((t, i) => (
                  <div className="tl-row" key={i}>
                    <div className="tl-year">{t.year}</div>
                    <div className="tl-text">{t.text}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="chapter">
              <h3>Life</h3>
              <div className="life-grid">
                <div className="life-card">
                  <div className="life-card-label">Hobbies</div>
                  <div className="life-card-items">
                    {personal.hobbies.map((h, i) => (
                      <span className="life-item" key={i}>
                        <span className="life-mark" aria-hidden="true">{h.icon}</span>
                        {h.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="life-card">
                  <div className="life-card-label">To do</div>
                  <div className="life-card-items">
                    {personal.todo.map((h, i) => (
                      <span className="life-item" key={i}>
                        <span className="life-mark" aria-hidden="true">{h.icon}</span>
                        {h.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="life-card life-card-wide">
                  <div className="life-card-label">To visit</div>
                  <div className="life-card-items">
                    {personal.countries.map((c, i) => (
                      <span className={`life-item${c.visited ? " life-item-visited" : ""}`} key={i}>
                        <span className="life-mark" aria-hidden="true">{c.flag}</span>
                        {c.name}
                        {c.visited && <span className="life-check" title="Already visited">&#10003;</span>}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [copiedKey, setCopiedKey] = useState(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return undefined;

    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.105,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1,
      anchors: {
        offset: -68,
        duration: 1.05,
      },
    });

    return () => {
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copy = (text, label, key, preview) => {
    try {
      navigator.clipboard?.writeText(text).catch(() => {});
    } catch (e) {
      /* clipboard unavailable */
    }
    setCopiedKey(key);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
    }, 1800);
    toast(`${label} copied`, { description: preview ?? text });
  };

  return (
    <div className="site">
      <Toaster position="bottom-right" />

      <nav className={`nav${scrolled ? " nav-scrolled" : ""}`} aria-label="Primary">
        <div className="wrap nav-inner">
          <a href="#top" className="nav-name" data-testid="nav-home" aria-label="Shubham Gaur Home">
            <b>SG</b>
          </a>
          <div className="nav-links">
            <a href="#work" className="nav-link" data-testid="nav-work" onClick={() => poke("work")}>Work</a>
            <a href="#research" className="nav-link hide-sm" data-testid="nav-research" onClick={() => poke("research")}>Research</a>
            <a href="#life" className="nav-link" data-testid="nav-life" onClick={() => poke("life")}>Personal</a>
            <a href="#contact" className="nav-link" data-testid="nav-contact" onClick={() => poke("contact")}>Contact</a>
          </div>
        </div>
      </nav>

      <div id="top" />
      <div className="opening">
        <Hero />
      </div>

      <main>
        {/* Experience */}
        <Section id="work" title="Work">
          {experience.map((e, i) => (
            <div className="entry" key={i} data-testid={`experience-${i}`}>
              <div className="entry-head">
                <div className="entry-title">
                  <span className="entry-role">{e.role}</span>
                  <span className="entry-company">{e.company}</span>
                </div>
                <div className="entry-when">
                  {e.period} &middot; {e.place}
                </div>
              </div>
              <ul className="entry-points">
                {e.points.map((p, j) => (
                  <li key={j}>{p}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>

        {/* Selected Projects */}
        <Section id="research" title="Selected Projects">
          {projects.map((p, i) => (
            <div className="work-item" key={i} data-testid={`project-${i}`}>
              <div className="work-title">
                {p.href ? (
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noreferrer"
                    className="work-link"
                  >
                    <span className="work-link-text">{p.title}</span>
                    <span className="ext-glyph" aria-hidden="true">&#8599;</span>
                  </a>
                ) : (
                  <span>{p.title}</span>
                )}
                <span className="work-ref">{p.stack}</span>
              </div>
              <p className="work-desc">{p.desc}</p>
              <div className="tags">
                {p.tags.map((t, j) => (
                  <span className="tag" key={j}>{t}</span>
                ))}
              </div>
            </div>
          ))}
        </Section>

        {/* Open Source */}
        <Section id="open-source" title="Open Source">
          {openSource.map((p, i) => (
            <div className="work-item" key={i} data-testid={`oss-${i}`}>
              <div className="work-title">
                {p.href ? (
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noreferrer"
                    className="work-link"
                  >
                    <span className="work-link-text">{p.title}</span>
                    <span className="ext-glyph" aria-hidden="true">&#8599;</span>
                  </a>
                ) : (
                  <span>{p.title}</span>
                )}
                {p.href ? (
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noreferrer"
                    className="work-ref work-ref-link"
                  >
                    {p.pr}
                  </a>
                ) : (
                  <span className="work-ref">{p.pr}</span>
                )}
              </div>
              <p className="work-desc">{p.desc}</p>
              <div className="tags">
                {p.tags.map((t, j) => (
                  <span className="tag" key={j}>{t}</span>
                ))}
              </div>
            </div>
          ))}
        </Section>

        {/* Skills */}
        <Section id="skills" title="Skills">
          {skills.map((s, i) => (
            <div className="skill-row" key={i}>
              <div className="skill-group">{s.group}</div>
              <div className="skill-items">{s.items}</div>
            </div>
          ))}
        </Section>

        {/* Education */}
        <Section id="education" title="Education">
          <div className="entry entry-first">
            <div className="entry-head">
              <div className="entry-title">
                <span className="entry-role">{education.school}</span>
                <span className="entry-company">{education.degree}</span>
              </div>
              <div className="entry-when">{education.period}</div>
            </div>
          </div>
          <div className="education-achievements">
            <div className="micro-label">Achievements</div>
            <ul className="entry-points">
              {education.achievements.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </Section>

        {/* Contact */}
        <Section id="contact" title="Let's work together">
          <p className="lead">{contactClosing}</p>

          <div className="connect-list">
            {connect.map((c, i) => (
              <a
                key={i}
                href={c.href}
                target={c.href.startsWith("http") ? "_blank" : undefined}
                rel={c.href.startsWith("http") ? "noreferrer" : undefined}
                className="connect-row"
                data-testid={`connect-${c.label.toLowerCase()}`}
              >
                <span className="connect-label">{c.label}</span>
                <span className="connect-value">
                  <span>{c.value}</span>
                  <span className="connect-arrow" aria-hidden="true">
                    {c.href.startsWith("http") ? "\u2197" : "\u2192"}
                  </span>
                </span>
              </a>
            ))}
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn btn-solid btn-morph"
              data-testid="copy-email-btn"
              onClick={() => {
                copy(profile.email, "Email", "email");
                poke("email");
              }}
            >
              <span
                className={`btn-state${copiedKey === "email" ? " is-hidden" : ""}`}
              >
                Copy Email
              </span>
              <span
                className={`btn-state btn-state-alt${copiedKey === "email" ? " is-active" : ""}`}
                aria-hidden={copiedKey !== "email"}
              >
                &#10003; Copied
              </span>
            </button>
            <a
              className="btn"
              href="https://cal.com/shubhamgaur"
              target="_blank"
              rel="noreferrer"
              data-testid="schedule-btn"
              onClick={() => poke("schedule")}
            >
              Schedule a Meeting
            </a>
            <button
              type="button"
              className="btn btn-morph"
              data-testid="copy-pgp-btn"
              onClick={() => {
                copy(
                  profile.pgpPublicKey,
                  "PGP key",
                  "pgp",
                  "Shubham Gaur <shubham.gaur7116@gmail.com>",
                );
                poke("pgp");
              }}
            >
              <span
                className={`btn-state${copiedKey === "pgp" ? " is-hidden" : ""}`}
              >
                Copy PGP Key
              </span>
              <span
                className={`btn-state btn-state-alt${copiedKey === "pgp" ? " is-active" : ""}`}
                aria-hidden={copiedKey !== "pgp"}
              >
                &#10003; Key Copied
              </span>
            </button>
          </div>
        </Section>
      </main>

      <footer className="footer">
        <div className="wrap">
          <p>&copy; 2026 Shubham Gaur, There&apos;s always something more..</p>
        </div>
      </footer>
      {SHOW_SITE_PET && <SitePet />}
    </div>
  );
}
