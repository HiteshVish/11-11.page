import { type NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/server/auth";
import { api, body, limit } from "@/server/http";
import { saveDrafts } from "@/server/wishes";

export function POST(request: NextRequest) {
  return api(request, async () => {
    const user = await requireUser();
    const input = await body(request, 350_000);
    limit(`drafts:${user.id}`, 12);
    saveDrafts(user.id, input);
    return NextResponse.json({});
  });
}
