import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TJDiscipline",
    short_name: "TJDiscipline",
    description: "Điểm danh dậy sớm và theo dõi việc cần làm mỗi ngày cùng TJDiscipline.",
    start_url: "/",
    display: "standalone",
    background_color: "#0f0c16",
    theme_color: "#0f0c16",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
