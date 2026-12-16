import { z } from "zod";

export const createBranchSchema = z.object({
    name: z.string().trim().min(1).max(160),
    code: z.string().trim().min(1).max(32),
});

export const updateBranchSchema = createBranchSchema.partial().refine(
    ({ name, code }) => name !== undefined || code !== undefined,
    { message: "Provide a branch name or code to update." },
);
