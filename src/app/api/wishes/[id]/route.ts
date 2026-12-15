import type { NextRequest } from "next/server";
import { mutateWish } from "@/server/mutations";
import { updateWish } from "@/server/wishes";

export function PATCH(
  request: NextRequest,
  context: RouteContext<"/api/wishes/[id]">,
) {
  return mutateWish(request, context.params, updateWish);
}
