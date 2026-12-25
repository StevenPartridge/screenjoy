import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    `localhost:${process.env.PORT ?? "3000"}`;
  const protocol =
    requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  return {
    metadataBase: new URL(origin),
    title: "Screenjoy — Live screensavers and games",
    description:
      "Watch, play and customize eleven live scenes. Share a favorite, embed it on your website or add it to OBS.",
    icons: { icon: "/screenjoy.svg" },
    openGraph: {
      title: "Screenjoy",
      description:
        "Watch, play and customize eleven live scenes. Share a favorite, embed it on your website or add it to OBS.",
      url: origin,
      siteName: "Screenjoy",
      type: "website",
      images: [
        {
          url: `${origin}/screenjoy.png`,
          width: 1200,
          height: 630,
          alt: "Screenjoy with a smiling orange sun and nine colorful scene symbols.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Screenjoy",
      description:
        "Watch, play and customize eleven live scenes. Share a favorite, embed it on your website or add it to OBS.",
      images: [`${origin}/screenjoy.png`],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
