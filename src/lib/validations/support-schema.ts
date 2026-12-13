import { z } from "zod";
import { unicodeCodePointLength, utf8ByteLength } from "@/lib/unicode-text";

function boundedUnicodeText(options: {
  min?: number;
  max: number;
  minMessage?: string;
  maxMessage: string;
}) {
  return z.string().trim().superRefine((value, context) => {
    const length = unicodeCodePointLength(value);
    if (options.min !== undefined && length < options.min) {
      context.addIssue({
        code: "custom",
        message: options.minMessage ?? `Minimal ${options.min} karakter`,
      });
    }
    if (length > options.max) {
      context.addIssue({ code: "custom", message: options.maxMessage });
    }
  });
}

export const publicSupportTicketSchema = z
  .object({
    portal: z.enum(["student", "staff"]),
    identifier: z.string().trim(),
    school_unit_code: z.string().optional(),
    requester_name: boundedUnicodeText({
      min: 3,
      max: 150,
      minMessage: "Nama minimal 3 karakter",
      maxMessage: "Nama maksimal 150 karakter",
    }),
    message: boundedUnicodeText({
      min: 10,
      max: 1500,
      minMessage: "Ceritakan kendala minimal 10 karakter",
      maxMessage: "Pesan maksimal 1500 karakter",
    }),
  })
  .superRefine((value, context) => {
    if (value.portal === "student" && !/^\d{8,10}$/.test(value.identifier)) {
      context.addIssue({
        code: "custom",
        path: ["identifier"],
        message: "NIS harus terdiri dari 8 sampai 10 digit",
      });
    }
    if (
      value.portal === "staff" &&
      !/^[a-zA-Z0-9._-]{3,50}$/.test(value.identifier)
    ) {
      context.addIssue({
        code: "custom",
        path: ["identifier"],
        message: "Username staff belum valid",
      });
    }
  });

export type PublicSupportTicketForm = z.infer<typeof publicSupportTicketSchema>;

export const supportTicketSchema = z.object({
  category: z.enum([
    "PASSWORD_RECOVERY",
    "ACCOUNT_ACCESS",
    "ATTENDANCE",
    "SCHEDULE",
    "TECHNICAL",
    "OTHER",
  ]),
  subject: boundedUnicodeText({
    min: 5,
    max: 180,
    minMessage: "Judul minimal 5 karakter",
    maxMessage: "Judul maksimal 180 karakter",
  }),
  message: boundedUnicodeText({
    min: 10,
    max: 1500,
    minMessage: "Pesan minimal 10 karakter",
    maxMessage: "Pesan maksimal 1500 karakter",
  }),
});

export type SupportTicketForm = z.infer<typeof supportTicketSchema>;

export const resetPasswordSchema = z
  .object({
    new_password: z.string().trim().superRefine((value, context) => {
      const byteLength = utf8ByteLength(value);
      if (byteLength < 8) {
        context.addIssue({ code: "custom", message: "Password minimal 8 byte" });
      }
      if (byteLength > 72) {
        context.addIssue({ code: "custom", message: "Password maksimal 72 byte" });
      }
    }),
    confirm_password: z.string().trim(),
  })
  .refine((value) => value.new_password === value.confirm_password, {
    path: ["confirm_password"],
    message: "Konfirmasi password belum sama",
  });

export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;
