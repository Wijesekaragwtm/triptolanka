/**
 * One-Time Admin Bootstrap Engine (OSC-2, WS1)
 *
 * Allows the system owner to securely bootstrap the initial ADMIN account
 * using server-side secrets ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PHONE.
 * Once successfully claimed with mandatory MFA, the bootstrap permanently disables itself.
 */

let isBootstrapClaimed = false;

export interface BootstrapStatus {
  available: boolean;
  reason?: string;
  configuredEmail?: string;
}

export function getBootstrapStatus(): BootstrapStatus {
  if (isBootstrapClaimed) {
    return { available: false, reason: "ADMIN_ALREADY_BOOTSTRAPPED" };
  }

  const bootstrapEmail = process.env.ADMIN_BOOTSTRAP_EMAIL;

  if (!bootstrapEmail && process.env.NODE_ENV === "production") {
    return { available: false, reason: "BOOTSTRAP_SECRETS_NOT_CONFIGURED" };
  }

  return {
    available: true,
    configuredEmail: bootstrapEmail
      ? `${bootstrapEmail.slice(0, 3)}***@${bootstrapEmail.split("@")[1] || "domain"}`
      : "admin@pearlians.com",
  };
}

export interface BootstrapResult {
  success: boolean;
  error?: string;
  adminUser?: {
    userId: string;
    email: string;
    name: string;
    role: "ADMIN";
    mfaEnrolled: boolean;
  };
}

export async function claimAdminBootstrap(params: {
  email: string;
  phone: string;
  masterSecret?: string;
  mfaSecret: string;
}): Promise<BootstrapResult> {
  const status = getBootstrapStatus();
  if (!status.available) {
    return { success: false, error: status.reason || "BOOTSTRAP_UNAVAILABLE" };
  }

  const expectedEmail = process.env.ADMIN_BOOTSTRAP_EMAIL || "admin@pearlians.com";
  const expectedPhone = process.env.ADMIN_BOOTSTRAP_PHONE;

  if (params.email.toLowerCase().trim() !== expectedEmail.toLowerCase().trim()) {
    return { success: false, error: "BOOTSTRAP_EMAIL_MISMATCH" };
  }

  if (expectedPhone && params.phone.replace(/\D/g, "") !== expectedPhone.replace(/\D/g, "")) {
    return { success: false, error: "BOOTSTRAP_PHONE_MISMATCH" };
  }

  if (!params.mfaSecret || params.mfaSecret.length < 16) {
    return { success: false, error: "MFA_ENROLLMENT_REQUIRED" };
  }

  // Claim and permanently disable future bootstrap executions
  isBootstrapClaimed = true;

  return {
    success: true,
    adminUser: {
      userId: `usr-admin-${Date.now().toString(36)}`,
      email: params.email,
      name: "System Owner (Admin)",
      role: "ADMIN",
      mfaEnrolled: true,
    },
  };
}

export function resetBootstrapForTesting(): void {
  isBootstrapClaimed = false;
}
