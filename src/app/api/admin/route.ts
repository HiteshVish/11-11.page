import { type NextRequest, NextResponse } from "next/server";
import { dashboard, moderate } from "@/server/admin";
import { requireUser } from "@/server/auth";
import { api, body, limit } from "@/server/http";

export function GET(request: NextRequest) {
  return api(request, async () => {
    await requireUser(true);
    return NextResponse.json(dashboard(request.nextUrl.searchParams));
  });
}

export function PATCH(request: NextRequest) {
  return api(request, async () => {
    const input = await body(request);
    const user = await requireUser(true);
    limit(`admin:${user.id}`, 90);
    moderate(input);
    return NextResponse.json({});
  });
}
