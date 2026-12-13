import { z } from "zod";
import { unicodeCodePointLength } from "@/lib/unicode-text";

export function unicodeString(options: {
  min?: number;
  max?: number;
  minMessage?: string;
  maxMessage?: string;
  trim?: boolean;
} = {}) {
  const schema = options.trim === false ? z.string() : z.string().trim();
  return schema.superRefine((value, context) => {
    const length = unicodeCodePointLength(value);
    if (options.min !== undefined && length < options.min) {
      context.addIssue({
        code: "custom",
        message: options.minMessage ?? `Minimal ${options.min} karakter`,
      });
    }
    if (options.max !== undefined && length > options.max) {
      context.addIssue({
        code: "custom",
        message: options.maxMessage ?? `Maksimal ${options.max} karakter`,
      });
    }
  });
}
