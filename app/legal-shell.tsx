"use client";

import Link from "next/link";
import appConfig from "@/app.config";
import { LogoMark } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { useLang } from "@/components/i18n/language-provider";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SHOW_SAAS_FEATURES } from "@/lib/feature-flags";
import { ForceLightRoute } from "./force-light";

/**
 * Shared chrome for the legal and company pages (/gizlilik, /sartlar, /iade, …) — same `.ed-light`
 * palette and header/footer language as the landing page, so clicking a
 * footer link never drops the visitor into the dark cockpit theme.
 */
export function LegalShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ed-light flex min-h-dvh flex-col">
      <ForceLightRoute />
      <LegalNav />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}

function LegalNav() {
  const { lang } = useLang();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <LogoMark className="h-6 w-6" />
          <span className="text-[18px] font-semibold tracking-tight">{appConfig.name}</span>
        </Link>
        <div className="ml-auto flex items-center gap-2.5">
          <LanguageToggle />
          {SHOW_SAAS_FEATURES && (
            <Link
              href="/login"
              className="hidden h-11 items-center rounded-full px-4 text-[14.5px] text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
            >
              {lang === "tr" ? "Giriş yap" : "Sign in"}
            </Link>
          )}
          <Link href="/demo-talep" className="ed-pill ed-pill-primary h-11 px-5 text-[14.5px]">
            {lang === "tr" ? "Kliniğinizde deneyin" : "Try it in your clinic"}
          </Link>
        </div>
      </div>
    </header>
  );
}
