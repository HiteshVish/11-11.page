import type { NextRequest } from "next/server";
import { finishGoogle } from "@/server/google";
import { api } from "@/server/http";

export function GET(request: NextRequest) {
  return api(request, () => finishGoogle(request));
}
