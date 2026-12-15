import { type NextRequest, NextResponse } from "next/server";
import { digest, googleLogin, secret } from "./accounts";
import { signIn } from "./auth";
import { cookieOptions, limitAuth, siteOrigin } from "./http";
import { object, text } from "./validation";

const FLOW = "wish_google";
const CALLBACK = "/api/auth/google/callback";

function credentials(request: NextRequest) {
  const client_id = process.env.GOOGLE_CLIENT_ID;
  const client_secret = process.env.GOOGLE_CLIENT_SECRET;
  const origin = siteOrigin(request);
  if (!client_id || !client_secret) return null;
  return { client_id, client_secret, redirect_uri: origin + CALLBACK };
}

function fail(request: NextRequest, reason: "unconfigured" | "error") {
  const response = NextResponse.redirect(
    new URL(`/?auth=${reason}#login`, siteOrigin(request)),
  );
  response.cookies.set(FLOW, "", cookieOptions(request, 0));
  return response;
}

export function beginGoogle(request: NextRequest) {
  const config = credentials(request);
  if (!config) return fail(request, "unconfigured");
  limitAuth(request);
  const state = secret();
  const verifier = secret();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.client_id,
    redirect_uri: config.redirect_uri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: digest(verifier),
    code_challenge_method: "S256",
  }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set(
    FLOW,
    `${state}.${verifier}`,
    cookieOptions(request, 600),
  );
  return response;
}

export async function finishGoogle(request: NextRequest) {
  const config = credentials(request);
  if (!config) return fail(request, "unconfigured");
  const [state, verifier] = request.cookies.get(FLOW)?.value.split(".") ?? [];
  const query = request.nextUrl.searchParams;
  const code = query.get("code");
  if (!state || !verifier || !code || query.get("state") !== state)
    return fail(request, "error");

  try {
    const exchange = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        ...config,
        code,
        code_verifier: verifier,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!exchange.ok) return fail(request, "error");
    const token = text(
      object(await exchange.json()).access_token,
      "token",
      8192,
    );
    // Retrieve the verified profile directly with this flow's access token.
    const profile = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!profile.ok) return fail(request, "error");
    const user = googleLogin(object(await profile.json()));
    const redirect = NextResponse.redirect(
      new URL("/#vault", siteOrigin(request)),
    );
    redirect.cookies.set(FLOW, "", cookieOptions(request, 0));
    return signIn(request, redirect, user.id);
  } catch {
    return fail(request, "error");
  }
}
