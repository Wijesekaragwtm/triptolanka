import { z } from "zod";

/**
 * FLOW-05: Registration validation policy
 * 8+ characters, uppercase, number, symbol
 */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special symbol");

export const registrationSchema = z
  .object({
    fullName: z.string().min(2, "Full name must be at least 2 characters"),
    email: z.string().email("Invalid email address"),
    whatsappPhone: z
      .string()
      .regex(/^\+[1-9]\d{6,14}$/, "Must be a valid international phone number (e.g. +94771234567)"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});

export const otpVerifySchema = z.object({
  phone: z.string(),
  code: z.string().length(6, "OTP must be a 6-digit code"),
});

export const magicLinkLookupSchema = z.object({
  bookingRef: z.string().min(3),
  email: z.string().email(),
});

