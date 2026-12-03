import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { BarChart3, BookOpen, Compass, Sparkles } from "lucide-react";
import { useGoodreadsAutoSync } from "@/lib/goodreadsSync";
import { Starfield } from "@/components/magic/Starfield";
import { LoveNoteProvider } from "@/components/magic/LoveNote";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: Layout,
});

const TABS = [
  { to: "/shelf", label: "Shelf", icon: BookOpen },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/stats", label: "Stats", icon: BarChart3 },
  { to: "/profile", label: "Profile", icon: Sparkles },
] as const;

/**
 * On a phone the tab bar slides away once the reader has scrolled all the way to the bottom (so the last
 * shelf is fully visible) and returns as soon as she scrolls back up. No React renders while scrolling.
 */
function useHideAtBottom(nav: React.RefObject<HTMLElement | null>, path: string) {
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.dataset["hidden"] = max > 160 && window.scrollY >= max - 6 ? "true" : "false";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    calc();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    // pages change height after they load
    const t = setTimeout(calc, 600);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      clearTimeout(t);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [nav, path]);
}

function Layout() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const fullBleed = path.startsWith("/shelf");
  useGoodreadsAutoSync();
  const nav = useRef<HTMLElement>(null);
  useHideAtBottom(nav, path);
  return (
    <LoveNoteProvider>
      {/* the shelf wall covers the starfield, so skip its 46 animated stars there */}
      {!fullBleed && <Starfield />}
      {/* a soft blur over the status bar / notch so content never runs under the clock */}
      <div
        aria-hidden
        className="top-blur pointer-events-none fixed inset-x-0 top-0 z-[45] md:hidden"
      />
      {fullBleed ? (
        <Outlet />
      ) : (
        <div className="pt-safe mx-auto min-h-dvh max-w-xl px-4 pb-[calc(env(safe-area-inset-bottom)+6.5rem)] md:max-w-3xl md:pb-12 md:pt-24">
          <Link
            to="/home"
            className="font-display mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-gold"
          >
            <span className="text-base">☾</span> Library
          </Link>
          <Outlet />
        </div>
      )}
      <nav
        ref={nav}
        data-hidden="false"
        className="tab-bar fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 mx-auto max-w-md md:bottom-auto md:top-4 md:max-w-lg"
        aria-label="Main"
      >
        <ul className="glass-nav grid grid-cols-4 rounded-full p-1.5">
          {TABS.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                className="flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-medium text-muted-foreground transition-colors md:flex-row md:justify-center md:gap-1.5 md:text-sm"
                activeProps={{ className: "bg-primary/20 text-primary" }}
              >
                <Icon className="size-[1.15rem] md:size-4" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </LoveNoteProvider>
  );
}
