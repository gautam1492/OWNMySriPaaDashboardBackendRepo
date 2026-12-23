import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database.js";

const include = { branch: true, doctor: true } as const;

export async function list(params: {
    where: Prisma.PatientVisitWhereInput;
    skip: number;
    take: number;
}) {
    const [items, total] = await prisma.$transaction([
        prisma.patientVisit.findMany({
            where: params.where,
            include,
            orderBy: [{ date: "desc" }, { createdAt: "desc" }],
            skip: params.skip,
            take: params.take,
        }),
        prisma.patientVisit.count({ where: params.where }),
    ]);
    return { items, total };
}

/** One entry per centre and day, newest first, each with its doctors' rows. */
export async function listDays(params: {
    where: Prisma.PatientVisitWhereInput;
    /** Picks the days this doctor appears on; each day still includes every doctor. */
    doctorId?: string;
    skip: number;
    take: number;
}) {
    const groups = await prisma.patientVisit.groupBy({
        by: ["date", "branchId"],
        where: params.doctorId ? { ...params.where, doctorId: params.doctorId } : params.where,
        orderBy: [{ date: "desc" }, { branchId: "asc" }],
    });
    const pageGroups = groups.slice(params.skip, params.skip + params.take);
    const rows = pageGroups.length
        ? await prisma.patientVisit.findMany({
              where: {
                  AND: [
                      params.where,
                      { OR: pageGroups.map(({ date, branchId }) => ({ date, branchId })) },
                  ],
              },
              include,
          })
        : [];
    const items = pageGroups.map((group) => {
        const doctors = rows
            .filter((row) => row.branchId === group.branchId && +row.date === +group.date)
            .sort((a, b) => (a.doctor?.name ?? "\uffff").localeCompare(b.doctor?.name ?? "\uffff"));
        const newPatients = doctors.reduce((sum, row) => sum + row.newPatients, 0);
        const followupPatients = doctors.reduce((sum, row) => sum + row.followupPatients, 0);
        return {
            id: `${group.date.toISOString().slice(0, 10)}_${group.branchId}`,
            date: group.date,
            branchId: group.branchId,
            branch: doctors[0]?.branch,
            newPatients,
            followupPatients,
            totalPatients: newPatients + followupPatients,
            doctors,
        };
    });
    return { items, total: groups.length };
}

export async function deleteDay(date: Date, branchId: string) {
    return prisma.patientVisit.deleteMany({ where: { date, branchId } });
}

/** Replace one centre-day: a row with no patients removes that doctor's entry. */
export async function saveDay(
    date: Date,
    branchId: string,
    rows: { doctorId: string; newPatients: number; followupPatients: number }[],
    userId: string,
    removeOlderEntry = false,
) {
    return prisma.$transaction(async (tx) => {
        let removedOlder: { newPatients: number; followupPatients: number }[] = [];
        if (removeOlderEntry) {
            const older = { date, branchId, doctorId: null };
            removedOlder = await tx.patientVisit.findMany({
                where: older,
                select: { newPatients: true, followupPatients: true },
            });
            await tx.patientVisit.deleteMany({ where: older });
        }
        for (const { doctorId, newPatients, followupPatients } of rows) {
            const key = { date_branchId_doctorId: { date, branchId, doctorId } };
            if (newPatients === 0 && followupPatients === 0) {
                await tx.patientVisit.deleteMany({ where: { date, branchId, doctorId } });
                continue;
            }
            await tx.patientVisit.upsert({
                where: key,
                create: {
                    date,
                    branchId,
                    doctorId,
                    newPatients,
                    followupPatients,
                    createdById: userId,
                    updatedById: userId,
                },
                update: { newPatients, followupPatients, updatedById: userId },
            });
        }
        const entries = await tx.patientVisit.findMany({
            where: { date, branchId },
            include,
            orderBy: { createdAt: "asc" },
        });
        return { entries, removedOlder };
    });
}
