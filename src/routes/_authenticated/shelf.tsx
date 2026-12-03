import { createFileRoute } from "@tanstack/react-router";
import { ShelfPage } from "@/components/library/ShelfPage";

export const Route = createFileRoute("/_authenticated/shelf")({
  head: () => ({
    meta: [
      { title: "Shelf · Stacked" },
      {
        name: "description",
        content:
          "Your enchanted bookshelf, with personal book arrangements, shelves, and decorations.",
      },
      { property: "og:title", content: "Shelf · Stacked" },
      {
        property: "og:description",
        content:
          "Your enchanted bookshelf, with personal book arrangements, shelves, and decorations.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ShelfPage,
});
