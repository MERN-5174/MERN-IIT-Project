const express = require("express");
const db = require("../db/dbCon");
const { success, requireRole } = require("../utils/utils");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.get("/admin", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const [[staff], [courses], [schedules], [logs]] = await Promise.all([
      db.execute("SELECT COUNT(*) AS activeStaff FROM users WHERE role = 'staff' AND status = 'active'"),
      db.execute("SELECT COUNT(*) AS totalCourses, SUM(status = 'planned') AS upcomingCourses, SUM(status = 'active') AS ongoingCourses, SUM(status = 'completed') AS completedCourses FROM courses"),
      db.execute("SELECT COUNT(*) AS totalSchedules, SUM(status = 'completed') AS completedSchedules FROM schedules"),
      db.execute("SELECT COUNT(*) AS totalLogs, SUM(status = 'pending') AS pendingLogs, SUM(status = 'approved') AS approvedLogs, SUM(status = 'rejected') AS rejectedLogs, COALESCE(SUM(CASE WHEN status = 'approved' THEN hours_completed ELSE 0 END), 0) AS approvedHours FROM teaching_logs"),
    ]);
    res.json(success({
      activeStaff: Number(staff[0].activeStaff || 0),
      courses: {
        total: Number(courses[0].totalCourses || 0),
        upcoming: Number(courses[0].upcomingCourses || 0),
        ongoing: Number(courses[0].ongoingCourses || 0),
        completed: Number(courses[0].completedCourses || 0),
      },
      schedules: {
        total: Number(schedules[0].totalSchedules || 0),
        completed: Number(schedules[0].completedSchedules || 0),
      },
      teachingLogs: {
        total: Number(logs[0].totalLogs || 0),
        pending: Number(logs[0].pendingLogs || 0),
        approved: Number(logs[0].approvedLogs || 0),
        rejected: Number(logs[0].rejectedLogs || 0),
        approvedHours: Number(logs[0].approvedHours || 0),
      },
    }));
  } catch (err) {
    next(err);
  }
});

router.get("/staff", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    const [[scheduleCounts], [logCounts]] = await Promise.all([
      db.execute(
        "SELECT COUNT(DISTINCT s.schedule_id) AS totalSchedules, SUM(s.status = 'scheduled' AND s.schedule_date >= CURRENT_DATE()) AS upcomingSchedules, SUM(s.status = 'completed') AS completedSchedules, SUM(s.status = 'missed') AS missedSchedules FROM schedules s JOIN schedule_staff ss ON ss.schedule_id = s.schedule_id WHERE ss.staff_id = ?",
        [req.user.id],
      ),
      db.execute(
        "SELECT COUNT(*) AS totalLogs, SUM(status = 'pending') AS pendingLogs, SUM(status = 'approved') AS approvedLogs, SUM(status = 'rejected') AS rejectedLogs, COALESCE(SUM(CASE WHEN status = 'approved' THEN hours_completed ELSE 0 END), 0) AS approvedHours FROM teaching_logs WHERE staff_id = ?",
        [req.user.id],
      ),
    ]);
    res.json(success({
      schedules: {
        total: Number(scheduleCounts[0].totalSchedules || 0),
        upcoming: Number(scheduleCounts[0].upcomingSchedules || 0),
        completed: Number(scheduleCounts[0].completedSchedules || 0),
        missed: Number(scheduleCounts[0].missedSchedules || 0),
      },
      teachingLogs: {
        total: Number(logCounts[0].totalLogs || 0),
        pending: Number(logCounts[0].pendingLogs || 0),
        approved: Number(logCounts[0].approvedLogs || 0),
        rejected: Number(logCounts[0].rejectedLogs || 0),
        approvedHours: Number(logCounts[0].approvedHours || 0),
      },
    }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

