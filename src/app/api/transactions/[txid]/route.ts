import type { RpcTransaction } from "@/lib/types";
import type { RpcBlock } from "@/lib/types";
import { getDatabase } from "@/server/database";
import { apiError } from "@/server/http";
import { rpc } from "@/server/rpc";

export async function GET(
  request: Request,
  context: { params: Promise<{ txid: string }> },
): Promise<Response> {
  try {
    const { txid: rawTxid } = await context.params;
    const txid = rawTxid.toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(txid)) {
      return Response.json({ error: "Transaction IDs must be 64 hexadecimal characters." }, { status: 400 });
    }
    const blockHash = new URL(request.url).searchParams.get("blockHash")?.toLowerCase();
    if (blockHash && /^[0-9a-f]{64}$/.test(blockHash)) {
      const block = await rpc<RpcBlock>("getblock", [blockHash, 2]);
      const transaction = block.tx
        .filter((item): item is RpcTransaction => typeof item !== "string")
        .find((item) => item.txid.toLowerCase() === txid);
      if (transaction) {
        return Response.json({
          ...transaction,
          indexedHeight: block.height,
        }, { headers: { "Cache-Control": "no-store" } });
      }
    }

    const chain = await rpc<{ blocks: number }>("getblockchaininfo");
    const firstHeight = Math.max(0, chain.blocks - 15);
    for (let height = chain.blocks; height >= firstHeight; height -= 1) {
      const hash = await rpc<string>("getblockhash", [height]);
      const block = await rpc<RpcBlock>("getblock", [hash, 2]);
      const transaction = block.tx
        .filter((item): item is RpcTransaction => typeof item !== "string")
        .find((item) => item.txid.toLowerCase() === txid);
      if (transaction) {
        return Response.json({
          ...transaction,
          indexedHeight: block.height,
        }, { headers: { "Cache-Control": "no-store" } });
      }
    }

    const record = getDatabase().prepare("SELECT block_hash, height FROM transactions WHERE txid = ?")
      .get(txid) as { block_hash: string; height: number } | undefined;
    if (record) {
      const block = await rpc<RpcBlock>("getblock", [record.block_hash, 2]);
      const transaction = block.tx
        .filter((item): item is RpcTransaction => typeof item !== "string")
        .find((item) => item.txid.toLowerCase() === txid);
      if (transaction) {
        return Response.json({
          ...transaction,
          indexedHeight: record.height,
        }, { headers: { "Cache-Control": "no-store" } });
      }
    }
    return Response.json({
      error: "The transaction was not found in the recent public block window.",
    }, { status: 404 });
  } catch (error) {
    return apiError(error);
  }
}
