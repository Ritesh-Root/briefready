import type { Metadata } from "next";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "../astryx-themes";
import "./stylex.css";

export const metadata: Metadata = {
  title: "BriefReady · Project brief review",
  description: "Turn a client request into an editable project brief with exact quotes and questions to send back.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Theme theme={themes[defaultThemeSlug]} mode="light">{children}</Theme>
      </body>
    </html>
  );
}
