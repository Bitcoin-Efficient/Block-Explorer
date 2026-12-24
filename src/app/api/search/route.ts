import { resolveBlockHash } from "@/server/blocks";
import { getDatabase } from "@/server/database";
import { apiError } from "@/server/http";
import { BitcoinRpcError, rpc } from "@/server/rpc";

function isAddressQuery(value: string): boolean {
  return /^(?:btce1[ac-hj-np-z0-9]{20,90}|(?:tb|bcrt)1[ac-hj-np-z0-9]{20,90}|[Ee][1-9A-HJ-NP-Za-km-z]{20,40})$/i.test(value);
}

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query) return Response.json({ error: "Enter a block height, block hash, transaction ID, or Bitcoin Efficient address." }, { status: 400 });

  if (isAddressQuery(query)) {
    return Response.json({ href: `/address/${encodeURIComponent(query)}` });
  }

  try {
    if (/^\d{1,10}$/.test(query)) {
      await resolveBlockHash(query);
      return Response.json({ href: `/block/${query}` });
    }

    if (/^[0-9a-f]{64}$/i.test(query)) {
      try {
        await rpc("getblockheader", [query, true]);
        return Response.json({ href: `/block/${query.toLowerCase()}` });
      } catch (error) {
        if (!(error instanceof BitcoinRpcError) || error.code !== -5) throw error;
      }

      const tx = getDatabase().prepare("SELECT txid FROM transactions WHERE txid = ?")
        .get(query.toLowerCase());
      if (tx) return Response.json({ href: `/tx/${query.toLowerCase()}` });

      const mempool = await rpc<string[]>("getrawmempool");
      if (mempool.includes(query.toLowerCase())) {
        return Response.json({ href: `/tx/${query.toLowerCase()}` });
      }

      return Response.json({ href: `/tx/${query.toLowerCase()}` });
    }

    return Response.json({ error: "That search does not look like a supported Bitcoin Efficient block, transaction, or address." }, { status: 400 });
  } catch (error) {
    return apiError(error);
  }
}
