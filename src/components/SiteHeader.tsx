"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV } from "@/lib/site";

export function Logo() {
  return (
    <Link href="/" className="logo">
      <span className="logo-tile" aria-hidden="true">
        A
      </span>
      <span className="logo-word" aria-hidden="true">
        <sup>AI</sup>VantageWorks
      </span>
      <span className="sr-only">AIVantageWorks</span>
    </Link>
  );
}

/** One header for every page. On the home page it floats over the hero. */
export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = NAV.filter((n) => n.href !== "/contact");
  const isHome = pathname === "/";
  const current = (href: string) => (pathname.startsWith(href) ? "page" : undefined);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={isHome ? "site-header is-home" : "site-header"}>
      <div className="wrap">
        <Logo />
        <nav className="site-nav" aria-label="Main">
          {links.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="site-actions">
          <Link className="site-contact" href="/contact" aria-current={current("/contact")}>
            Contact
          </Link>
          <Link className="talk" href="/contact">
            Book a free call
          </Link>
        </div>
        <button
          type="button"
          className="menu-btn"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <span />
          <span />
        </button>
        <div id="site-menu" className="menu-panel" hidden={!open}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)} onClick={() => setOpen(false)}>
              {n.label}
            </Link>
          ))}
          <Link href="/contact" className="menu-cta" onClick={() => setOpen(false)}>
            Book a free call
          </Link>
        </div>
      </div>
    </header>
  );
}
