import "server-only";

import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

declare global {
  var explorerDatabase: Database.Database | undefined;
}

const schema = `
  CREATE TABLE IF NOT EXISTS blocks (
    height INTEGER PRIMARY KEY,
    hash TEXT NOT NULL UNIQUE,
    time INTEGER NOT NULL,
    transaction_count INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS transactions (
    txid TEXT PRIMARY KEY,
    block_hash TEXT NOT NULL,
    height INTEGER NOT NULL,
    time INTEGER NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS transactions_height ON transactions(height, position);
  CREATE TABLE IF NOT EXISTS unspent_outputs (
    txid TEXT NOT NULL,
    vout INTEGER NOT NULL,
    address TEXT NOT NULL,
    amount_units INTEGER NOT NULL,
    created_height INTEGER NOT NULL,
    PRIMARY KEY (txid, vout)
  );
  CREATE INDEX IF NOT EXISTS unspent_address ON unspent_outputs(address);
  CREATE TABLE IF NOT EXISTS address_events (
    address TEXT NOT NULL,
    txid TEXT NOT NULL,
    height INTEGER NOT NULL,
    time INTEGER NOT NULL,
    received_units INTEGER NOT NULL DEFAULT 0,
    spent_units INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (address, txid)
  );
  CREATE INDEX IF NOT EXISTS address_history ON address_events(address, height DESC);
  CREATE TABLE IF NOT EXISTS input_spends (
    txid TEXT NOT NULL,
    input_index INTEGER NOT NULL,
    prev_txid TEXT NOT NULL,
    prev_vout INTEGER NOT NULL,
    address TEXT NOT NULL,
    amount_units INTEGER NOT NULL,
    prev_height INTEGER NOT NULL,
    PRIMARY KEY (txid, input_index)
  );
  CREATE TABLE IF NOT EXISTS indexer_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`;

export function getDatabase(): Database.Database {
  if (globalThis.explorerDatabase) return globalThis.explorerDatabase;

  const path = resolve(process.env.DATABASE_PATH ?? "./data/address-index.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const database = new Database(path);
  database.pragma("journal_mode = WAL");
  database.pragma("synchronous = NORMAL");
  database.exec(schema);
  globalThis.explorerDatabase = database;
  return database;
}
