import { type NextRequest, NextResponse } from "next/server";
import { login, register } from "@/server/accounts";
import { signIn, signOut } from "@/server/auth";
import { api, body, limit, limitAuth } from "@/server/http";
import { ApiError, emailAddress } from "@/server/validation";

export async function POST(
  request: NextRequest,
  context: RouteContext<"/api/auth/[action]">,
) {
  return api(request, async () => {
    const { action } = await context.params;
    if (action === "logout") return signOut(request, NextResponse.json({}));
    if (action !== "login" && action !== "register")
      throw new ApiError(404, "Unknown action.");
    limitAuth(request);
    const input = await body(request);
    limit(`${action}:${emailAddress(input.email)}`, 10, 15 * 60);
    const user =
      action === "login" ? await login(input) : await register(input);
    return signIn(request, NextResponse.json({ user }), user.id);
  });
}
