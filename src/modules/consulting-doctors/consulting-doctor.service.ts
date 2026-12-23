import { Prisma } from "@prisma/client";
import { HTTP_STATUS } from "../../constants/httpStatus.js";
import { MESSAGES } from "../../constants/messages.js";
import { ApiError } from "../../utils/ApiError.js";
import { writeAudit } from "../audit/audit.service.js";
import * as doctorRepository from "./consulting-doctor.repository.js";
import type {
    ConsultingDoctorInput,
    ConsultingDoctorListQuery,
    ConsultingDoctorPatchInput,
    RequestMeta,
} from "./consulting-doctor.types.js";

export async function list(query: ConsultingDoctorListQuery) {
    const where: Prisma.ConsultingDoctorWhereInput = {
        ...(query.search ? { name: { contains: query.search } } : {}),
        ...(query.isActive ? { isActive: query.isActive === "true" } : {}),
    };
    return doctorRepository.list({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
    });
}

export async function create(actorId: string, input: ConsultingDoctorInput, meta?: RequestMeta) {
    const created = await doctorRepository.create({
        name: input.name,
        isActive: input.isActive ?? true,
    });
    await writeAudit({
        userId: actorId,
        action: "CONSULTING_DOCTOR_CREATED",
        resourceType: "CONSULTING_DOCTOR",
        resourceId: created.id,
        metadata: { name: created.name },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
    });
    return created;
}

export async function update(
    actorId: string,
    id: string,
    input: ConsultingDoctorPatchInput,
    meta?: RequestMeta,
) {
    const found = await doctorRepository.findById(id);
    if (!found) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.CONSULTING_DOCTOR_NOT_FOUND);
    const updated = await doctorRepository.update(id, input);
    await writeAudit({
        userId: actorId,
        action: "CONSULTING_DOCTOR_UPDATED",
        resourceType: "CONSULTING_DOCTOR",
        resourceId: id,
        metadata: { before: { name: found.name, isActive: found.isActive }, after: input },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
    });
    return updated;
}

export async function remove(actorId: string, id: string, meta?: RequestMeta) {
    const found = await doctorRepository.findById(id);
    if (!found) throw new ApiError(HTTP_STATUS.NOT_FOUND, MESSAGES.CONSULTING_DOCTOR_NOT_FOUND);
    try {
        await doctorRepository.remove(id);
    } catch (error) {
        // P2003: visit records still point at this doctor.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
            throw new ApiError(HTTP_STATUS.CONFLICT, MESSAGES.CONSULTING_DOCTOR_HAS_VISITS);
        }
        throw error;
    }
    await writeAudit({
        userId: actorId,
        action: "CONSULTING_DOCTOR_DELETED",
        resourceType: "CONSULTING_DOCTOR",
        resourceId: id,
        metadata: { name: found.name },
        ipAddress: meta?.ip,
        userAgent: meta?.userAgent,
    });
}
