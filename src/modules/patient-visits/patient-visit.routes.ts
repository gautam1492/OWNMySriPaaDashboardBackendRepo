import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/authorization.middleware.js";
import { validate, validateQuery } from "../../middlewares/validation.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as visitController from "./patient-visit.controller.js";
import { visitDayQuery, visitDaySchema, visitListQuery } from "./patient-visit.validator.js";

const router = Router();

router.get(
    "/",
    authenticate,
    validateQuery(visitListQuery),
    requirePermission("visits.read"),
    asyncHandler(visitController.list),
);
router.get(
    "/days",
    authenticate,
    validateQuery(visitListQuery),
    requirePermission("visits.read"),
    asyncHandler(visitController.listDays),
);
router.delete(
    "/day",
    authenticate,
    validateQuery(visitDayQuery),
    requirePermission("visits.delete"),
    asyncHandler(visitController.removeDay),
);
// Saving a day can add, change and remove entries, so it needs both permissions.
router.put(
    "/day",
    authenticate,
    requirePermission("visits.create", "visits.update"),
    validate(visitDaySchema),
    asyncHandler(visitController.saveDay),
);

export default router;
