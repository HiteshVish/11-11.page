import { type NextRequest, NextResponse } from "next/server";
import { requireUser } from "./auth";
import { api, body, limit } from "./http";
import { id, type Input } from "./validation";

export function mutateWish(
  request: NextRequest,
  params: Promise<{ id: string }>,
  mutate: (userId: number, wishId: number, input: Input) => void,
) {
  return api(request, async () => {
    const input = await body(request);
    const wishId = id(Number((await params).id));
    const user = await requireUser();
    limit(`activity:${user.id}`, 90);
    mutate(user.id, wishId, input);
    return NextResponse.json({});
  });
}
