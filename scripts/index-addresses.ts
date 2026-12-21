import type Database from "better-sqlite3";
import { existsSync } from "node:fs";
import type { RpcTransaction } from "../src/lib/types";
import { getDatabase } from "../src/server/database";
import { rpc, rpcBatch } from "../src/server/rpc";

const localEnvironment = ".env.local";
if (existsSync(localEnvironment)) {
  process.loadEnvFile(localEnvironment);
}

interface BlockchainInfo {
  chain: string;
  blocks: number;
  pruned: boolean;
}

interface VerboseBlock {
  hash: string;
  height: number;
  time: number;
  tx: RpcTransaction[];
}

interface SpendableOutput {
  address: string;
  amount_units: number;
  created_height: number;
}

function toUnits(amount: number): number {
  const units = Math.round(amount * 100_000);
  if (!Number.isSafeInteger(units) || units < 0) {
    throw new Error(`RPC returned an out-of-range BTCE output amount: ${amount}`);
  }
  return units;
}

function addAddressEvent(
  database: Database.Database,
  address: string,
  txid: string,
  height: number,
  time: number,
  kind: "received_units" | "spent_units",
  amount: number,
): void {
  database.prepare(`
    INSERT INTO address_events (address, txid, height, time, ${kind})
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(address, txid) DO UPDATE SET ${kind} = ${kind} + excluded.${kind}
  `).run(address, txid, height, time, amount);
}

function indexBlock(database: Database.Database, block: VerboseBlock): void {
  const writeBlock = database.transaction(() => {
    database.prepare(
      "INSERT INTO blocks (height, hash, time, transaction_count) VALUES (?, ?, ?, ?)",
    ).run(block.height, block.hash, block.time, block.tx.length);

    const insertTransaction = database.prepare(
      "INSERT INTO transactions (txid, block_hash, height, time, position) VALUES (?, ?, ?, ?, ?)",
    );
    const findOutput = database.prepare(
      "SELECT address, amount_units, created_height FROM unspent_outputs WHERE txid = ? AND vout = ?",
    );
    const deleteOutput = database.prepare(
      "DELETE FROM unspent_outputs WHERE txid = ? AND vout = ?",
    );
    const insertSpend = database.prepare(`
      INSERT INTO input_spends
        (txid, input_index, prev_txid, prev_vout, address, amount_units, prev_height)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertOutput = database.prepare(`
      INSERT INTO unspent_outputs (txid, vout, address, amount_units, created_height)
      VALUES (?, ?, ?, ?, ?)
    `);

    block.tx.forEach((tx, position) => {
      insertTransaction.run(tx.txid, block.hash, block.height, block.time, position);
      tx.vin.forEach((input, inputIndex) => {
        if (!input.txid || input.vout === undefined) return;
        const previous = findOutput.get(input.txid, input.vout) as SpendableOutput | undefined;
        if (!previous) return;
        insertSpend.run(tx.txid, inputIndex, input.txid, input.vout, previous.address, previous.amount_units, previous.created_height);
        addAddressEvent(database, previous.address, tx.txid, block.height, block.time, "spent_units", previous.amount_units);
        deleteOutput.run(input.txid, input.vout);
      });

      tx.vout.forEach((output) => {
        const address = output.scriptPubKey.address ?? output.scriptPubKey.addresses?.[0];
        if (!address) return;
        const amount = toUnits(output.value);
        if (amount === 0) return;
        insertOutput.run(tx.txid, output.n, address, amount, block.height);
        addAddressEvent(database, address, tx.txid, block.height, block.time, "received_units", amount);
      });
    });

    database.prepare(
      "INSERT INTO indexer_state (key, value) VALUES ('last_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    ).run(block.hash);
  });
  writeBlock();
}

function rollbackTo(database: Database.Database, height: number): void {
  const rollback = database.transaction(() => {
    const priorOutputs = database.prepare(`
      SELECT s.prev_txid, s.prev_vout, s.address, s.amount_units, s.prev_height
      FROM input_spends s
      JOIN transactions t ON t.txid = s.txid
      WHERE t.height > ? AND s.prev_height <= ?
    `).all(height, height) as Array<{
      prev_txid: string;
      prev_vout: number;
      address: string;
      amount_units: number;
      prev_height: number;
    }>;
    const restore = database.prepare(`
      INSERT OR REPLACE INTO unspent_outputs (txid, vout, address, amount_units, created_height)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const output of priorOutputs) {
      restore.run(output.prev_txid, output.prev_vout, output.address, output.amount_units, output.prev_height);
    }

    database.prepare("DELETE FROM unspent_outputs WHERE created_height > ?").run(height);
    database.prepare("DELETE FROM address_events WHERE height > ?").run(height);
    database.prepare("DELETE FROM input_spends WHERE txid IN (SELECT txid FROM transactions WHERE height > ?)").run(height);
    database.prepare("DELETE FROM transactions WHERE height > ?").run(height);
    database.prepare("DELETE FROM blocks WHERE height > ?").run(height);
    const tip = database.prepare("SELECT hash FROM blocks WHERE height = ?").get(height) as { hash: string } | undefined;
    if (tip) {
      database.prepare(
        "INSERT INTO indexer_state (key, value) VALUES ('last_hash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      ).run(tip.hash);
    } else {
      database.prepare("DELETE FROM indexer_state WHERE key = 'last_hash'").run();
    }
  });
  rollback();
}

async function reconcileTip(database: Database.Database, chain: BlockchainInfo): Promise<number> {
  const indexed = database.prepare("SELECT height, hash FROM blocks ORDER BY height DESC LIMIT 1")
    .get() as { height: number; hash: string } | undefined;
  if (!indexed) return 0;

  let commonHeight = Math.min(indexed.height, chain.blocks);
  while (commonHeight >= 0) {
    const indexedBlock = database.prepare("SELECT hash FROM blocks WHERE height = ?").get(commonHeight) as { hash: string } | undefined;
    if (indexedBlock) {
      const nodeHash = await rpc<string>("getblockhash", [commonHeight]);
      if (nodeHash === indexedBlock.hash) break;
    }
    commonHeight -= 1;
  }
  if (commonHeight < indexed.height) {
    console.warn(`Chain reorganization detected; rolling address index back to block ${commonHeight}.`);
    rollbackTo(database, commonHeight);
  }
  return commonHeight + 1;
}

async function run(): Promise<void> {
  const database = getDatabase();
  let chain = await rpc<BlockchainInfo>("getblockchaininfo");
  if (chain.pruned) {
    throw new Error("Address history indexing requires an unpruned Bitcoin Efficient node.");
  }
  console.log(`Address indexer connected to ${chain.chain}; current node height ${chain.blocks}.`);

  while (true) {
    chain = await rpc<BlockchainInfo>("getblockchaininfo");
    const nextHeight = await reconcileTip(database, chain);
    if (nextHeight > chain.blocks) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      continue;
    }

    const heights = Array.from({ length: Math.min(5, chain.blocks - nextHeight + 1) }, (_, index) => nextHeight + index);
    const hashes = await rpcBatch<string>(heights.map((height) => ({ method: "getblockhash", params: [height] })));
    const blocks = await rpcBatch<VerboseBlock>(
      hashes.map((hash) => ({ method: "getblock", params: [hash, 2] })),
    );
    for (const block of blocks) {
      indexBlock(database, block);
      if (block.height % 100 === 0) {
        console.log(`Indexed block ${block.height} (${block.tx.length} transactions).`);
      }
    }
  }
}

run().catch((error: unknown) => {
  console.error("Address indexer stopped:", error);
  process.exitCode = 1;
});
