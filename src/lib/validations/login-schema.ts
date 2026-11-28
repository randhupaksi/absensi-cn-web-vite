import { z } from "zod";

export const portalSchema = z.enum(["student", "staff"]);

export const loginSchema = z
  .object({
    portal: portalSchema,
    nis: z.string().optional(),
    username: z.string().optional(),
    password: z.string().min(1, "Password wajib diisi"),
    school_unit_code: z.string().optional(),
  })
  .superRefine((values, ctx) => {
    if (values.portal === "student") {
      if (!values.nis || values.nis.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["nis"],
          message: "NIS wajib diisi",
        });
      } else if (!/^\d{8,10}$/.test(values.nis.trim())) {
        ctx.addIssue({
          code: "custom",
          path: ["nis"],
          message: "NIS harus berupa angka yang valid",
        });
      }
    }

    if (values.portal === "staff") {
      if (!values.username || values.username.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["username"],
          message: "Nama pengguna wajib diisi",
        });
      }
    }
  });

export type LoginSchema = z.infer<typeof loginSchema>;
export type PortalType = z.infer<typeof portalSchema>;
