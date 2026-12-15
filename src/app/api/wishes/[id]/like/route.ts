import type { NextRequest } from "next/server";
import { mutateWish } from "@/server/mutations";
import { likeWish } from "@/server/wishes";

export function POST(
  request: NextRequest,
  context: RouteContext<"/api/wishes/[id]/like">,
) {
  return mutateWish(request, context.params, likeWish);
}
