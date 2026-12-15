import type { Metadata, Viewport } from "next";
import { origin } from "@/lib/site";
import { PreloadArtwork } from "@/components/preload-artwork";
import "./fonts.css";
import "./original.css";
import "./globals.css";

export const metadata: Metadata = { metadataBase: new URL(origin) };
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <PreloadArtwork />
        {children}
      </body>
    </html>
  );
}
