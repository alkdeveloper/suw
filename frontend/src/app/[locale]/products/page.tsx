import type { Metadata } from "next";
import { Suspense } from "react";

import type { SupportedLocale } from "@/src/lib/locale";
import { createLocalizedPageMetadata } from "@/src/lib/metadata";
import { getProductCategories, getProductGroups, getProductPageSettings } from "@/src/lib/products";
import { getFinalCta } from "@/src/lib/final-cta";
import { resolveFinalCtaHref } from "@/src/lib/final-cta";
import { SuwFinalCtaSection } from "@/src/components/organisms/suw-final-cta-section";
import { SuwProductsGridSection } from "@/src/components/organisms/suw-products-grid-section";
import { ProductsPageClient } from "./products-page-client";
import { ProductsHero } from "./products-hero";
export function generateStaticParams() {
  return [
    { locale: "tr" },
    { locale: "en" },
  ];
}
type ProductsPageProps = {
  params: Promise<{
    locale: SupportedLocale;
  }>;
};

export async function generateMetadata({
  params,
}: ProductsPageProps): Promise<Metadata> {
  const { locale } = await params;
  const content = await getProductPageSettings(locale);

  return createLocalizedPageMetadata(locale, {
    title: content.seo_title,
    description: content.seo_description,
    path: "/products",
    image: content.hero_image || undefined,
  });
}

export default async function ProductsPage({
  params,
}: ProductsPageProps) {
  const { locale } = await params;
  const [content, groups, categories, finalCta] = await Promise.all([
    getProductPageSettings(locale),
    getProductGroups(locale),
    getProductCategories(locale),
    getFinalCta(locale),
  ]);

  return (
    <Suspense fallback={
      <main>
        <ProductsHero content={content} />
        <SuwProductsGridSection categories={categories} groups={groups} locale={locale} mode="categories" />
        <SuwFinalCtaSection
          bottomLabel={finalCta.bottom_label}
          buttonLabel={finalCta.text}
          description={finalCta.description}
          href={resolveFinalCtaHref(locale, finalCta.link)}
          title={finalCta.title}
        />
      </main>
    }>
      <ProductsPageClient categories={categories} content={content} finalCta={finalCta} groups={groups} locale={locale} />
    </Suspense>
  );
}
