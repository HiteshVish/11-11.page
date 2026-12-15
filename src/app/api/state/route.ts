import { type NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { api } from "@/server/http";
import { snapshot } from "@/server/wishes";

export function GET(request: NextRequest) {
  return api(request, async () => {
    const user = await currentUser();
    if (request.nextUrl.searchParams.get("view") === "home") {
      return NextResponse.json({ user, mine: [], feed: [], streak: 0 });
    }
    return NextResponse.json(snapshot(user));
  });
}
