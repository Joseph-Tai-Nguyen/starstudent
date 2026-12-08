import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mission Stars",
    short_name: "Mission Stars",
    description: "Turn family routines into missions, learning games, stars, and rewards.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#1d1a4a",
    theme_color: "#1d1a4a",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
