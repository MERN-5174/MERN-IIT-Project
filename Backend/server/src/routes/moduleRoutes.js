
const express = require("express");

const {
    success,
    error,
    requireRole,
} = require("../utils/utils");

const { authenticate } = require("../middleware/auth");

const moduleService = require("../services/moduleService");

const router = express.Router();

// Apply authentication to all module routes
router.use(authenticate);

// POST /module/add
// Admin only
router.post(
    "/add",
    requireRole("admin"),
    async (req, res, next) => {
        try {
            const module = await moduleService.addModule(req.body);

            return res.status(201).json(
                success(module, "Module created successfully")
            );
        } catch (err) {
            next(err);
        }
    }
);

// GET /module/course/:courseId
// Admin and Staff
router.get(
    "/course/:courseId",
    requireRole("admin", "staff"),
    async (req, res, next) => {
        try {
            const modules = await moduleService.getModulesByCourse(
                req.params.courseId
            );

            return res.status(200).json(
                success(modules, "Modules retrieved successfully")
            );
        } catch (err) {
            next(err);
        }
    }
);

// GET /module/:moduleId
// Admin and Staff
router.get(
    "/:moduleId",
    requireRole("admin", "staff"),
    async (req, res, next) => {
        try {
            const module = await moduleService.getModule(
                req.params.moduleId
            );

            return res.status(200).json(
                success(module, "Module retrieved successfully")
            );
        } catch (err) {
            next(err);
        }
    }
);

// PUT /module/:moduleId
// Admin only
router.put(
    "/:moduleId",
    requireRole("admin"),
    async (req, res, next) => {
        try {
            const module = await moduleService.updateModule(
                req.params.moduleId,
                req.body
            );

            return res.status(200).json(
                success(module, "Module updated successfully")
            );
        } catch (err) {
            next(err);
        }
    }
);

// DELETE /module/:moduleId
// Admin only
router.delete(
    "/:moduleId",
    requireRole("admin"),
    async (req, res, next) => {
        try {
            await moduleService.deleteModule(req.params.moduleId);

            return res.status(200).json(
                success(null, "Module deleted successfully")
            );
        } catch (err) {
            next(err);
        }
    }
);

module.exports = router;
