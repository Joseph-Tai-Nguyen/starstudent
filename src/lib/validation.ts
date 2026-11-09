import { z } from "zod";
import { isIsoDate, isValidTimeZone } from "./dates";

export const AVATARS = ["⭐", "🦊", "🐼", "🦁", "🐸", "🐙", "🦄", "🐢", "🚀", "⚽", "🎨", "🎸"] as const;
export const CHILD_COLORS = ["sky", "grape", "mint", "sun", "coral", "berry"] as const;
export type ChildColor = (typeof CHILD_COLORS)[number];

const trimmed = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const isoDate = z.string().refine(isIsoDate, "Enter a valid date.");
const pin = z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits.");

export const signInSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  displayName: trimmed(1, 80, "Your name"),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password."),
    password: z.string().min(8, "Use at least 8 characters.").max(72, "Use 72 characters or fewer."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });

export const familySchema = z
  .object({
    name: trimmed(1, 80, "Family name"),
    timezone: z.string().refine(isValidTimeZone, "Choose a valid timezone."),
    pin,
    pinConfirm: z.string(),
  })
  .refine((v) => v.pin === v.pinConfirm, { path: ["pinConfirm"], message: "PINs don't match." });

export const familySettingsSchema = z.object({
  name: trimmed(1, 80, "Family name"),
  timezone: z.string().refine(isValidTimeZone, "Choose a valid timezone."),
});

export const pinChangeSchema = z
  .object({ pin, pinConfirm: z.string() })
  .refine((v) => v.pin === v.pinConfirm, { path: ["pinConfirm"], message: "PINs don't match." });

export const childSchema = z.object({
  displayName: trimmed(1, 40, "Name"),
  avatar: z.enum(AVATARS, "Choose an avatar."),
  color: z.enum(CHILD_COLORS, "Choose a colour."),
});

export const missionSchema = z
  .object({
    title: trimmed(1, 80, "Title"),
    description: z.string().trim().max(500, "Description must be 500 characters or fewer."),
    starValue: z.coerce
      .number("Enter a number of stars.")
      .int("Use a whole number.")
      .min(1, "At least 1 star.")
      .max(100, "At most 100 stars."),
    recurrence: z.enum(["once", "daily", "weekly"]),
    weekdays: z.array(z.coerce.number().int().min(0).max(6)),
    startOn: isoDate,
    endOn: z.union([isoDate, z.literal("")]),
    isActive: z.boolean(),
    childIds: z.array(z.uuid()).min(1, "Choose at least one child."),
  })
  .refine((v) => v.recurrence !== "weekly" || v.weekdays.length > 0, {
    path: ["weekdays"],
    message: "Choose at least one day.",
  })
  .refine((v) => v.recurrence === "once" || !v.endOn || v.endOn >= v.startOn, {
    path: ["endOn"],
    message: "End date must be on or after the start date.",
  });

export type MissionInput = z.infer<typeof missionSchema>;

export const rewardSchema = z.object({
  title: trimmed(1, 80, "Title"),
  description: z.string().trim().max(300, "Description must be 300 characters or fewer."),
  starCost: z.coerce
    .number("Enter a number of stars.")
    .int("Use a whole number.")
    .min(1, "At least 1 star.")
    .max(10000, "At most 10,000 stars."),
  requiresApproval: z.boolean(),
});

export const adjustmentSchema = z.object({
  amount: z.coerce
    .number("Enter a number.")
    .int("Use a whole number.")
    .refine((n) => n !== 0, "Amount can't be zero.")
    .refine((n) => Math.abs(n) <= 1000, "Use a value between -1000 and 1000."),
  reason: trimmed(1, 200, "Reason"),
});

export const reviewSchema = z.object({
  stars: z.coerce.number().int().min(0, "Stars can't be negative.").max(100, "At most 100 stars."),
  feedback: z.string().trim().max(300, "Keep feedback under 300 characters."),
});

/** Flatten zod issues into { field: [messages] } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
