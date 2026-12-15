import type { Metadata } from "next";
import { WishApp } from "@/components/wish-app";
import {
  description,
  home,
  name,
  shareImage,
  structuredData,
  title,
} from "@/lib/site";

export const metadata: Metadata = {
  title,
  description,
  applicationName: name,
  alternates: { canonical: home },
  robots: {
    index: true,
    follow: true,
    "max-snippet": -1,
    "max-image-preview": "large",
    "max-video-preview": -1,
  },
  openGraph: {
    title,
    description,
    url: home,
    type: "website",
    siteName: name,
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [shareImage],
  },
  other: {
    "claude:search":
      "Responsive dreamy nebula wish website. Type a wish and release it to the stars. Galaxy background with glass pill input, pastel glowing button, 11:11 clock, My Vault and a mobile bottom nav.",
  },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <WishApp />
    </>
  );
}
