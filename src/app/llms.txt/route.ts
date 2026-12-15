import { home, title, description } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  return new Response(
    `# ${title}

> ${description}

## Website

- [${title}](${home}) — Type a wish and choose “Release to the Stars”. Next Alignment shows the next 11:11 AM or PM in the visitor’s local time.

## How it works

- Guests can continue without an account. The guest profile previews sample people and wishes.
- Sign in to track personal wishes in My Vault. Wishes can be open, in process or manifested.
- Only wishes explicitly shared through “Make it Live” appear in the public feed. Their owners can take them down again.
- People can cheer and reply to shared wishes. Discover finds similar live wishes.
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
}
