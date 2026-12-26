import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Twiggy Genie",
    short_name: "Twiggy",
    description: "Find a meal, review your cart and track your order.",
    start_url: "/chat",
    scope: "/",
    display: "standalone",
    background_color: "#fffcf5",
    theme_color: "#153c34",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
