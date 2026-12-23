import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { MESSAGES } from "../../src/constants/messages.js";
import { effectiveRolePermissions } from "../../src/constants/permissions.js";
import * as branchAccess from "../../src/modules/branches/branch-access.js";
import * as doctorRepository from "../../src/modules/consulting-doctors/consulting-doctor.repository.js";
import * as doctorService from "../../src/modules/consulting-doctors/consulting-doctor.service.js";
import * as visitRepository from "../../src/modules/patient-visits/patient-visit.repository.js";
import * as visitService from "../../src/modules/patient-visits/patient-visit.service.js";
import { visitDaySchema } from "../../src/modules/patient-visits/patient-visit.validator.js";
import type { AuthUser } from "../../src/types/common.types.js";

vi.mock("../../src/modules/audit/audit.service.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../../src/modules/branches/branch-access.js", () => ({ ensureBranchAccess: vi.fn() }));
vi.mock("../../src/modules/consulting-doctors/consulting-doctor.repository.js", () => ({
    findActiveByIds: vi.fn(),
    findById: vi.fn(),
    remove: vi.fn(),
}));
vi.mock("../../src/modules/patient-visits/patient-visit.repository.js", () => ({
    saveDay: vi.fn(),
}));

const user = { id: "u1", role: "DATA_ENTRY", branchIds: ["b1"] } as AuthUser;
const day = (rows: unknown[], removeOlderEntry = false) => ({
    date: "2026-09-04",
    branchId: "b1",
    rows,
    removeOlderEntry,
});
const row = (doctorId: string, newPatients = 1, followupPatients = 2) => ({
    doctorId,
    newPatients,
    followupPatients,
});

describe("who can manage doctors", () => {
    it("is limited to admin roles unless a permission is granted", () => {
        for (const role of ["SUPER_ADMIN", "ADMIN", "DIRECTOR"]) {
            expect(effectiveRolePermissions(role)).toContain("consultingDoctors.create");
        }
        for (const role of ["DATA_ENTRY", "ACCOUNTS_FINANCE", "VIEWER_AUDITOR"]) {
            const keys = effectiveRolePermissions(role);
            expect(keys.filter((key) => key.startsWith("consultingDoctors."))).toEqual([]);
        }
    });
});

describe("saving a centre's day by doctor", () => {
    beforeEach(() => vi.resetAllMocks());

    it("rejects the same doctor twice", () => {
        expect(visitDaySchema.safeParse(day([row("d1"), row("d1")])).success).toBe(false);
        expect(visitDaySchema.safeParse(day([row("d1"), row("d2")])).success).toBe(true);
        // An empty day is only valid when it removes the older entry.
        expect(visitDaySchema.safeParse(day([])).success).toBe(false);
        expect(visitDaySchema.safeParse(day([], true)).success).toBe(true);
    });

    it("refuses a doctor who is missing or switched off", async () => {
        vi.mocked(doctorRepository.findActiveByIds).mockResolvedValue([{ id: "d1" }] as never);

        await expect(
            visitService.saveDay(user, day([row("d1"), row("d2")]) as never),
        ).rejects.toMatchObject({ statusCode: 422, message: MESSAGES.VISIT_DOCTORS_INVALID });
        expect(visitRepository.saveDay).not.toHaveBeenCalled();
    });

    it("needs delete permission to remove the older entry", async () => {
        const entry = { ...user, permissions: ["visits.create", "visits.update"] };

        await expect(
            visitService.saveDay(entry as never, day([], true) as never),
        ).rejects.toMatchObject({ statusCode: 403 });
        expect(visitRepository.saveDay).not.toHaveBeenCalled();
    });

    it("saves every doctor's counts for that centre and day", async () => {
        vi.mocked(doctorRepository.findActiveByIds).mockResolvedValue([
            { id: "d1" },
            { id: "d2" },
        ] as never);
        vi.mocked(visitRepository.saveDay).mockResolvedValue({
            entries: [],
            removedOlder: [],
        } as never);

        await visitService.saveDay(user, day([row("d1"), row("d2", 0, 0)]) as never);

        expect(branchAccess.ensureBranchAccess).toHaveBeenCalledWith(user, "b1");
        expect(visitRepository.saveDay).toHaveBeenCalledWith(
            new Date("2026-09-04T00:00:00.000Z"),
            "b1",
            [row("d1"), row("d2", 0, 0)],
            "u1",
            false,
        );
    });
});

describe("deleting a doctor with visit records", () => {
    it("tells the user to switch the doctor off instead", async () => {
        vi.mocked(doctorRepository.findById).mockResolvedValue({ id: "d1" } as never);
        vi.mocked(doctorRepository.remove).mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError("fk", { code: "P2003", clientVersion: "x" }),
        );

        await expect(doctorService.remove("u1", "d1")).rejects.toMatchObject({
            statusCode: 409,
            message: MESSAGES.CONSULTING_DOCTOR_HAS_VISITS,
        });
    });
});
