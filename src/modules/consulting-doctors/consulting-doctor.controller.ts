import type { Request, Response } from "express";
import { HTTP_STATUS } from "../../constants/httpStatus.js";
import { MESSAGES } from "../../constants/messages.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { getRequestMeta } from "../../utils/requestMeta.js";
import * as doctorService from "./consulting-doctor.service.js";
import type { ConsultingDoctorListQuery } from "./consulting-doctor.types.js";

export async function list(req: Request, res: Response) {
    const query = req.query as unknown as ConsultingDoctorListQuery;
    const result = await doctorService.list(query);
    return ApiResponse.paginated(res, result.items, query.page, query.limit, result.total);
}

export async function create(req: Request, res: Response) {
    return ApiResponse.success(
        res,
        await doctorService.create(req.user!.id, req.body, getRequestMeta(req)),
        MESSAGES.CONSULTING_DOCTOR_CREATED,
        HTTP_STATUS.CREATED,
    );
}

export async function update(req: Request, res: Response) {
    return ApiResponse.success(
        res,
        await doctorService.update(
            req.user!.id,
            String(req.params.id),
            req.body,
            getRequestMeta(req),
        ),
        MESSAGES.CONSULTING_DOCTOR_UPDATED,
    );
}

export async function remove(req: Request, res: Response) {
    await doctorService.remove(req.user!.id, String(req.params.id), getRequestMeta(req));
    return ApiResponse.success(res, null, MESSAGES.CONSULTING_DOCTOR_DELETED);
}
