import { z } from "zod";
import { dateString, nonFutureDateString } from "../../utils/dates.js";
import { listQuerySchema } from "../../utils/pagination.js";

const id = z.string().min(1);

export const visitListQuery = listQuerySchema.extend({ doctorId: id.optional() });

export const visitDayQuery = z.object({ date: dateString, branchId: id });

const count = z.coerce.number().int().min(0).max(100000);

// One centre and day, with a count for each doctor.
export const visitDaySchema = z
    .object({
        date: nonFutureDateString,
        branchId: id,
        rows: z
            .array(z.object({ doctorId: id, newPatients: count, followupPatients: count }))
            .max(200),
        // Also remove the older entry that has no doctor (made before doctors existed).
        removeOlderEntry: z.boolean().default(false),
    })
    .refine((day) => day.rows.length > 0 || day.removeOlderEntry, {
        path: ["rows"],
        message: "Enter numbers for at least one doctor.",
    })
    .refine((day) => new Set(day.rows.map((row) => row.doctorId)).size === day.rows.length, {
        path: ["rows"],
        message: "Each doctor can appear only once.",
    });
