import { getMiningLane } from "@/lib/format";
import { getRecentBlocks } from "@/server/blocks";
import { getDatabase } from "@/server/database";
import { apiError } from "@/server/http";
import { rpc } from "@/server/rpc";

interface BlockchainInfo {
  chain: string;
  blocks: number;
  headers: number;
  verificationprogress: number;
  initialblockdownload: boolean;
  bestblockhash: string;
  difficulty: number;
  warnings: string | string[];
}

interface NetworkInfo {
  connections: number;
  subversion: string;
  relayfee: number;
}

interface PeerInfo {
  inbound: boolean;
}

interface MempoolInfo {
  size: number;
}

export async function GET(): Promise<Response> {
  try {
    const [chain, networkHashps, mempool, network, peers] = await Promise.all([
      rpc<BlockchainInfo>("getblockchaininfo"),
      rpc<number>("getnetworkhashps"),
      rpc<MempoolInfo>("getmempoolinfo"),
      rpc<NetworkInfo>("getnetworkinfo"),
      rpc<PeerInfo[]>("getpeerinfo"),
    ]);

    const recentBlocks = chain.blocks > 0 ? await getRecentBlocks(chain.blocks, 8) : [];
    const recentLaneCounts = recentBlocks.reduce(
      (counts, block) => {
        if (block.lane === "PoST") counts.post += 1;
        else if (block.lane === "Hashcash") counts.hashcash += 1;
        else counts.legacy += 1;
        return counts;
      },
      { hashcash: 0, post: 0, legacy: 0 },
    );
    const database = getDatabase();
    const index = database.prepare("SELECT MAX(height) AS height, COUNT(*) AS blockCount FROM blocks")
      .get() as { height: number | null; blockCount: number };

    return Response.json({
      chain: chain.chain,
      height: chain.blocks,
      headers: chain.headers,
      syncing: chain.initialblockdownload,
      verificationProgress: chain.verificationprogress,
      bestBlockHash: chain.bestblockhash,
      difficulty: chain.difficulty,
      networkHashrate: networkHashps,
      mempoolTransactions: mempool.size,
      connections: network.connections,
      inboundConnections: peers.filter((peer) => peer.inbound).length,
      outboundConnections: peers.filter((peer) => !peer.inbound).length,
      clientVersion: network.subversion,
      relayFee: network.relayfee,
      warnings: Array.isArray(chain.warnings) ? chain.warnings.join(" ") : chain.warnings,
      recentBlocks,
      recentLaneCounts,
      addressIndex: { height: index.height, blockCount: index.blockCount },
      nextBlockLane: getMiningLane(0, chain.blocks + 1),
      stratumUrl: process.env.BTCE_STRATUM_URL ?? "stratum+tcp://seed.bitcoinefficient.com:3333",
      seedNode: process.env.BTCE_SEED_NODE ?? "seed.bitcoinefficient.com",
      poolHashrate: process.env.BTCE_POOL_HASHRATE ?? "Over 210 TH/s",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
