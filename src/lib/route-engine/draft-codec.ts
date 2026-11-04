/**
 * Stateless Draft URL Codec (?draft=<base64_compressed_json>)
 * Spec §7.1, FLOW-02, SEC-12 (Strict Zod validation + modern UTF-8 encoding)
 */
import { z } from "zod";

export const DraftStopSchema = z.object({
  destinationId: z.string().min(1).max(64),
  packages: z.array(z.string().min(1).max(64)).max(25),
  hotelId: z.string().max(64).optional(),
  roomTypeId: z.string().max(64).optional(),
  roomQty: z.number().int().min(1).max(20),
  mealPlan: z.string().min(1).max(16),
  vehicleType: z.string().max(32).optional(),
  vehicleQty: z.number().int().min(1).max(10),
});

export const DraftTourPayloadSchema = z.object({
  version: z.number().int().min(1).max(10),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  adults: z.number().int().min(1).max(30),
  children: z.number().int().min(0).max(20),
  childAges: z.array(z.number().int().min(0).max(17)).max(20),
  infants: z.number().int().min(0).max(10),
  residencyTier: z.enum(["FOREIGN", "SAARC", "LOCAL_NIC"]),
  stops: z.array(DraftStopSchema).min(0).max(20),
});

export type DraftTourPayload = z.infer<typeof DraftTourPayloadSchema>;

const MAX_DRAFT_PAYLOAD_BYTES = 32768; // 32 KB limit to prevent zip-bomb / memory attacks

function utf8ToBase64(str: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(str, "utf-8").toString("base64");
  }
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

function base64ToUtf8(base64Str: string): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64Str, "base64").toString("utf-8");
  }
  const binary = window.atob(base64Str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/**
 * Encodes draft state into a base64 string
 */
export function encodeDraftPayload(payload: DraftTourPayload): string {
  const jsonStr = JSON.stringify(payload);
  return utf8ToBase64(jsonStr);
}

/**
 * Decodes and strictly validates draft payload with Zod (SEC-12)
 */
export function decodeDraftPayload(base64Str: string): DraftTourPayload | null {
  try {
    if (!base64Str || base64Str.length > MAX_DRAFT_PAYLOAD_BYTES) {
      return null;
    }

    const jsonStr = base64ToUtf8(base64Str);
    const raw = JSON.parse(jsonStr);
    const parsed = DraftTourPayloadSchema.safeParse(raw);

    if (!parsed.success) {
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}
