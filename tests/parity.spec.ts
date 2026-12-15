import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const fonts = readFileSync("src/app/fonts.css", "utf8");
const home = [
  "header",
  ".brand",
  ".npill",
  ".vault",
  "#bgL",
  "#spark",
  "#title",
  "#wish",
  "#go",
  "nav",
  "nav a",
];
const profile = [
  "#hub",
  ".htabs button",
  ".prof",
  ".av.big",
  ".pname",
  ".hand",
  ".bio",
  ".starb",
  ".stats",
  ".stats b",
  ".stats span",
  ".sec h2",
  "#gMine .wc",
  "#gMine q",
  "#gMine .chip",
  "#gMine .hrt",
  "#hub .hn",
];

test.use({ reducedMotion: "reduce" });

async function measure(page: Page, selectors: string[]) {
  return page.evaluate(async (selectors) => {
    await document.fonts.ready;
    // The profile still has an entrance fade in reduced-motion mode.
    const animations = document
      .getAnimations()
      .filter((a) => a.effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(animations.map((a) => a.finished));

    return selectors.flatMap((selector) => {
      const elements = document.querySelectorAll(selector);
      if (!elements.length) throw new Error(`Missing ${selector}`);
      return Array.from(elements, (element, i) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const css = getComputedStyle(element);
        return {
          id: `${selector} [${i}]`,
          box: { x, y, width, height },
          text: (
            element.getAttribute("placeholder") ??
            (element instanceof HTMLElement
              ? element.innerText
              : element.textContent)
          )
            ?.replace(/\s+/g, " ")
            .trim(),
          display: css.display,
          color: css.color,
          background: css.backgroundColor,
          border: css.borderTop,
          radius: css.borderRadius,
          shadow: css.boxShadow,
          font: [
            css.fontFamily,
            css.fontSize,
            css.fontStyle,
            css.fontWeight,
            css.lineHeight,
          ],
        };
      });
    });
  }, selectors);
}

async function compare(original: Page, app: Page, selectors: string[]) {
  const [expected, actual] = await Promise.all([
    measure(original, selectors),
    measure(app, selectors),
  ]);
  expect(actual).toHaveLength(expected.length);
  for (const [i, item] of expected.entries()) {
    const { x, y, width, height } = item.box;
    // Allow less than half a CSS pixel for transform rounding.
    expect(actual[i], item.id).toEqual({
      ...item,
      box: {
        x: expect.closeTo(x, 0),
        y: expect.closeTo(y, 0),
        width: expect.closeTo(width, 0),
        height: expect.closeTo(height, 0),
      },
    });
  }
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test(`index.html parity at ${viewport.width}×${viewport.height}`, async ({
    page,
    context,
    baseURL,
  }) => {
    const original = await context.newPage();
    await original.route("/reference.html", (route) =>
      route.fulfill({ path: "index.html", contentType: "text/html" }),
    );
    // Resolve the Google Fonts stylesheet against the same local assets as Next.
    await original.route("https://fonts.googleapis.com/**", (route) =>
      route.fulfill({
        contentType: "text/css",
        body: fonts.replaceAll("url(/", `url(${new URL("/", baseURL)}`),
      }),
    );
    const pages = [page, original];
    for (const current of pages) {
      await current.setViewportSize(viewport);
      await current.clock.setFixedTime(new Date("2026-01-01T10:00:00Z"));
    }
    const ready = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/state",
    );
    await Promise.all([page.goto("/"), original.goto("/reference.html")]);
    expect((await ready).ok()).toBe(true);
    for (const current of pages) {
      await expect(current.locator(".vault")).toHaveText("Hitesh");
      await current.evaluate(async () => {
        for (const font of [
          "400 16px Inter",
          "500 16px Inter",
          "italic 400 38px Newsreader",
        ]) {
          if (!(await document.fonts.load(font)).length)
            throw new Error(`Missing font: ${font}`);
        }
      });
    }
    await compare(original, page, home);
    await Promise.all(
      pages.map(async (current) => {
        await current.locator(".vault").click();
        await expect(current.locator("#hub")).toBeVisible();
        await expect(current.locator("#gMine .wc")).toHaveCount(6);
      }),
    );
    await compare(original, page, profile);
  });
}
