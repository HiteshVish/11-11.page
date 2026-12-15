import type { NextRequest } from "next/server";
import { mutateWish } from "@/server/mutations";
import { replyToWish } from "@/server/wishes";

export function POST(
  request: NextRequest,
  context: RouteContext<"/api/wishes/[id]/comments">,
) {
  return mutateWish(request, context.params, replyToWish);
}
