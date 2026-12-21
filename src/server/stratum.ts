import "server-only";

import { createConnection } from "node:net";

export interface StratumStatus {
  reachable: boolean;
  endpoint: string;
  extranonceSize: number | null;
  difficulty: number | null;
  error: string | null;
}

export async function getStratumStatus(): Promise<StratumStatus> {
  const endpoint = process.env.BTCE_STRATUM_URL ?? "stratum+tcp://seed.bitcoinefficient.com:3333";
  const match = /^stratum\+tcp:\/\/([^:/]+):(\d+)$/i.exec(endpoint);
  if (!match) {
    return {
      reachable: false,
      endpoint,
      extranonceSize: null,
      difficulty: null,
      error: "The Stratum URL is not valid.",
    };
  }

  const [, host, portText] = match;
  const port = Number(portText);
  return new Promise((resolve) => {
    let settled = false;
    let response = "";
    const socket = createConnection({ host, port }, () => {
      socket.write(`${JSON.stringify({
        id: 1,
        method: "mining.subscribe",
        params: ["BitcoinEfficientExplorer/1.0"],
      })}\n`);
    });

    socket.setTimeout(5000);
    socket.once("timeout", () => finish(false, "The Stratum server did not respond."));
    socket.once("error", (error) => finish(false, error.message));
    socket.once("close", () => finish(false, "The Stratum connection closed before a subscription response."));
    socket.on("data", (chunk) => {
      response += chunk.toString();
      const line = response.split("\n").find((item) => item.trim());
      if (!line) return;
      try {
        const message = JSON.parse(line) as {
          id?: number;
          error?: unknown;
          result?: [unknown, string, number];
        };
        if (message.id !== 1 || message.error) return;
        const result = message.result;
        if (!Array.isArray(result) || typeof result[2] !== "number") {
          finish(false, "The Stratum server returned an unexpected subscription response.");
          return;
        }
        finish(true, null, result[2]);
      } catch {
        finish(false, "The Stratum server returned invalid JSON.");
      }
    });

    function finish(reachable: boolean, error: string | null, extranonceSize: number | null = null) {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({
        reachable,
        endpoint,
        extranonceSize,
        difficulty: null,
        error,
      });
    }
  });
}
