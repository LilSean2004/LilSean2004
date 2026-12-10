import { z } from "zod";

// E.164-style: optional +, 9–15 digits. Normalised before storage.
const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => /^\+?[1-9]\d{8,14}$/.test(v), "Enter a valid phone number");

const password = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use at most 128 characters");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    phone: phone.optional(),
    password,
  })
  .strict()
  .refine((v) => v.email || v.phone, {
    message: "Provide an email or a phone number",
    path: ["email"],
  });

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).max(254), // email or phone
    password: z.string().min(1).max(128),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** Decide whether an identifier is a phone or an email, and normalise it. */
export function parseIdentifier(raw: string): { email?: string; phone?: string } {
  const v = raw.trim();
  if (v.includes("@")) return { email: v.toLowerCase() };
  return { phone: v.replace(/[\s()-]/g, "") };
}
