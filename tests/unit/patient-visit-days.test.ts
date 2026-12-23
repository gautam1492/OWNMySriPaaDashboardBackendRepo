import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/config/database.js";
import * as visitRepository from "../../src/modules/patient-visits/patient-visit.repository.js";

vi.mock("../../src/config/database.js", () => ({
    prisma: { patientVisit: { groupBy: vi.fn(), findMany: vi.fn() } },
}));

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const row = (id: string, iso: string, doctor: string | null, n: number, f: number) => ({
    id,
    date: day(iso),
    branchId: "b1",
    branch: { name: "Main" },
    doctor: doctor ? { name: doctor } : null,
    newPatients: n,
    followupPatients: f,
});

describe("one visit entry per centre and day", () => {
    beforeEach(() => vi.resetAllMocks());

    it("groups doctors into one entry with the day's totals", async () => {
        vi.mocked(prisma.patientVisit.groupBy).mockResolvedValue([
            {
                date: day("2026-09-04"),
                branchId: "b1",
                _sum: { newPatients: 12, followupPatients: 20 },
            },
            {
                date: day("2026-09-03"),
                branchId: "b1",
                _sum: { newPatients: 1, followupPatients: 1 },
            },
        ] as never);
        vi.mocked(prisma.patientVisit.findMany).mockResolvedValue([
            row("r1", "2026-09-04", "Dr. Rao", 7, 12),
            row("r2", "2026-09-04", null, 1, 1),
            row("r3", "2026-09-04", "Dr. Meena", 4, 7),
            row("r4", "2026-09-03", "Dr. Rao", 1, 1),
        ] as never);

        const { items, total } = await visitRepository.listDays({ where: {}, skip: 0, take: 15 });

        expect(total).toBe(2);
        expect(items).toHaveLength(2);
        expect(items[0]).toMatchObject({
            id: "2026-09-04_b1",
            newPatients: 12,
            followupPatients: 20,
            totalPatients: 32,
        });
        // Alphabetical, with the entry that has no doctor last.
        expect(items[0]!.doctors.map((r) => r.doctor?.name ?? null)).toEqual([
            "Dr. Meena",
            "Dr. Rao",
            null,
        ]);
        expect(items[1]!.doctors).toHaveLength(1);
    });

    it("pages by day, not by doctor row", async () => {
        vi.mocked(prisma.patientVisit.groupBy).mockResolvedValue([
            {
                date: day("2026-09-04"),
                branchId: "b1",
                _sum: { newPatients: 1, followupPatients: 0 },
            },
            {
                date: day("2026-09-03"),
                branchId: "b1",
                _sum: { newPatients: 2, followupPatients: 0 },
            },
        ] as never);
        vi.mocked(prisma.patientVisit.findMany).mockResolvedValue([
            row("r4", "2026-09-03", "Dr. Rao", 2, 0),
        ] as never);

        const { items, total } = await visitRepository.listDays({ where: {}, skip: 1, take: 1 });

        expect(total).toBe(2);
        expect(items.map((item) => item.id)).toEqual(["2026-09-03_b1"]);
    });
});

describe("filtering the days by doctor", () => {
    beforeEach(() => vi.resetAllMocks());

    it("picks the doctor's days but totals every doctor on them", async () => {
        vi.mocked(prisma.patientVisit.groupBy).mockResolvedValue([
            { date: day("2026-09-04"), branchId: "b1" },
        ] as never);
        vi.mocked(prisma.patientVisit.findMany).mockResolvedValue([
            row("r1", "2026-09-04", "Dr. Rao", 10, 0),
            row("r2", "2026-09-04", "Dr. Meena", 20, 0),
        ] as never);

        const { items } = await visitRepository.listDays({
            where: {},
            doctorId: "rao",
            skip: 0,
            take: 10,
        });

        expect(items[0].totalPatients).toBe(30);
        expect(vi.mocked(prisma.patientVisit.groupBy).mock.calls[0][0].where).toEqual({
            doctorId: "rao",
        });
    });
});

describe("saving a day by doctor", () => {
    beforeEach(() => vi.resetAllMocks());

    it("updates a saved doctor, deletes a zeroed one and leaves others alone", async () => {
        const tx = {
            patientVisit: { upsert: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn() },
        };
        tx.patientVisit.findMany.mockResolvedValue([]);
        (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn((run) => run(tx));
        const date = day("2026-09-04");

        await visitRepository.saveDay(
            date,
            "b1",
            [
                { doctorId: "d1", newPatients: 3, followupPatients: 0 },
                { doctorId: "d2", newPatients: 0, followupPatients: 0 },
            ],
            "u1",
        );

        // d1 is written through its (date, centre, doctor) key, so a re-save updates, never duplicates.
        expect(tx.patientVisit.upsert).toHaveBeenCalledTimes(1);
        expect(tx.patientVisit.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { date_branchId_doctorId: { date, branchId: "b1", doctorId: "d1" } },
                update: { newPatients: 3, followupPatients: 0, updatedById: "u1" },
            }),
        );
        // d2 at 0 and 0 is removed, and no other doctor is touched.
        expect(tx.patientVisit.deleteMany).toHaveBeenCalledOnce();
        expect(tx.patientVisit.deleteMany).toHaveBeenCalledWith({
            where: { date, branchId: "b1", doctorId: "d2" },
        });
    });
});

describe("removing the older no-doctor entry", () => {
    beforeEach(() => vi.resetAllMocks());

    it("deletes only the no-doctor row of that centre and day, and only when asked", async () => {
        const tx = {
            patientVisit: { upsert: vi.fn(), deleteMany: vi.fn(), findMany: vi.fn() },
        };
        tx.patientVisit.findMany.mockResolvedValue([]);
        (prisma as unknown as { $transaction: unknown }).$transaction = vi.fn((run) => run(tx));
        const date = day("2026-09-04");

        await visitRepository.saveDay(date, "b1", [], "u1", false);
        expect(tx.patientVisit.deleteMany).not.toHaveBeenCalled();

        await visitRepository.saveDay(date, "b1", [], "u1", true);
        expect(tx.patientVisit.deleteMany).toHaveBeenCalledWith({
            where: { date, branchId: "b1", doctorId: null },
        });
    });
});
