import type { RpcBlock } from "@/lib/types";
import { resolveBlockHash } from "@/server/blocks";
import { apiError } from "@/server/http";
import { rpc } from "@/server/rpc";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await context.params;
    const hash = await resolveBlockHash(id);
    const block = await rpc<RpcBlock>("getblock", [hash, 2]);
    return Response.json(block, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
