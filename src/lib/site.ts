// Set at build time so canonical links, social previews and discovery files agree.
export const origin = new URL(process.env.SITE_URL || "https://11-11.page")
  .origin;
export const home = origin + "/";
export const name = "11:11";
export const title = "11:11 – Make a Wish";
export const description =
  "Make a wish at 11:11 and release it to the stars. Track your wishes privately in My Vault, mark them as manifested, or share a wish with the Live community.";
export const shareImage = {
  url: origin + "/share.jpg",
  width: 1200,
  height: 630,
  alt: "11:11 — What do you wish for? A glowing star above a wish box in a nebula.",
};

export const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": home + "#website",
      url: home,
      name,
      inLanguage: "en",
      description,
    },
    {
      "@type": "WebPage",
      "@id": home + "#webpage",
      url: home,
      name: title,
      description,
      inLanguage: "en",
      isPartOf: { "@id": home + "#website" },
      mainEntity: { "@id": home + "#app" },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: shareImage.url,
        width: shareImage.width,
        height: shareImage.height,
        caption: shareImage.alt,
      },
    },
    {
      "@type": "WebApplication",
      "@id": home + "#app",
      url: home,
      name,
      description,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Any",
      browserRequirements: "JavaScript enabled",
      inLanguage: "en",
      screenshot: shareImage.url,
      featureList: [
        "Release a wish to the stars",
        "Track wishes in My Vault",
        "Mark wishes as manifested",
        "Share selected wishes in the Live feed",
        "Cheer and reply to live wishes",
      ],
    },
  ],
};
