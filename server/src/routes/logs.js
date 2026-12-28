const express = require("express");
const { success, error, requireRole } = require("../utils/utils");
const { authenticate } = require("../middleware/auth");
const {
  validateLog, getLog, getLogs, createLog, updateLog, deleteLog, reviewLog,
} = require("../services/teachingLogService");

const router = express.Router();

// Staff submits one teaching log for each assigned session.
router.post("/logs/add", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    const data = validateLog(req.body);
    const log = await createLog(data, req.user.id);
    res.status(201).json(success(log, "Teaching log submitted successfully"));
  } catch (err) {
    next(err);
  }
});

// Staff can view only their own submitted logs.
router.get("/logs/my", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    res.json(success(await getLogs("WHERE tl.staff_id = ?", [req.user.id])));
  } catch (err) {
    next(err);
  }
});

// Admin can view all teaching logs.
router.get("/logs/all", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    res.json(success(await getLogs()));
  } catch (err) {
    next(err);
  }
});

// Admin can view any log; staff can view only their own.
router.get("/logs/:logId", authenticate, requireRole("admin", "staff"), async (req, res, next) => {
  try {
    const log = await getLog(req.params.logId);
    if (!log) return res.status(404).json(error("Teaching log not found"));
    if (req.user.role === "staff" && Number(log.staffId) !== Number(req.user.id)) {
      return res.status(403).json(error("You can view only your own teaching logs"));
    }
    res.json(success(log));
  } catch (err) {
    next(err);
  }
});

// Staff can edit only their own pending or rejected logs.
// The scheduleId in the request body is retained for API consistency but cannot move a log to another session.
router.put("/logs/:logId", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    const existing = await getLog(req.params.logId);
    if (!existing) return res.status(404).json(error("Teaching log not found"));
    if (Number(existing.staffId) !== Number(req.user.id)) {
      return res.status(403).json(error("You can edit only your own teaching logs"));
    }
    const data = validateLog({ ...req.body, scheduleId: existing.scheduleId });
    const log = await updateLog(req.params.logId, data, req.user.id);
    res.json(success(log, "Teaching log updated successfully and set to pending"));
  } catch (err) {
    next(err);
  }
});

// Staff can delete only their own pending or rejected logs.
router.delete("/logs/:logId", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    await deleteLog(req.params.logId, req.user.id);
    res.json(success({ logId: Number(req.params.logId) }, "Teaching log deleted successfully"));
  } catch (err) {
    next(err);
  }
});

// Admin reviews a pending teaching log.
router.put("/logs/:logId/review", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const status = String(req.body.status || "").toLowerCase();
    const log = await reviewLog(req.params.logId, status, req.body.rejectionReason);
    res.json(success(log, status === "approved"
      ? "Teaching log approved successfully"
      : "Teaching log rejected successfully"));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
