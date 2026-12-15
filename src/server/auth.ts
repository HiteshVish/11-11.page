import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";
import {
  newSession,
  revokeSession,
  SESSION_SECONDS,
  sessionUser,
} from "./accounts";
import { cookieOptions } from "./http";
import { ApiError } from "./validation";

const SESSION = "wish_session";

export async function currentUser() {
  return sessionUser((await cookies()).get(SESSION)?.value);
}

export async function requireUser(admin = false) {
  const user = await currentUser();
  if (!user) throw new ApiError(401, "Sign in to continue.");
  if (admin && !user.admin)
    throw new ApiError(403, "Administrator access required.");
  return user;
}

export function signIn(
  request: NextRequest,
  response: NextResponse,
  userId: number,
) {
  const raw = newSession(userId, request.cookies.get(SESSION)?.value);
  response.cookies.set(SESSION, raw, cookieOptions(request, SESSION_SECONDS));
  return response;
}

export function signOut(request: NextRequest, response: NextResponse) {
  revokeSession(request.cookies.get(SESSION)?.value);
  response.cookies.set(SESSION, "", cookieOptions(request, 0));
  return response;
}
