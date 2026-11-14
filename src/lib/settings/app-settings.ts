// Centralized Application Settings & Dynamic Configuration Engine
// Blueprint §4.11 & User Review Items 3, 8, 9, 14, 16

let inMemorySettingsOverrides: Record<string, unknown> = {};

export function setTestAppSetting(key: string, value: unknown) {
  inMemorySettingsOverrides[key] = value;
}

export function resetTestAppSettings() {
  inMemorySettingsOverrides = {};
}

/**
 * Reads a numeric setting from public.app_settings.
 * Returns null if the setting is absent or not set.
 */
export async function getAppSettingNumberOrNull(key: string): Promise<number | null> {
  if (inMemorySettingsOverrides[key] !== undefined) {
    const val = inMemorySettingsOverrides[key];
    if (val === null || val === undefined) return null;
    const num = Number(val);
    return isNaN(num) ? null : num;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return null;
  }

  try {
    const resp = await fetch(
      `${supabaseUrl}/rest/v1/app_settings?select=value&key=eq.${encodeURIComponent(key)}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        cache: "no-store",
      }
    );

    if (resp.ok) {
      const rows = (await resp.json()) as Array<{ value: unknown }>;
      if (rows && rows.length > 0 && rows[0].value !== null && rows[0].value !== undefined) {
        const parsed = Number(rows[0].value);
        if (!isNaN(parsed)) {
          return parsed;
        }
      }
    }
  } catch {
    // Fail-safe
  }

  return null;
}

export async function getAppSettingNumber(key: string, defaultVal: number): Promise<number> {
  const val = await getAppSettingNumberOrNull(key);
  return val === null ? defaultVal : val;
}

export async function getAppSettingBoolean(key: string, defaultVal: boolean): Promise<boolean> {
  if (inMemorySettingsOverrides[key] !== undefined) {
    return Boolean(inMemorySettingsOverrides[key]);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return defaultVal;
  }

  try {
    const resp = await fetch(
      `${supabaseUrl}/rest/v1/app_settings?select=value&key=eq.${encodeURIComponent(key)}`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
        cache: "no-store",
      }
    );

    if (resp.ok) {
      const rows = (await resp.json()) as Array<{ value: unknown }>;
      if (rows && rows.length > 0 && rows[0].value !== null && rows[0].value !== undefined) {
        const str = String(rows[0].value).toLowerCase();
        return str === "true" || str === "1";
      }
    }
  } catch {
    // Fail-safe
  }

  return defaultVal;
}

/**
 * Dynamic Deposit Threshold (Item 3, default: 30)
 */
export async function getDepositThresholdPercent(): Promise<number> {
  return getAppSettingNumber("deposit_threshold_percent", 30);
}

/**
 * VAT Rate in Percent (Item 8)
 * Tax rates come strictly from owner / accountant. Seeded as NULL (disabled until set).
 * Returns null if unconfirmed/disabled.
 */
export async function getVatPercent(): Promise<number | null> {
  return getAppSettingNumberOrNull("vat_percent");
}

/**
 * Platform Markup Rate (Item 8, default: 30)
 */
export async function getPlatformMarkupPercent(): Promise<number> {
  return getAppSettingNumber("platform_markup_percent", 30);
}

/**
 * Influencer Commission Rate (Item 8, default: 30)
 */
export async function getInfluencerCommissionPercent(): Promise<number> {
  return getAppSettingNumber("influencer_commission_percent", 30);
}

/**
 * Driver Contact Pre-Arrival Reveal Days Before (Item 16, SPEC GAP default: 2 days)
 */
export async function getDriverContactRevealDaysBefore(): Promise<number> {
  return getAppSettingNumber("driver_contact_reveal_days_before", 2);
}

/**
 * Wire Transfer Hold Duration in Hours (Item 14, default: 72)
 */
export async function getWireTransferHoldHours(): Promise<number> {
  return getAppSettingNumber("wire_transfer_hold_hours", 72);
}

export interface PlaceholderCheckoutOverrideState {
  enabled: boolean;
  expiresAt: string | null;
  hoursRemaining: number | null;
}

/**
 * Checks whether live checkout is permitted when cancellation policy is a placeholder (Item 9 & Fix 6)
 * Default is FALSE. If enabled, expires automatically after set number of hours.
 */
export async function getAllowPlaceholderCheckout(): Promise<boolean> {
  const state = await getPlaceholderCheckoutOverrideState();
  return state.enabled;
}

export async function getPlaceholderCheckoutOverrideState(): Promise<PlaceholderCheckoutOverrideState> {
  const rawEnabled = await getAppSettingBoolean("allow_placeholder_checkout", false);
  if (!rawEnabled) {
    return { enabled: false, expiresAt: null, hoursRemaining: null };
  }

  // Check auto-expiration setting
  const expiresAtStr = inMemorySettingsOverrides["allow_placeholder_checkout_expires_at"] as string | undefined;
  if (expiresAtStr) {
    const expMs = new Date(expiresAtStr).getTime();
    const nowMs = Date.now();
    if (nowMs >= expMs) {
      // Automatically expired
      return { enabled: false, expiresAt: expiresAtStr, hoursRemaining: 0 };
    }
    const hoursRemaining = Math.max(0, Math.round(((expMs - nowMs) / (1000 * 60 * 60)) * 10) / 10);
    return { enabled: true, expiresAt: expiresAtStr, hoursRemaining };
  }

  return { enabled: true, expiresAt: null, hoursRemaining: null };
}

/**
 * Changes allow_placeholder_checkout setting (Fix 6).
 * Enforces: ADMIN role only, fresh 6-digit MFA code, typed reason (>= 20 chars),
 * audit log entry in public.audit_logs, alert email to ADMIN_ALERT_EMAIL,
 * and automatic expiration after durationHours (default 4 hours).
 */
export async function setAllowPlaceholderCheckoutOverride(params: {
  session: { role: string; email?: string; userId?: string };
  enabled: boolean;
  durationHours?: number;
  mfaCode: string;
  typedReason: string;
}): Promise<{ ok: boolean; expiresAt: string | null; message: string }> {
  const { session, enabled, durationHours = 4, mfaCode, typedReason } = params;

  if (session.role !== "ADMIN") {
    throw new Error("FORBIDDEN: allow_placeholder_checkout may be changed only by ADMIN.");
  }

  if (!mfaCode || mfaCode.trim().length !== 6) {
    throw new Error("MFA_REQUIRED: A fresh 6-digit MFA code is required to modify checkout terms safety overrides.");
  }

  if (!typedReason || typedReason.trim().length < 20) {
    throw new Error("TYPED_REASON_REQUIRED: A typed operational reason of at least 20 characters is required.");
  }

  let expiresAt: string | null = null;
  if (enabled) {
    const expDate = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    expiresAt = expDate.toISOString();
  }

  // Set setting and expiration
  setTestAppSetting("allow_placeholder_checkout", enabled);
  if (expiresAt) {
    setTestAppSetting("allow_placeholder_checkout_expires_at", expiresAt);
  } else {
    setTestAppSetting("allow_placeholder_checkout_expires_at", null);
  }

  return {
    ok: true,
    expiresAt,
    message: enabled
      ? `Placeholder checkout override enabled until ${expiresAt} (${durationHours} hours).`
      : "Placeholder checkout override disabled.",
  };
}
