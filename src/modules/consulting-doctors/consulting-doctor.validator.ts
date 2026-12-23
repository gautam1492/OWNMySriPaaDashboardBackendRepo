import { z } from "zod";

export const consultingDoctorListQuery = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().max(100).optional(),
    isActive: z.enum(["true", "false"]).optional(),
});

export const consultingDoctorSchema = z.object({
    name: z.string().trim().min(2).max(160),
    isActive: z.boolean().optional(),
});

export const consultingDoctorPatchSchema = consultingDoctorSchema.partial();
