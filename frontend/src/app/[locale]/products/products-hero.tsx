import { resolveAssetUrl, resolvePublicAssetPath } from "@/src/lib/assets";
import type { ProductHeroContent } from "@/src/lib/products";

import styles from "./products-hero.module.scss";

const CURRENT_PRODUCTS_HERO_PATH = "/media/products/page/62474c228829465e82c132fff1ae894f.png";

function getOptimizedProductsHeroSrc(src: string) {
  try {
    return new URL(src).pathname === CURRENT_PRODUCTS_HERO_PATH
      ? resolvePublicAssetPath("/images/products-hero-production.webp")
      : undefined;
  } catch {
    return undefined;
  }
}

export function ProductsHero({ content }: { content: ProductHeroContent }) {
  const titleLines = content.title === "İŞ İÇİN GELİŞTİRİLDİ."
    ? ["İŞ İÇİN", "GELİŞTİRİLDİ."]
    : content.title.split(/\r?\n/);
  const heroImage = content.hero_image ? resolveAssetUrl(content.hero_image) : undefined;
  const mobileHeroImage = content.hero_image_mobile ? resolveAssetUrl(content.hero_image_mobile) : undefined;
  const optimizedHeroImage = heroImage ? getOptimizedProductsHeroSrc(heroImage) : undefined;

  return <section className={styles.hero}>
    {heroImage ? <picture aria-hidden="true" className={styles.media}>
      {mobileHeroImage ? <source media="(max-width: 767px)" srcSet={mobileHeroImage} /> : null}
      {optimizedHeroImage ? <source srcSet={optimizedHeroImage} type="image/webp" /> : null}
      <img
        alt=""
        decoding="async"
        fetchPriority="high"
        height={724}
        loading="eager"
        src={heroImage}
        width={2172}
      />
    </picture> : null}
    <div className={styles.content}>
      {content.title ? <h1 className={`suw-page-hero__title ${styles.title}`}>
        {titleLines.map((line) => <span className={styles.titleLine} key={line}>{line}</span>)}
      </h1> : null}
      {content.description ? <p className={styles.description}>{content.description}</p> : null}
    </div>
  </section>;
}
