import { isIP } from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { digest } from "./accounts";
import { database, one } from "./database";
import { ApiError, object } from "./validation";

export function siteOrigin(request: NextRequest) {
  const host = request.headers.get("host") || request.nextUrl.host;
  return new URL(process.env.SITE_URL || `${request.nextUrl.protocol}//${host}`)
    .origin;
}

export function cookieOptions(request: NextRequest, maxAge: number) {
  return {
    path: "/",
    secure: siteOrigin(request).startsWith("https:"),
    httpOnly: true,
    sameSite: "lax" as const,
    maxAge,
  };
}

function validateRequest(request: NextRequest) {
  if (request.method === "GET") return;
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  // Browsers cannot submit JSON cross-origin without a successful CORS preflight.
  // Also check Origin and Fetch Metadata for browsers that supply them.
  if (
    (origin && origin !== siteOrigin(request)) ||
    (site && site !== "same-origin")
  ) {
    throw new ApiError(403, "Invalid request origin.");
  }
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    throw new ApiError(415, "Send a JSON request.");
  }
}

// Also cap chunked requests where there is no Content-Length.
export async function body(request: NextRequest, max = 4096) {
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Missing request body.");
  const data: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new ApiError(413, "Request is too large.");
    }
    data.push(value);
  }
  try {
    return object(JSON.parse(Buffer.concat(data).toString("utf8")));
  } catch {
    throw new ApiError(400, "Invalid JSON body.");
  }
}

export async function api(
  request: NextRequest,
  handler: () => Promise<NextResponse>,
) {
  let response: NextResponse;
  try {
    validateRequest(request);
    response = await handler();
  } catch (error) {
    if (error instanceof ApiError) {
      response = NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    } else {
      console.error("API request failed", error);
      response = NextResponse.json(
        { error: "Please try again later." },
        { status: 500 },
      );
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export function limit(bucket: string, maximum: number, seconds = 60) {
  const now = Date.now();
  database().prepare("DELETE FROM limits WHERE until <= ?").run(now);
  const result = one<{ hits: number }>(
    `
    INSERT INTO limits (digest, until, hits) VALUES (?, ?, 1)
    ON CONFLICT(digest) DO UPDATE SET hits = hits + 1
    RETURNING hits
  `,
    digest(bucket),
    now + seconds * 1000,
  );
  if (!result || result.hits > maximum) {
    throw new ApiError(429, "Too many requests. Try again later.");
  }
}

export function limitAuth(request: NextRequest) {
  // Only trust this header when the deployment explicitly overwrites it at the proxy.
  const ip =
    process.env.TRUST_PROXY === "1" && request.headers.get("x-real-ip");
  if (ip && isIP(ip)) limit(`auth:${ip}`, 25);
  else limit("auth:global", 120);
}
