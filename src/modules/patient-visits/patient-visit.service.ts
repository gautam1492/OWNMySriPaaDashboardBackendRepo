import { HTTP_STATUS } from "../../constants/httpStatus.js";
import { MESSAGES } from "../../constants/messages.js";
import { ROLES } from "../../constants/roles.js";
import { asDate } from "../../utils/dates.js";
import { ApiError } from "../../utils/ApiError.js";
import { branchFilter } from "../../utils/branchScope.js";
import { ensureBranchAccess } from "../branches/branch-access.js";
import { writeAudit } from "../audit/audit.service.js";
import * as doctorRepository from "../consulting-doctors/consulting-doctor.repository.js";
import * as visitRepository from "./patient-visit.repository.js";
import type {
    AuthUser,
    RequestMeta,
    VisitDayInput,
    VisitListQuery,
} from "./patient-visit.types.js";

export async function list(user: AuthUser, query: VisitListQuery) {
    return visitRepository.list({
        where: listFilter(user, query),
        skip: (query.page - 1) * query.limit,
        take: query.limit,
    });
}

function listFilter(user: AuthUser, query: VisitListQuery) {
    return {
        ...branchFilter(user, query.branchId),
        ...(query.doctorId ? { doctorId: query.doctorId } : {}),
        ...(query.startDate || query.endDate
            ? {
                  date: {
                      ...(query.startDate ? { gte: asDate(query.startDate) } : {}),
                      ...(query.endDate ? { lte: asDate(query.endDate) } : {}),
                  },
              }
            : {}),
    };
}

export async function listDays(user: AuthUser, query: VisitListQuery) {
    return visitRepository.listDays({
        where: listFilter(user, { ...query, doctorId: undefined }),
        doctorId: query.doctorId,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
    });
}

export async function deleteDay(
    user: AuthUser,
    input: { date: string; branchId: string },
    meta?: RequestMeta,
) {
    await ensureBranchAccess(user, input.branchId);
    const { count } = await visitRepository.deleteDay(asDate(input.date), input.branchId);
    await writeAudit({
        userId: user.id,
        action: "PATIENT_VISIT_DAY_DELETED",
        resourceType: "PATIENT_VISIT",
        metadata: { branchId: input.branchId, date: input.date, deletedRows: count },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
    });
}

export async function saveDay(user: AuthUser, input: VisitDayInput, meta?: RequestMeta) {
    await ensureBranchAccess(user, input.branchId);
    // Removing the older entry deletes a record, so saving rights are not enough.
    if (
        input.removeOlderEntry &&
        user.role !== ROLES.SUPER_ADMIN &&
        !user.permissions.includes("visits.delete")
    ) {
        throw new ApiError(HTTP_STATUS.FORBIDDEN, MESSAGES.INSUFFICIENT_PERMISSIONS);
    }
    const doctorIds = input.rows.map((row) => row.doctorId);
    const active = await doctorRepository.findActiveByIds(doctorIds);
    if (active.length !== doctorIds.length) {
        throw new ApiError(HTTP_STATUS.UNPROCESSABLE, MESSAGES.VISIT_DOCTORS_INVALID);
    }
    const { entries, removedOlder } = await visitRepository.saveDay(
        asDate(input.date),
        input.branchId,
        input.rows,
        user.id,
        input.removeOlderEntry,
    );
    await writeAudit({
        userId: user.id,
        action: "PATIENT_VISIT_DAY_SAVED",
        resourceType: "PATIENT_VISIT",
        metadata: {
            branchId: input.branchId,
            date: input.date,
            doctors: input.rows.length,
            removedOlderEntries: removedOlder,
        },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
    });
    return entries;
}
