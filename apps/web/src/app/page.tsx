import { BadgeCheck, LockKeyhole, Sparkles } from "lucide-react";
import { HomeAiSearch } from "@/components/ai/home-ai-search";
import { CtaSection } from "@/components/home/cta-section";
import { CategoriesSection } from "@/components/home/categories-section";
import { FeaturedCreators } from "@/components/home/featured-creators";
import { ReviewsSection } from "@/components/home/reviews-section";
import { ScrollReveal } from "@/components/home/scroll-reveal";
import { Hero } from "@/components/landing/hero";
import { ProductSection } from "@/components/products/product-section";

const TRUST = [
  {
    icon: BadgeCheck,
    title: "Verified sellers",
    body: "Every store is reviewed before products go live.",
  },
  {
    icon: LockKeyhole,
    title: "Private downloads",
    body: "Files stay in private storage and are served by signed links.",
  },
  {
    icon: Sparkles,
    title: "Real insights",
    body: "Ratings and sales come from orders and reviews, not placeholders.",
  },
] as const;

export default function HomePage(): React.JSX.Element {
  return (
    <main>
      <Hero />

      <ScrollReveal>
        <section className="mx-auto max-w-6xl px-4 py-12">
          <div className="grid gap-4 sm:grid-cols-3">
            {TRUST.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="flex gap-3 rounded-xl border border-white/10 bg-ink-900/60 p-4 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" />
                <div>
                  <h2 className="text-sm font-medium text-white">{title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal>
        <CategoriesSection />
      </ScrollReveal>

      <ScrollReveal>
        <ProductSection
          kind="featured"
          eyebrow="Handpicked"
          title="Featured products"
          description="Top-rated digital products from trusted sellers."
          href="/products?sort=rating"
          linkLabel="See top rated"
        />
      </ScrollReveal>

      <ScrollReveal>
        <ProductSection
          kind="trending"
          eyebrow="Popular now"
          title="Trending products"
          description="Approved products ranked by paid purchases, with ratings breaking ties."
          href="/products?sort=bestseller"
          linkLabel="See bestsellers"
        />
      </ScrollReveal>

      <ScrollReveal>
        <section className="mx-auto max-w-6xl px-4 py-12">
          <HomeAiSearch />
        </section>
      </ScrollReveal>

      <ScrollReveal>
        <FeaturedCreators />
      </ScrollReveal>
      <ScrollReveal>
        <ReviewsSection />
      </ScrollReveal>
      <ScrollReveal>
        <CtaSection />
      </ScrollReveal>
    </main>
  );
}
