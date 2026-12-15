import type { NextRequest } from "next/server";
import { beginGoogle } from "@/server/google";
import { api } from "@/server/http";

export function GET(request: NextRequest) {
  return api(request, async () => beginGoogle(request));
}
