# Bitcoin Efficient Block Explorer

Bitcoin Efficient-branded block explorer for the Proof of Computation network. It shows recent blocks, transactions, mining lanes, network statistics, and indexed address balances/history.

## Requirements

- Node.js 22.13 or newer
- A Bitcoin Efficient node with its JSON-RPC interface enabled and reachable from the app server
- For address history: an unpruned node with the complete chain data

The mainnet node uses peer-to-peer port `8633` and RPC port `8632`. Keep RPC bound to localhost or a trusted private network; never expose it to the public internet. The explorer connects server-side, so RPC credentials are not sent to browsers.

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `BTCE_RPC_COOKIE_FILE` to the node's RPC cookie file, or set both `BTCE_RPC_USER` and `BTCE_RPC_PASSWORD`. On Windows, the default data directory is `%APPDATA%\BitcoinEfficient`; on Linux it is `~/.bitcoin-efficient`.

3. Start the explorer:

   ```sh
   npm run dev
   ```

4. In a second terminal, start the address indexer:

   ```sh
   npm run indexer
   ```

The indexer starts at genesis to make address history complete. Bitcoin Efficient nodes retain Bitcoin history up to the fork block, so initial synchronization and indexing can take substantial time and disk space. Keep the indexer running; it follows new blocks and reconciles chain reorganizations. The index database is stored under `data/` by default and is not committed.

Use `npm run build` and `npm start` for a production build and server. Configure the RPC cookie and database path in the server environment before starting either process.

## Bitcoin Efficient details

- The explorer reads the Bitcoin Efficient chain; it does not use Bitcoin-mainnet explorer APIs.
- Post-fork block versions identify the Hashcash and PoST mining lanes.
- RPC amounts are already denominated in BTCE. The chain uses five decimal places (one BTCE is 100,000 satoshis); the address index stores those smallest units as integers.
- Address history is indexed locally from standard outputs with a recognized address. Unconfirmed transactions are not included in address balances.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `BTCE_RPC_URL` | `http://127.0.0.1:8632` | Node RPC URL |
| `BTCE_RPC_USER` / `BTCE_RPC_PASSWORD` | unset | RPC basic-auth credentials; set both |
| `BTCE_RPC_COOKIE_FILE` | unset | Path to the node's cookie file; alternative to credentials |
| `BTCE_RPC_ALLOW_UNAUTHENTICATED` | `false` | Allows a read-only/public RPC endpoint with no cookie or password; do not enable for private node RPC |
| `BTCE_RPC_TIMEOUT_MS` | `15000` | RPC request timeout |
| `DATABASE_PATH` | `./data/address-index.sqlite` | SQLite address-index path |
| `BTCE_SEED_NODE` | `seed.bitcoinefficient.com` | Public seed node name |
| `BTCE_STRATUM_URL` | `stratum+tcp://seed.bitcoinefficient.com:3333` | Public solo Stratum pool endpoint |
| `BTCE_POOL_HASHRATE` | `Over 210 TH/s` | Reported Hashcash capacity shown by the mining panel |

Do not commit `.env.local`, RPC cookies, passwords, or the generated address-index database.
