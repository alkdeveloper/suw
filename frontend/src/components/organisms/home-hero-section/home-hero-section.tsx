"use client";

import Link from "next/link";
import { cn } from "@/src/lib/cn";
import { resolveCmsMediaUrl, resolvePublicAssetPath } from "@/src/lib/assets";

const DEFAULT_HERO_IMAGE = "/images/home-hero-production.png";
const DEFAULT_HERO_IMAGE_WEBP = "/images/home-hero-production.webp";

function ScrollIndicator({ locale }: { locale: "tr" | "en" }) {
  const label = locale === "tr" ? "KAYDIR" : "SCROLL";

  return (
    <button
      aria-label={locale === "tr" ? "Sonraki bölüme git" : "Go to next section"}
      className="home-hero__scroll-indicator"
      type="button"
      onClick={(event) => {
        const currentSection = event.currentTarget.closest("section");
        const nextSection = currentSection?.nextElementSibling;

        if (nextSection instanceof HTMLElement) {
          nextSection.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }}
    >
      <span>{label}</span>

      <svg
        fill="none"
        viewBox="0 0 18 32"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M9 0V29"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M1 21L9 29L17 21"
          stroke="currentColor"
          strokeWidth="1.2"
        />
      </svg>
    </button>
  );
}

type HomeHeroSectionProps = {
  className?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  imageSrc?: string;
  mobileImageSrc?: string;
  primaryCtaLabel?: string;
  primaryCtaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  locale?: "tr" | "en";
};

export function HomeHeroSection({
  className,
  title,
  description,
  imageSrc,
  mobileImageSrc,
  primaryCtaLabel,
  primaryCtaHref,
  secondaryCtaLabel,
  secondaryCtaHref,
  locale = "en",
}: HomeHeroSectionProps) {
  const resolvedImageSrc =
    resolveCmsMediaUrl(imageSrc) ??
    resolvePublicAssetPath(DEFAULT_HERO_IMAGE);
  const resolvedMobileImageSrc = resolveCmsMediaUrl(mobileImageSrc) ?? resolvedImageSrc;
  const resolvedWebpSrc = imageSrc
    ? undefined
    : resolvePublicAssetPath(DEFAULT_HERO_IMAGE_WEBP);
  const resolvedMobileWebpSrc = mobileImageSrc
    ? undefined
    : resolvedWebpSrc;
  const resolvedTitle =
    title || "BUILT FOR WORK.";

  return (
    <section
      className={cn(
        "home-hero",
        locale === "tr" && "home-hero--tr",
        className,
      )}
    >
      <picture aria-hidden="true" className="home-hero__background">
        {resolvedMobileWebpSrc ? (
          <source media="(max-width: 767px)" srcSet={resolvedMobileWebpSrc} type="image/webp" />
        ) : null}
        {resolvedMobileImageSrc !== resolvedImageSrc ? (
          <source media="(max-width: 767px)" srcSet={resolvedMobileImageSrc} />
        ) : null}
        {resolvedWebpSrc ? <source srcSet={resolvedWebpSrc} type="image/webp" /> : null}
        <img
          alt=""
          decoding="async"
          fetchPriority="high"
          height={941}
          loading="eager"
          src={resolvedImageSrc}
          width={1672}
        />
      </picture>

      <div
        aria-hidden="true"
        className="home-hero__overlay"
      />

      <div className="home-hero__inner">
        <div className="home-hero__content">
          <h1 className="home-hero__title">
            {resolvedTitle}
          </h1>

          {description ? (
            <p className="home-hero__description">
              {description}
            </p>
          ) : null}

          {(primaryCtaLabel || secondaryCtaLabel) && (
            <div className="home-hero__actions">
              {primaryCtaLabel && primaryCtaHref ? (
                <Link
                  className="home-hero__cta home-hero__cta--primary"
                  href={primaryCtaHref}
                >
                  <span>
                    {primaryCtaLabel}
                  </span>

                  <span aria-hidden="true">
                    ↗
                  </span>
                </Link>
              ) : null}

              {secondaryCtaLabel && secondaryCtaHref ? (
                <Link
                  className="home-hero__cta home-hero__cta--secondary"
                  href={secondaryCtaHref}
                >
                  <span>
                    {secondaryCtaLabel}
                  </span>

                  <span aria-hidden="true">
                    →
                  </span>
                </Link>
              ) : null}
            </div>
          )}
        </div>

        <div className="home-hero__index">
          <span>01</span>
          <span>SUW / WORKWEAR</span>
        </div>
      </div>

      <ScrollIndicator locale={locale} />
    </section>
  );
}
