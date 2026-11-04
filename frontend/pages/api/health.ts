import type { NextApiRequest, NextApiResponse } from "next";

export interface HealthResponse {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  timestamp: string;
  version: string;
  nodeVersion: string;
  environment: string;
  services: {
    frontend: "operational";
    database: "connected" | "fallback_local";
    payments: "live" | "sandbox";
  };
}

export default function handler(
  req: NextApiRequest,
  res: NextApiResponse<HealthResponse>
) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).end();
  }

  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  const hasStripe = Boolean(process.env.STRIPE_SECRET_KEY);
  const hasPayhere = Boolean(
    process.env.PAYHERE_MERCHANT_ID && process.env.PAYHERE_SECRET
  );

  const payload: HealthResponse = {
    status: "ok",
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    version: "2.1.0",
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || "development",
    services: {
      frontend: "operational",
      database: hasSupabase ? "connected" : "fallback_local",
      payments: hasStripe || hasPayhere ? "live" : "sandbox",
    },
  };

  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  return res.status(200).json(payload);
}

