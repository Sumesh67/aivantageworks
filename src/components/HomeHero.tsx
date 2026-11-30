"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Product } from "@/lib/site";

/*
 * Home hero: dark canvas, glass surfaces, violet/teal accents, looping
 * "data slabs" artwork. Desktop is drawn on a 2048×1455 canvas scaled by --u
 * (see home-hero.css); smaller screens reflow to one column.
 *
 * Entrance: one Web Animations timeline, once, then static. An inline script
 * marks <html data-hh-anim> before first paint so nothing flashes; the effect
 * removes it once the timeline is running. Reduced motion skips all of it.
 */

type Kind = "rise" | "line" | "pop" | "lift" | "fade" | "art";

const KEYFRAMES: Record<Kind, Keyframe[]> = {
  rise: [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
  line: [{ transform: "translateY(110%)" }, { transform: "none" }],
  pop: [{ opacity: 0, transform: "translateY(12px) scale(0.985)" }, { opacity: 1, transform: "none" }],
  lift: [{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }],
  fade: [{ opacity: 0 }, { opacity: 1 }],
  art: [{ opacity: 0, transform: "scale(0.97)" }, { opacity: 1, transform: "none" }],
};

const DURATION: Record<Kind, number> = { rise: 700, line: 950, pop: 800, lift: 900, fade: 700, art: 1600 };
const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Props for one animated element: what kind of entrance, and when (ms). */
const enter = (kind: Kind, at: number) => ({ "data-in": kind, "data-at": at });

const PRE_PAINT = `try{if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.setAttribute("data-hh-anim","")}catch(e){}`;

const WORDMARK_STYLES = ["bi", "bi", "wide", "caps", "bi"] as const;

export function HomeHero({ products }: { products: Product[] }) {
  const root = useRef<HTMLElement>(null);
  const live = products.filter((p) => p.status === "Live").length;

  useEffect(() => {
    const el = root.current;
    const html = document.documentElement;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      html.removeAttribute("data-hh-anim");
      el.querySelector("video")?.pause();
      return;
    }
    const anims = Array.from(el.querySelectorAll<HTMLElement>("[data-in]"))
      .filter((n) => n.offsetParent !== null || n.getClientRects().length > 0)
      .map((n) => {
        const kind = n.dataset.in as Kind;
        return n.animate(KEYFRAMES[kind], {
          duration: DURATION[kind],
          delay: Number(n.dataset.at) || 0,
          easing: EASE,
          fill: "backwards",
        });
      });
    html.removeAttribute("data-hh-anim");
    return () => anims.forEach((a) => a.cancel());
  }, []);

  return (
    <section className="hh" ref={root} aria-label="Introduction">
      <script dangerouslySetInnerHTML={{ __html: PRE_PAINT }} />
      <div className="hh-grid" aria-hidden="true" />
      <div className="hh-canvas">
        {/* ---------- left column ---------- */}
        <div className="hh-copy">
          <h1 className="hh-h1">
            {["Practical AI", "for small", "businesses."].map((line, i) => (
              <span className="hh-mask" key={line}>
                <span className="hh-line" {...enter("line", 250 + i * 120)}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
          <p className="hh-sub" {...enter("rise", 720)}>
            We&apos;re a small studio. We find the work that eats your week and set up AI to take it off your plate.
          </p>
          <div className="hh-btns">
            <Link href="/contact" className="hh-btn hh-primary" {...enter("pop", 880)}>
              Book a free call
            </Link>
            <Link href="/services" className="hh-btn hh-glass" {...enter("rise", 960)}>
              See what we do
            </Link>
          </div>
          <dl className="hh-stats">
            {[
              [String(live), "live products"],
              ["5", "ways to start"],
              ["A 98", "our security score"],
            ].map(([n, label], i) => (
              <div key={label} {...enter("rise", 1080 + i * 90)}>
                <dt>{n}</dt>
                <dd>{label}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* ---------- artwork + cards ---------- */}
        <div className="hh-art-wrap">
          <div className="hh-art" aria-hidden="true" {...enter("art", 150)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hero/slabs.webp" alt="" width={1200} height={1200} />
            <video src="/hero/slabs.mp4" poster="/hero/slabs.webp" autoPlay muted loop playsInline preload="auto" />
          </div>

          <a className="hh-card hh-card-a" href="https://shield.aivantageworks.com/" {...enter("lift", 1340)}>
            <span className="hh-icon" aria-hidden="true">
              <FortressIcon />
            </span>
            <span className="hh-card-text">
              <span className="hh-kicker">Website security</span>
              <span className="hh-title">
                <span>Site Shield: security</span> <span>checks in plain English.</span>
              </span>
            </span>
          </a>
          <Link className="hh-card hh-card-b" href="/services#ai-search-visibility" {...enter("lift", 1460)}>
            <span className="hh-icon" aria-hidden="true">
              <NetworkIcon />
            </span>
            <span className="hh-card-text">
              <span className="hh-kicker">AI search visibility</span>
              <span className="hh-title">
                <span>AEO Audit: what AI tools</span> <span>say about your business.</span>
              </span>
            </span>
          </Link>
        </div>

        {/* ---------- what we've built ---------- */}
        <div className="hh-logos">
          <span className="hh-logos-label" {...enter("fade", 1600)}>
            Things we&apos;ve built
          </span>
          {products.map((p, i) => (
            <a
              key={p.name}
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`hh-mark hh-mark-${WORDMARK_STYLES[i % WORDMARK_STYLES.length]}`}
              {...enter("fade", 1680 + i * 90)}
            >
              {p.name}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function FortressIcon() {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
      <path d="M4 28V9h4v3h4V9h3v3h2V9h3v3h4V9h4v19z" />
      <rect x="12.5" y="18" width="7" height="6" rx="1" />
      <path d="M14 18v-2a2 2 0 0 1 4 0v2" />
    </svg>
  );
}

function NetworkIcon() {
  return (
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M16 9 8 21M16 9l8 12M8 21h16M16 9v8M8 21l8-4 8 4" opacity="0.7" />
      <circle cx="16" cy="7" r="3" fill="#0d0c11" />
      <circle cx="7" cy="23" r="3" fill="#0d0c11" />
      <circle cx="25" cy="23" r="3" fill="#0d0c11" />
      <circle cx="16" cy="17" r="2.2" fill="currentColor" />
    </svg>
  );
}
