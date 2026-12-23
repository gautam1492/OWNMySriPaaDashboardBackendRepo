import type { z } from "zod";
import type { AuthUser, RequestMeta } from "../../types/common.types.js";
import type { visitDaySchema, visitListQuery } from "./patient-visit.validator.js";

export type VisitListQuery = z.infer<typeof visitListQuery>;
export type VisitDayInput = z.infer<typeof visitDaySchema>;
export type { AuthUser, RequestMeta };
