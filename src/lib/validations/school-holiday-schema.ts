import { z } from "zod";
import { unicodeString } from "@/lib/validations/unicode-string";

export const schoolHolidaySchema = z
  .object({
    name: unicodeString({
      min: 1,
      max: 150,
      minMessage: "Nama libur wajib diisi",
      maxMessage: "Maksimal 150 karakter",
    }),
    holiday_type: z.enum([
      "NATIONAL",
      "COLLECTIVE_LEAVE",
      "SCHOOL",
      "SYSTEM_MAINTENANCE",
    ]),
    start_date: z.string().min(1, "Tanggal mulai wajib dipilih"),
    end_date: z.string().min(1, "Tanggal selesai wajib dipilih"),
    description: unicodeString({ max: 1000, maxMessage: "Maksimal 1000 karakter" }),
    is_active: z.boolean(),
  })
  .refine(
    (value) =>
      !value.start_date ||
      !value.end_date ||
      value.end_date >= value.start_date,
    {
      message: "Tanggal selesai harus sama atau setelah tanggal mulai",
      path: ["end_date"],
    },
  );

export type SchoolHolidayFormValues = z.infer<typeof schoolHolidaySchema>;
