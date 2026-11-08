import { createFileRoute } from "@tanstack/react-router";
import { CyphraApp } from "@/components/cyphra/App";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "CYPHRA — 3D Cybersecurity Academy Game" },
      { name: "description", content: "Explore a 3D cyber lab, hack simulated Linux terminals and master cybersecurity through missions and challenges." },
      { property: "og:title", content: "CYPHRA — Decode. Execute. Dominate." },
      { property: "og:description", content: "A playable 3D educational cybersecurity game with a safe simulated Linux terminal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CyphraApp,
});
