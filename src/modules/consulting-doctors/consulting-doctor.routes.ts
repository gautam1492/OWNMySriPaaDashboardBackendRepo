import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { requirePermission } from "../../middlewares/authorization.middleware.js";
import { validate, validateQuery } from "../../middlewares/validation.middleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as doctorController from "./consulting-doctor.controller.js";
import {
    consultingDoctorListQuery,
    consultingDoctorPatchSchema,
    consultingDoctorSchema,
} from "./consulting-doctor.validator.js";

const router = Router();

// Anyone signed in can read the list: the visit form needs it.
router.get(
    "/",
    authenticate,
    validateQuery(consultingDoctorListQuery),
    asyncHandler(doctorController.list),
);
router.post(
    "/",
    authenticate,
    requirePermission("consultingDoctors.create"),
    validate(consultingDoctorSchema),
    asyncHandler(doctorController.create),
);
router.patch(
    "/:id",
    authenticate,
    requirePermission("consultingDoctors.update"),
    validate(consultingDoctorPatchSchema),
    asyncHandler(doctorController.update),
);
router.delete(
    "/:id",
    authenticate,
    requirePermission("consultingDoctors.delete"),
    asyncHandler(doctorController.remove),
);

export default router;
