import type { z } from "zod";
import type { createBranchSchema, updateBranchSchema } from "./branch.validator.js";

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
