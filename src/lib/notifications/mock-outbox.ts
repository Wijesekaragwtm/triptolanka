export interface MockOutboxEntry {
  id: string;
  channel: "EMAIL" | "SMS" | "WHATSAPP";
  recipient: string;
  subject?: string;
  body_text: string;
  otp_code?: string;
  metadata?: Record<string, any>;
  created_at: string;
}

const MAX_MESSAGES = 50;

/**
 * Validates whether a destination/recipient is an authorized mock test account.
 * User Rule: Fixed OTP and mock messaging work strictly and only for seeded mock accounts (@example.com).
 * No code treats any active or historical domain address as a mock account.
 */
export function isSeededMockAccount(destination: string): boolean {
  if (!destination) return false;
  const clean = destination.trim().toLowerCase();
  return clean.endsWith("@example.com");
}

/**
 * Records an outbound communication into the mock outbox.
 * Refuses execution if APP_ENV is production.
 * Must persist directly to PostgreSQL table public.mock_outbox_messages with 50-message retention.
 */
export async function recordMockOutboxMessage(params: {
  channel: "EMAIL" | "SMS" | "WHATSAPP";
  recipient: string;
  subject?: string;
  body_text: string;
  otp_code?: string;
  metadata?: Record<string, any>;
}): Promise<MockOutboxEntry> {
  if (process.env.APP_ENV === "production") {
    throw new Error("SECURITY VIOLATION: Cannot record to mock outbox in production environment.");
  }

  // Guard fixed OTP: Fixed OTP is accepted only for seeded mock accounts (@example.com)
  if (params.otp_code && !isSeededMockAccount(params.recipient)) {
    throw new Error(`SECURITY VIOLATION: Fixed OTP refused for non-seeded recipient: ${params.recipient}`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error("DATABASE_UNAVAILABLE: mock_outbox_messages table requires Supabase database credentials.");
  }

  // 1. Insert new record
  const insertResp = await fetch(`${supabaseUrl}/rest/v1/mock_outbox_messages`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      channel: params.channel,
      recipient: params.recipient,
      subject: params.subject || null,
      body_text: params.body_text,
      otp_code: params.otp_code || null,
      metadata: params.metadata || {},
    }),
  });

  if (!insertResp.ok) {
    const errText = await insertResp.text().catch(() => "");
    throw new Error(`DATABASE_ERROR: Failed to insert into mock_outbox_messages (HTTP ${insertResp.status}): ${errText}`);
  }

  const inserted = await insertResp.json();
  const entry = inserted[0] as MockOutboxEntry;

  // 2. Enforce 50-message retention limit: delete messages beyond the latest 50
  try {
    const listResp = await fetch(
      `${supabaseUrl}/rest/v1/mock_outbox_messages?select=id&order=created_at.desc&offset=${MAX_MESSAGES}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      }
    );
    if (listResp.ok) {
      const overflow = (await listResp.json()) as Array<{ id: string }>;
      if (overflow && overflow.length > 0) {
        const idsToDelete = overflow.map((r) => r.id);
        await fetch(
          `${supabaseUrl}/rest/v1/mock_outbox_messages?id=in.(${idsToDelete.join(",")})`,
          {
            method: "DELETE",
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
            },
          }
        );
      }
    }
  } catch {}

  return entry;
}

/**
 * Retrieves the latest mock outbox messages from PostgreSQL table.
 */
export async function getMockOutboxMessages(): Promise<MockOutboxEntry[]> {
  if (process.env.APP_ENV === "production") {
    return [];
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error("DATABASE_UNAVAILABLE: mock_outbox_messages table requires Supabase database credentials.");
  }

  const resp = await fetch(
    `${supabaseUrl}/rest/v1/mock_outbox_messages?order=created_at.desc&limit=${MAX_MESSAGES}&select=*`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    }
  );

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`DATABASE_ERROR: Failed to query mock_outbox_messages (HTTP ${resp.status}): ${errText}`);
  }

  return (await resp.json()) as MockOutboxEntry[];
}

/**
 * Purges all messages from the mock outbox in PostgreSQL.
 */
export async function purgeMockOutboxMessages(): Promise<void> {
  if (process.env.APP_ENV === "production") {
    throw new Error("SECURITY VIOLATION: Cannot purge mock outbox in production.");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error("DATABASE_UNAVAILABLE: mock_outbox_messages table requires Supabase database credentials.");
  }

  const resp = await fetch(
    `${supabaseUrl}/rest/v1/mock_outbox_messages?id=neq.00000000-0000-0000-0000-000000000000`,
    {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    }
  );

  if (!resp.ok) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`DATABASE_ERROR: Failed to purge mock_outbox_messages (HTTP ${resp.status}): ${errText}`);
  }
}
