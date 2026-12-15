import { test, expect } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("public landing page, canonical URL and discovery files agree without JavaScript", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What do you wish for?",
  );
  await expect(
    page.getByRole("button", { name: "Release to the Stars" }),
  ).toBeInViewport();
  await expect(page).toHaveTitle("11:11 – Make a Wish");
  await expect(page.locator("meta[name=robots]")).toHaveAttribute(
    "content",
    /^index, follow/,
  );
  const canonical = new URL(
    (await page.locator("link[rel=canonical]").getAttribute("href"))!,
  );
  const graph = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText(),
  )["@graph"];
  for (const entry of graph) expect(entry.url).toBe(canonical.href);
  expect(graph.map((entry: Record<string, string>) => entry["@type"])).toEqual([
    "WebSite",
    "WebPage",
    "WebApplication",
  ]);
  const preview = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  expect(preview).toBe(canonical.origin + "/share.jpg");
  const image = await request.get("/share.jpg");
  expect(image.headers()["content-type"]).toContain("image/jpeg");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Allow: /");
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain(canonical.origin + "/sitemap.xml");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<loc>" + canonical.href + "</loc>");
  expect(sitemap.match(/<loc>/g)).toHaveLength(1);
  expect(await (await request.get("/llms.txt")).text()).toContain(
    canonical.href,
  );
  for (const path of ["/admin", "/api/state"]) {
    const { "x-robots-tag": policy, "cache-control": cache } = (
      await request.get(path)
    ).headers();
    expect(policy).toContain("noindex");
    expect(cache).toContain("no-store");
  }
});
