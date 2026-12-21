import { apiError } from "@/server/http";
import { getStratumStatus } from "@/server/stratum";

export async function GET(): Promise<Response> {
  try {
    const status = await getStratumStatus();
    return Response.json({
      ...status,
      poolHashrate: process.env.BTCE_POOL_HASHRATE ?? "Over 210 TH/s",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
