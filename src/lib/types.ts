export type MiningLane = "Hashcash" | "PoST" | "Legacy";

export interface Overview {
  chain: string;
  height: number;
  headers: number;
  syncing: boolean;
  verificationProgress: number;
  bestBlockHash: string;
  difficulty: number;
  networkHashrate: number;
  mempoolTransactions: number;
  connections: number;
  inboundConnections: number;
  outboundConnections: number;
  clientVersion: string;
  relayFee: number;
  warnings: string;
  recentBlocks: Array<{
    height: number;
    hash: string;
    time: number;
    transactionCount: number;
    lane: MiningLane;
  }>;
  recentLaneCounts: { hashcash: number; post: number; legacy: number };
  addressIndex: { height: number | null; blockCount: number };
  stratumUrl: string;
  seedNode: string;
  poolHashrate: string;
}

export interface RpcBlock {
  hash: string;
  confirmations: number;
  height: number;
  version: number;
  versionHex?: string;
  time: number;
  bits: string;
  difficulty: number;
  previousblockhash?: string;
  nextblockhash?: string;
  size?: number;
  weight?: number;
  nTx?: number;
  tx: Array<string | RpcTransaction>;
}

export interface RpcTransaction {
  txid: string;
  hash?: string;
  version: number;
  size?: number;
  weight?: number;
  locktime: number;
  blockhash?: string;
  confirmations?: number;
  time?: number;
  blocktime?: number;
  vin: Array<{
    txid?: string;
    vout?: number;
    coinbase?: string;
    sequence: number;
  }>;
  vout: Array<{
    value: number;
    n: number;
    scriptPubKey: {
      asm?: string;
      type?: string;
      address?: string;
      addresses?: string[];
    };
  }>;
}

export interface AddressHistory {
  address: string;
  balanceUnits: number;
  receivedUnits: number;
  spentUnits: number;
  indexedHeight: number;
  currentHeight: number;
  history: Array<{
    txid: string;
    height: number;
    time: number;
    receivedUnits: number;
    spentUnits: number;
  }>;
}
