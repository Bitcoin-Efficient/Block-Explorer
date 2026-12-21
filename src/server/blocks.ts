import { getMiningLane } from "@/lib/format";
import type { RpcBlock } from "@/lib/types";
import { rpc, rpcBatch } from "./rpc";

export async function resolveBlockHash(id: string): Promise<string> {
  if (/^\d{1,10}$/.test(id)) {
    return rpc<string>("getblockhash", [Number(id)]);
  }
  if (/^[0-9a-f]{64}$/i.test(id)) {
    await rpc("getblockheader", [id, true]);
    return id.toLowerCase();
  }
  throw new Error("Enter a block height or 64-character block hash.");
}

export async function getRecentBlocks(height: number, count: number) {
  const firstHeight = Math.max(0, height - count + 1);
  const heights = Array.from({ length: height - firstHeight + 1 }, (_, index) => height - index);
  const hashes = await rpcBatch<string>(heights.map((item) => ({ method: "getblockhash", params: [item] })));
  const blocks = await rpcBatch<RpcBlock>(
    hashes.map((hash) => ({ method: "getblock", params: [hash, 1] })),
  );

  return blocks.map((block) => ({
    height: block.height,
    hash: block.hash,
    time: block.time,
    transactionCount: block.tx.length,
    lane: getMiningLane(block.version, block.height),
  }));
}
