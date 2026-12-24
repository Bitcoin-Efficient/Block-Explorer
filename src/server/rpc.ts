import { readFile } from "node:fs/promises";

interface RpcEnvelope<T> {
  result: T;
  error: { code: number; message: string } | null;
  id: number;
}

interface RpcCall {
  method: string;
  params?: unknown[];
}

export class BitcoinRpcError extends Error {
  constructor(
    message: string,
    readonly code?: number,
  ) {
    super(message);
    this.name = "BitcoinRpcError";
  }
}

let nextRequestId = 1;

async function getAuthorization(): Promise<string | undefined> {
  const user = process.env.BTCE_RPC_USER;
  const password = process.env.BTCE_RPC_PASSWORD;
  if (user && password) {
    return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
  }
  if (user || password) {
    throw new Error("Set both BTCE_RPC_USER and BTCE_RPC_PASSWORD, or configure BTCE_RPC_COOKIE_FILE.");
  }

  const cookiePath = process.env.BTCE_RPC_COOKIE_FILE;
  if (!cookiePath) {
    if (process.env.BTCE_RPC_ALLOW_UNAUTHENTICATED !== "false") {
      return undefined;
    }
    throw new Error("Configure Bitcoin Efficient RPC credentials or BTCE_RPC_COOKIE_FILE in the server environment.");
  }
  let cookie: string;
  try {
    cookie = (await readFile(cookiePath, "utf8")).trim();
  } catch {
    throw new Error("Bitcoin Efficient RPC cookie is unavailable; check BTCE_RPC_COOKIE_FILE on the server.");
  }
  if (!cookie || !cookie.includes(":")) {
    throw new Error("The configured Bitcoin Efficient RPC cookie file is empty or invalid.");
  }
  return `Basic ${Buffer.from(cookie).toString("base64")}`;
}

function getRpcUrl(): string {
  const value = process.env.BTCE_RPC_URL ?? "https://rpc.bitcoinefficient.com";
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("BTCE_RPC_URL must be an HTTP(S) URL without embedded credentials.");
  }
  return url.toString();
}

async function postRpc<T>(body: unknown): Promise<T> {
  const authorization = await getAuthorization();
  const response = await fetch(getRpcUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authorization ? { authorization } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(Number(process.env.BTCE_RPC_TIMEOUT_MS ?? 15000)),
  });

  let envelope: T;
  try {
    envelope = await response.json() as T;
  } catch {
    if (!response.ok) {
      throw new Error(`Bitcoin Efficient RPC returned HTTP ${response.status}.`);
    }
    throw new Error("Bitcoin Efficient RPC returned an invalid JSON response.");
  }
  if (!response.ok) {
    const rpcError = (envelope as RpcEnvelope<unknown>).error;
    if (rpcError) throw new BitcoinRpcError(rpcError.message, rpcError.code);
  }
  return envelope;
}

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const id = nextRequestId++;
  const envelope = await postRpc<RpcEnvelope<T>>({
    jsonrpc: "1.0",
    id,
    method,
    params,
  });
  if (envelope.error) throw new BitcoinRpcError(envelope.error.message, envelope.error.code);
  return envelope.result;
}

export async function rpcBatch<T>(calls: RpcCall[]): Promise<T[]> {
  if (calls.length === 0) return [];
  return Promise.all(calls.map((call) => rpc<T>(call.method, call.params ?? [])));
}
