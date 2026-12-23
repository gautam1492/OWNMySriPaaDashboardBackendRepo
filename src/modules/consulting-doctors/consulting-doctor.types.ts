import type { z } from "zod";
import type { RequestMeta } from "../../types/common.types.js";
import type {
    consultingDoctorListQuery,
    consultingDoctorPatchSchema,
    consultingDoctorSchema,
} from "./consulting-doctor.validator.js";

export type ConsultingDoctorListQuery = z.infer<typeof consultingDoctorListQuery>;
export type ConsultingDoctorInput = z.infer<typeof consultingDoctorSchema>;
export type ConsultingDoctorPatchInput = z.infer<typeof consultingDoctorPatchSchema>;
export type { RequestMeta };
