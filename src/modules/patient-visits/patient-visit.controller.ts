import type { Request, Response } from "express";
import { MESSAGES } from "../../constants/messages.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { getRequestMeta } from "../../utils/requestMeta.js";
import * as visitService from "./patient-visit.service.js";
import type { VisitListQuery } from "./patient-visit.types.js";

export async function list(req: Request, res: Response) {
    const query = req.query as VisitListQuery;
    const result = await visitService.list(req.user!, query);
    return ApiResponse.paginated(res, result.items, query.page, query.limit, result.total);
}

export async function listDays(req: Request, res: Response) {
    const query = req.query as VisitListQuery;
    const result = await visitService.listDays(req.user!, query);
    return ApiResponse.paginated(res, result.items, query.page, query.limit, result.total);
}

export async function removeDay(req: Request, res: Response) {
    await visitService.deleteDay(
        req.user!,
        req.query as { date: string; branchId: string },
        getRequestMeta(req),
    );
    return ApiResponse.success(res, null, MESSAGES.PATIENT_VISIT_DELETED);
}

export async function saveDay(req: Request, res: Response) {
    return ApiResponse.success(
        res,
        await visitService.saveDay(req.user!, req.body, getRequestMeta(req)),
        MESSAGES.PATIENT_VISIT_DAY_SAVED,
    );
}
