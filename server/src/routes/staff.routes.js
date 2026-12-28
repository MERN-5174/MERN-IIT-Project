const express = require("express");

const { authenticate } = require("../middleware/auth");
const { requireRole, success } = require("../utils/utils");
const staffService = require("../services/staffService");

const router = express.Router();

// Handle async errors
const asyncHandler = (handler) => {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
};

// Only authenticated admins can access Staff APIs
router.use(authenticate, requireRole("admin"));

// 1. Add staff
router.post("/add", asyncHandler(async (req, res) => {
  const staff = await staffService.addStaff(req.body);

  res.status(201).json(
    success(staff, "Staff created successfully")
  );
}));

// 2. Get all staff
router.get("/all", asyncHandler(async (req, res) => {
  const staff = await staffService.getAllStaff();

  res.json(
    success(staff, "Staff list fetched successfully")
  );
}));

// 3. Get staff by ID
router.get("/:staffId", asyncHandler(async (req, res) => {
  const staff = await staffService.getStaffById(req.params.staffId);

  res.json(
    success(staff, "Staff details fetched successfully")
  );
}));

// 4. Update staff
router.put("/update/:staffId", asyncHandler(async (req, res) => {
  const staff = await staffService.updateStaff(
    req.params.staffId,
    req.body
  );

  res.json(
    success(staff, "Staff updated successfully")
  );
}));

// 5. Deactivate staff
router.delete("/deactivate/:staffId", asyncHandler(async (req, res) => {
  const staff = await staffService.deactivateStaff(req.params.staffId);

  res.json(
    success(staff, "Staff deactivated successfully")
  );
}));

// 6. Activate staff
router.put("/activate/:staffId", asyncHandler(async (req, res) => {
  const staff = await staffService.activateStaff(req.params.staffId);

  res.json(
    success(staff, "Staff reactivated successfully")
  );
}));

module.exports = router;