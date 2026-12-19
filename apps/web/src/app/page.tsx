import { Hero } from "@/components/landing/hero";

const FEATURES = [
  {
    title: "Verified sellers",
    body: "Every seller is reviewed by an admin before their products go live.",
  },
  {
    title: "Secure checkout",
    body: "Prices are computed on the server and payments are verified by signed Stripe webhooks.",
  },
  {
    title: "Private downloads",
    body: "Digital files stay in a private bucket and are delivered through short-lived signed URLs.",
  },
  {
    title: "Real insights",
    body: "Dashboards are powered by live MongoDB aggregations — never placeholder numbers.",
  },
] as const;

export default function HomePage(): React.JSX.Element {
  return (
    <main>
      <Hero />
      <section id="features" className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-2xl font-semibold text-white sm:text-3xl">
          Built for trust
        </h2>
        <p className="mt-2 max-w-2xl text-slate-400">
          Phase 0 and 1 of the platform are in place: documentation, secure
          foundation, six-collection data model, and the manual admin bootstrap.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              className="rounded-xl border border-white/10 bg-ink-900 p-5"
            >
              <h3 className="font-medium text-white">{feature.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {feature.body}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
