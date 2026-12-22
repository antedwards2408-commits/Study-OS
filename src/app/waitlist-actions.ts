"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { insertWaitlist } from "@/lib/exam/queries";

export type WaitlistFieldErrors = {
  email?: string;
  examDate?: string;
  country?: string;
};

export type WaitlistState =
  | { status: "idle" }
  // One success shape for new and existing sign-ups, so the response never
  // reveals whether an email is already on the list.
  | { status: "success" }
  | {
      status: "error";
      message: string;
      fieldErrors?: WaitlistFieldErrors;
      /** What the visitor typed, so the form can keep it after an error. */
      values: WaitlistValues;
    };

export type WaitlistValues = { email: string; examDate: string; country: string };

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const schema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email address is too long.")
    .pipe(z.email("Enter a valid email address.")),
  examDate: optionalText.pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.")
      .refine((value) => {
        const date = new Date(`${value}T00:00:00Z`);
        if (Number.isNaN(date.getTime())) return false;
        const year = date.getUTCFullYear();
        const thisYear = new Date().getUTCFullYear();
        return year >= thisYear - 1 && year <= thisYear + 5;
      }, "Pick a date within the next few years.")
      .optional(),
  ),
  country: optionalText.pipe(
    z
      .string()
      .regex(/^[A-Za-z]{2}$/, "Choose a country from the list.")
      .transform((value) => value.toUpperCase())
      .optional(),
  ),
});

function field(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" ? value : undefined;
}

export async function joinWaitlist(
  _prevState: WaitlistState,
  formData: FormData,
): Promise<WaitlistState> {
  // Honeypot: real people never see or fill this field. Pretend it worked.
  if (field(formData, "company")) {
    return { status: "success" };
  }

  const raw = {
    email: field(formData, "email") ?? "",
    examDate: field(formData, "examDate") ?? "",
    country: field(formData, "country") ?? "",
  };
  // Echoed back to the form on errors; capped so state stays small.
  const values: WaitlistValues = {
    email: raw.email.slice(0, 320),
    examDate: raw.examDate.slice(0, 10),
    country: raw.country.slice(0, 2),
  };

  const parsed = schema.safeParse(raw);

  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors;
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: {
        email: flat.email?.[0],
        examDate: flat.examDate?.[0],
        country: flat.country?.[0],
      },
      values,
    };
  }

  try {
    const supabase = await createClient();
    const result = await insertWaitlist(supabase, {
      email: parsed.data.email,
      examDate: parsed.data.examDate ?? null,
      countryCode: parsed.data.country ?? null,
      source: "landing",
    });

    if (result.ok) {
      return { status: "success" };
    }
    if (result.error === "invalid_email") {
      return {
        status: "error",
        message: "Please check the highlighted fields.",
        fieldErrors: { email: "Enter a valid email address." },
        values,
      };
    }
    if (result.error === "invalid_country") {
      return {
        status: "error",
        message: "Please check the highlighted fields.",
        fieldErrors: { country: "Choose a country from the list." },
        values,
      };
    }
  } catch (error) {
    console.error(
      `[waitlist] joinWaitlist failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  return {
    status: "error",
    message: "Something went wrong on our side. Please try again in a moment.",
    values,
  };
}
