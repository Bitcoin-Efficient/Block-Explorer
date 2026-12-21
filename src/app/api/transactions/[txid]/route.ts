import type { RpcTransaction } from "@/lib/types";
import { getDatabase } from "@/server/database";
import { apiError } from "@/server/http";
import { rpc } from "@/server/rpc";

export async function GET(
  _request: Request,
  context: { params: Promise<{ txid: string }> },
): Promise<Response> {
  try {
    const { txid: rawTxid } = await context.params;
    const txid = rawTxid.toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(txid)) {
      return Response.json({ error: "Transaction IDs must be 64 hexadecimal characters." }, { status: 400 });
    }
    const record = getDatabase().prepare("SELECT block_hash, height FROM transactions WHERE txid = ?")
      .get(txid) as { block_hash: string; height: number } | undefined;
    const transaction = record
      ? await rpc<RpcTransaction>("getrawtransaction", [txid, true, record.block_hash])
      : await rpc<RpcTransaction>("getrawtransaction", [txid, true]);
    return Response.json({
      ...transaction,
      indexedHeight: record?.height ?? null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
