import { BitcoinRpcError } from "./rpc";

export function apiError(error: unknown): Response {
  if (error instanceof BitcoinRpcError && error.code === -5) {
    return Response.json({ error: "No matching block or transaction was found." }, { status: 404 });
  }
  if (error instanceof BitcoinRpcError && error.code === -8) {
    return Response.json({ error: "The requested height or value is outside the node's valid range." }, { status: 400 });
  }
  console.error("Explorer API request failed:", error);
  const message = error instanceof Error ? error.message : "An unexpected server error occurred.";
  return Response.json({ error: message }, { status: 503 });
}
