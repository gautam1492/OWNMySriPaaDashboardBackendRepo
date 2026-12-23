import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database.js";

export async function list(params: {
    where: Prisma.ConsultingDoctorWhereInput;
    skip: number;
    take: number;
}) {
    const [items, total] = await prisma.$transaction([
        prisma.consultingDoctor.findMany({
            where: params.where,
            orderBy: [{ name: "asc" }, { id: "asc" }],
            skip: params.skip,
            take: params.take,
        }),
        prisma.consultingDoctor.count({ where: params.where }),
    ]);
    return { items, total };
}

export async function findById(id: string) {
    return prisma.consultingDoctor.findUnique({ where: { id } });
}

export async function findActiveByIds(ids: string[]) {
    return prisma.consultingDoctor.findMany({ where: { id: { in: ids }, isActive: true } });
}

export async function create(data: Prisma.ConsultingDoctorUncheckedCreateInput) {
    return prisma.consultingDoctor.create({ data });
}

export async function update(id: string, data: Prisma.ConsultingDoctorUncheckedUpdateInput) {
    return prisma.consultingDoctor.update({ where: { id }, data });
}

export async function remove(id: string) {
    return prisma.consultingDoctor.delete({ where: { id } });
}
