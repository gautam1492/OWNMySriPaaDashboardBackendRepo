import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { MESSAGES } from "../../src/constants/messages.js";
import * as itemRepository from "../../src/modules/items/item.repository.js";
import * as itemService from "../../src/modules/items/item.service.js";
import * as saleRepository from "../../src/modules/sales/sale.repository.js";
import * as saleService from "../../src/modules/sales/sale.service.js";
import type { AuthUser } from "../../src/types/common.types.js";

vi.mock("../../src/modules/audit/audit.service.js", () => ({ writeAudit: vi.fn() }));
vi.mock("../../src/modules/items/item.repository.js", () => ({
    findById: vi.fn(),
    remove: vi.fn(),
}));
vi.mock("../../src/modules/sales/sale.repository.js", () => ({
    list: vi.fn(),
    findById: vi.fn(),
    replaceItemsAndUpdate: vi.fn(),
}));

const user = { id: "u1", role: "DATA_ENTRY", branchIds: ["branch-1"] } as AuthUser;

describe("sale branch access", () => {
    beforeEach(() => vi.resetAllMocks());

    it("lists only the user's own branch", async () => {
        await saleService.listSales(user, { page: 1, limit: 15 });

        expect(saleRepository.list).toHaveBeenCalledWith(
            expect.objectContaining({ where: { branchId: "branch-1" } }),
        );
        await expect(
            saleService.listSales(user, { page: 1, limit: 15, branchId: "branch-2" }),
        ).rejects.toMatchObject({ statusCode: 403 });
    });

    it("refuses to edit another branch's sale", async () => {
        vi.mocked(saleRepository.findById).mockResolvedValue({ branchId: "branch-2" } as never);

        await expect(saleService.updateSale(user, "sale-1", {} as never)).rejects.toMatchObject({
            statusCode: 403,
        });
        expect(saleRepository.replaceItemsAndUpdate).not.toHaveBeenCalled();
    });
});

describe("deleting a sold product", () => {
    it("explains why instead of failing with a server error", async () => {
        vi.mocked(itemRepository.findById).mockResolvedValue({ id: "item-1" } as never);
        vi.mocked(itemRepository.remove).mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError("fk", { code: "P2003", clientVersion: "x" }),
        );

        await expect(itemService.deleteItem("u1", "item-1")).rejects.toMatchObject({
            statusCode: 409,
            message: MESSAGES.ITEM_HAS_SALES,
        });
    });
});
