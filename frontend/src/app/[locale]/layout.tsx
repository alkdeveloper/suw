import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import { GoogleTag } from "@/src/components/google-tag";
import { AppShell } from "@/src/components/layout";
import type { SiteSettingsResponse } from "@/src/lib/api-types";
import { createAPI, enforceRemoteApi } from "@/src/lib/api";
import {
  isSupportedLocale,
  type SupportedLocale,
} from "@/src/lib/locale";
import { getOfflineSiteSettings } from "@/src/lib/site-settings-fallback";
import { applyStaticSiteSettings } from "@/src/lib/static-cms-snapshot";
import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
} from "@/src/lib/metadata";
import {
  resolvePublicAssetPath,
  stripPublicBasePath,
} from "@/src/lib/assets";

import "../components.scss";
import "../globals.css";

const krub = localFont({
  src: [
    { path: "../../../public/fonts/krub/Krub-ExtraLight.ttf", weight: "275", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-ExtraLightItalic.ttf", weight: "275", style: "italic" },
    { path: "../../../public/fonts/krub/Krub-Light.ttf", weight: "300", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-LightItalic.ttf", weight: "300", style: "italic" },
    { path: "../../../public/fonts/krub/Krub-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-Italic.ttf", weight: "400", style: "italic" },
    { path: "../../../public/fonts/krub/Krub-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-MediumItalic.ttf", weight: "500", style: "italic" },
    { path: "../../../public/fonts/krub/Krub-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-SemiBoldItalic.ttf", weight: "600", style: "italic" },
    { path: "../../../public/fonts/krub/Krub-Bold.ttf", weight: "700", style: "normal" },
    { path: "../../../public/fonts/krub/Krub-BoldItalic.ttf", weight: "700", style: "italic" },
  ],
  variable: "--font-krub",
  display: "swap",
});

const DEFAULT_DESCRIPTION =
  "SUW, iş hayatının ihtiyaçlarına yönelik fonksiyonel, dayanıklı ve çağdaş iş giyim çözümleri sunar.";

export function generateStaticParams() {
  return [
    { locale: "tr" },
    { locale: "en" },
  ];
}


type LocaleParams = Promise<{
  locale: string;
}>;

export async function generateMetadata({
  params,
}: {
  params: LocaleParams;
}): Promise<Metadata> {
  const { locale } = await params;

  const google =
    process.env.GOOGLE_SITE_VERIFICATION?.trim();

  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    keywords: [
      "SUW",
      "iş giyim",
      "iş kıyafetleri",
      "workwear",
      "kurumsal giyim",
      "iş elbiseleri",
      "profesyonel giyim",
      "tekstil",
    ],
    icons: {
      icon: resolvePublicAssetPath("/suw_favicon.png"),
      shortcut: resolvePublicAssetPath("/suw_favicon.png"),
      apple: resolvePublicAssetPath("/suw_favicon.png"),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: locale === "en" ? "en_US" : "tr_TR",
      title: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      images: [{ url: DEFAULT_OG_IMAGE, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
    verification: google ? { google } : undefined,
  };
}

type LocaleLayoutProps = {
  children: ReactNode;
  params: LocaleParams;
};

async function loadSiteSettings(
  locale: SupportedLocale,
): Promise<SiteSettingsResponse> {
  try {
    const { data } =
      await createAPI(locale).get<SiteSettingsResponse>(
        "core/settings/",
      );

    return data;
  } catch (error) {
    enforceRemoteApi(error);
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[locale layout] core/settings/ failed, using offline shell",
        error,
      );
    }

    const offline = getOfflineSiteSettings(locale);
    return process.env.NEXT_PUBLIC_FORCE_LOCAL_FALLBACK === "true"
      ? applyStaticSiteSettings(locale, offline)
      : offline;
  }
}

const ALL_FONT_VARS = [
  "--font-dm-sans",
  "--font-inter",
  "--font-manrope",
  "--font-red-hat-display",
  "--font-krub",
  "--font-poppins",
  "--font-montserrat",
];

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const siteSettings = await loadSiteSettings(locale);

  const gaId =
    process.env.NEXT_PUBLIC_GA_ID?.trim();

  const fontVar = "--font-krub";
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    logo: absoluteUrl(
      stripPublicBasePath(siteSettings.logo || "/images/suw-logo-hero.png"),
    ),
    address: siteSettings.address ? { "@type": "PostalAddress", streetAddress: siteSettings.address } : undefined,
    telephone: siteSettings.phone || undefined,
    email: siteSettings.email || undefined,
    sameAs: [siteSettings.instagram, siteSettings.linkedin].filter(Boolean),
  };

  const overrideRules = ALL_FONT_VARS
    .filter((variable) => variable !== fontVar)
    .map(
      (variable) =>
        `${variable}: var(${fontVar}) !important;`,
    )
    .join(" ");

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={krub.variable} suppressHydrationWarning>
        <style>
          {`body { --font-active: var(${fontVar}); ${overrideRules} }`}
        </style>
        <script
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organization).replace(/</g, "\\u003c") }}
          type="application/ld+json"
        />

        <AppShell
          locale={locale}
          siteSettings={siteSettings}
        >
          {children}
        </AppShell>

        <GoogleTag googleAnalyticsId={gaId} />
      </body>
    </html>
  );
}
