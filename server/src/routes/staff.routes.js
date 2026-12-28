
const express = require("express");

const { authenticate } = require("../middleware/auth");
const { requireRole } = require("../utils/utils");
const staffController = require("../controllers/staff.controller");

const router = express.Router();

// Only authenticated admins can access Staff APIs
router.use(authenticate, requireRole("admin"));

router.post("/add", staffController.addStaff);
router.get("/all", staffController.getAllStaff);
router.get("/:staffId", staffController.getStaffById);
router.put("/update/:staffId", staffController.updateStaff);
router.delete("/deactivate/:staffId", staffController.deactivateStaff);
router.put("/activate/:staffId", staffController.activateStaff);

module.exports = router;
