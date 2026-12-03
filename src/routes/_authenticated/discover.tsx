import { createFileRoute } from "@tanstack/react-router";
import { DiscoverPage } from "@/components/library/DiscoverPage";

export const Route = createFileRoute("/_authenticated/discover")({
  head: () => ({
    meta: [
      { title: "Discover · Stacked" },
      {
        name: "description",
        content:
          "Find your next favorite read with personalized book recommendations in Stacked.",
      },
      { property: "og:title", content: "Discover · Stacked" },
      {
        property: "og:description",
        content:
          "Find your next favorite read with personalized book recommendations in Stacked.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DiscoverPage,
});
