import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { isNative } from "@/lib/native";
import { Starfield } from "@/components/magic/Starfield";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    if (isNative()) throw redirect({ to: "/shelf" });
  },
  head: () => ({
    meta: [
      { title: "Stacked" },
      { name: "description", content: "A private reading grimoire that lives on your computer." },
      { property: "og:title", content: "Stacked" },
      {
        property: "og:description",
        content: "A private reading grimoire that lives on your computer.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="pt-safe flex min-h-dvh flex-col items-center justify-center px-8 text-center">
      <Starfield />
      <div className="animate-flicker text-6xl">🌙</div>
      <p className="font-display mt-6 text-xs uppercase tracking-[0.4em] text-gold">Welcome to</p>
      <h1 className="text-magic text-glow mt-3 text-4xl font-bold leading-tight">Stacked</h1>
      <p className="font-serif mt-4 max-w-xs text-xl italic text-muted-foreground">
        A grimoire of every story you've loved, lost yourself in, and abandoned without guilt.
      </p>
      <Link
        to="/home"
        className="bg-magic glow mt-10 rounded-full px-10 py-3 font-display text-sm font-bold tracking-widest text-primary-foreground"
      >
        Enter the library
      </Link>
    </main>
  );
}
