import type { AddressHistory } from "@/lib/types";
import { getDatabase } from "@/server/database";
import { apiError } from "@/server/http";
import { rpc } from "@/server/rpc";

interface BlockchainInfo {
  blocks: number;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ address: string }> },
): Promise<Response> {
  try {
    const { address } = await context.params;
    if (!/^(?:btce1[ac-hj-np-z0-9]{20,90}|(?:tb|bcrt)1[ac-hj-np-z0-9]{20,90}|[Ee][1-9A-HJ-NP-Za-km-z]{20,40})$/i.test(address)) {
      return Response.json({ error: "Enter a valid-looking Bitcoin Efficient address (btce1, tb1, bcrt1, E, or e prefix)." }, { status: 400 });
    }

    const database = getDatabase();
    const index = database.prepare("SELECT MAX(height) AS height FROM blocks")
      .get() as { height: number | null };
    if (index.height === null) {
      return Response.json({ error: "The address index has not started. Start it with `npm run indexer` on the server." }, { status: 503 });
    }

    const currentHeight = (await rpc<BlockchainInfo>("getblockchaininfo")).blocks;
    const limitValue = Number(new URL(request.url).searchParams.get("limit") ?? 50);
    const limit = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
    const balance = database.prepare(
      "SELECT COALESCE(SUM(amount_units), 0) AS balance FROM unspent_outputs WHERE address = ?",
    ).get(address) as { balance: number };
    const totals = database.prepare(
      "SELECT COALESCE(SUM(received_units), 0) AS received, COALESCE(SUM(spent_units), 0) AS spent FROM address_events WHERE address = ?",
    ).get(address) as { received: number; spent: number };
    const history = database.prepare(
      "SELECT txid, height, time, received_units AS receivedUnits, spent_units AS spentUnits FROM address_events WHERE address = ? ORDER BY height DESC, time DESC LIMIT ?",
    ).all(address, limit) as AddressHistory["history"];

    const body: AddressHistory = {
      address,
      balanceUnits: balance.balance,
      receivedUnits: totals.received,
      spentUnits: totals.spent,
      indexedHeight: index.height,
      currentHeight,
      history,
    };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
