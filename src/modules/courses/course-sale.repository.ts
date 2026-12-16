import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database.js";

const include = {
    course: true,
    courseDoctor: true,
    cardType: { select: { id: true, name: true, isActive: true } },
} satisfies Prisma.CourseSaleInclude;

export async function list(params: {
    where: Prisma.CourseSaleWhereInput;
    skip: number;
    take: number;
}) {
    const [items, total] = await prisma.$transaction([
        prisma.courseSale.findMany({
            where: params.where,
            include,
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            skip: params.skip,
            take: params.take,
        }),
        prisma.courseSale.count({ where: params.where }),
    ]);
    return { items, total };
}

export async function findById(id: string) {
    return prisma.courseSale.findUnique({
        where: { id },
        include,
    });
}

export async function create(data: Prisma.CourseSaleUncheckedCreateInput) {
    return prisma.courseSale.create({ data, include });
}

export async function update(id: string, data: Prisma.CourseSaleUncheckedUpdateInput) {
    return prisma.courseSale.update({
        where: { id },
        data,
        include,
    });
}

export async function remove(id: string) {
    return prisma.courseSale.delete({ where: { id } });
}
