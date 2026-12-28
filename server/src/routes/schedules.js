const express = require("express");
const db = require("../db/dbCon");
const { success, error, requireRole } = require("../utils/utils");
const { authenticate } = require("../middleware/auth");
const {
  apiError,
  normalizeSchedule,
  validateReferences,
  validateNoConflicts,
  insertSchedule,
  transaction,
  getSchedule,
  getSchedules,
  buildWeeklyPlan,
  validatePlan,
  generatedSessions,
  parseJson,
} = require("../services/scheduleService");

const router = express.Router();

router.post("/schedule/add", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const schedule = normalizeSchedule(req.body);
    await validateReferences(db, schedule.courseId, schedule.moduleId, schedule.staffIds);
    await validateNoConflicts(
      db,
      schedule.scheduleDate,
      schedule.startTime,
      schedule.endTime,
      schedule.staffIds,
    );
    const scheduleId = await transaction((connection) =>
      insertSchedule(connection, schedule, req.user.id),
    );
    res.status(201).json(success(await getSchedule(scheduleId), "Daily schedule created successfully"));
  } catch (err) {
    next(err);
  }
});

router.get("/schedule/all", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    res.json(success(await getSchedules()));
  } catch (err) {
    next(err);
  }
});

router.get("/schedule/my", authenticate, requireRole("staff"), async (req, res, next) => {
  try {
    const schedules = await getSchedules(
      "JOIN schedule_staff ss ON ss.schedule_id = s.schedule_id WHERE ss.staff_id = ?",
      [req.user.id],
    );
    res.json(success(schedules));
  } catch (err) {
    next(err);
  }
});

router.get("/schedule/:scheduleId", authenticate, requireRole("admin", "staff"), async (req, res, next) => {
  try {
    const schedule = await getSchedule(req.params.scheduleId);
    if (!schedule) return res.status(404).json(error("Schedule not found"));
    if (req.user.role === "staff" && !schedule.staffIds.includes(Number(req.user.id))) {
      return res.status(403).json(error("You can only view schedules assigned to you"));
    }
    res.json(success(schedule));
  } catch (err) {
    next(err);
  }
});

router.put("/schedule/:scheduleId", authenticate, requireRole("admin"), async (req, res, next) => {
  const scheduleId = Number(req.params.scheduleId);
  try {
    const current = await getSchedule(scheduleId);
    if (!current) return res.status(404).json(error("Schedule not found"));

    const [logs] = await db.execute("SELECT log_id FROM teaching_logs WHERE schedule_id = ? LIMIT 1", [scheduleId]);
    if (logs.length) return res.status(409).json(error("A schedule with teaching logs cannot be changed"));

    const schedule = normalizeSchedule(req.body);
    await validateReferences(db, schedule.courseId, schedule.moduleId, schedule.staffIds);
    await validateNoConflicts(
      db,
      schedule.scheduleDate,
      schedule.startTime,
      schedule.endTime,
      schedule.staffIds,
      [scheduleId],
    );

    await transaction(async (connection) => {
      await connection.execute(
        "UPDATE schedules SET course_id = ?, module_id = ?, staff_id = ?, schedule_date = ?, start_time = ?, end_time = ?, session_type = ?, topic = ?, status = ? WHERE schedule_id = ?",
        [
          schedule.courseId,
          schedule.moduleId,
          schedule.staffIds[0],
          schedule.scheduleDate,
          schedule.startTime,
          schedule.endTime,
          ({ theory: "lecture", lab: "workshop", practical: "practical" })[schedule.sessionType],
          schedule.topic,
          schedule.status,
          scheduleId,
        ],
      );
      await connection.execute("DELETE FROM schedule_staff WHERE schedule_id = ?", [scheduleId]);
      for (const staffId of schedule.staffIds) {
        await connection.execute(
          "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)",
          [scheduleId, staffId],
        );
      }
    });

    res.json(success(await getSchedule(scheduleId), "Daily schedule updated successfully"));
  } catch (err) {
    next(err);
  }
});

router.delete("/schedule/:scheduleId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const scheduleId = Number(req.params.scheduleId);
    const [rows] = await db.execute("SELECT schedule_id FROM schedules WHERE schedule_id = ?", [scheduleId]);
    if (!rows.length) return res.status(404).json(error("Schedule not found"));
    const [logs] = await db.execute("SELECT log_id FROM teaching_logs WHERE schedule_id = ? LIMIT 1", [scheduleId]);
    if (logs.length) return res.status(409).json(error("A schedule with teaching logs cannot be deleted"));
    await db.execute("DELETE FROM schedules WHERE schedule_id = ?", [scheduleId]);
    res.json(success({ scheduleId }, "Daily schedule deleted successfully"));
  } catch (err) {
    next(err);
  }
});

function weeklyResponse(row) {
  return {
    weeklyScheduleId: row.weekly_schedule_id,
    courseId: row.course_id,
    moduleId: row.module_id,
    startDate: row.start_date,
    endDate: row.end_date,
    workingDays: parseJson(row.working_days, []),
    sessions: parseJson(row.sessions, []),
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

async function getWeeklySchedule(weeklyScheduleId, includeGenerated = false) {
  const [rows] = await db.execute(
    "SELECT * FROM weekly_schedules WHERE weekly_schedule_id = ?",
    [weeklyScheduleId],
  );
  if (!rows.length) return null;
  const result = weeklyResponse(rows[0]);
  if (includeGenerated) {
    const [generated] = await db.execute(
      "SELECT schedule_id FROM weekly_schedule_daily WHERE weekly_schedule_id = ? ORDER BY schedule_id",
      [weeklyScheduleId],
    );
    result.generatedSchedules = [];
    for (const row of generated) result.generatedSchedules.push(await getSchedule(row.schedule_id));
  }
  return result;
}

router.post("/schedule/weekly/add", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const plan = buildWeeklyPlan(req.body);
    const generated = await validatePlan(db, plan);
    const weeklyScheduleId = await transaction(async (connection) => {
      const [result] = await connection.execute(
        "INSERT INTO weekly_schedules (course_id, module_id, start_date, end_date, working_days, sessions, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
          plan.courseId,
          plan.moduleId,
          plan.startDate,
          plan.endDate,
          JSON.stringify(plan.workingDays),
          JSON.stringify(plan.sessions),
          req.user.id,
        ],
      );
      for (const session of generated) {
        await insertSchedule(connection, session, req.user.id, result.insertId);
      }
      return result.insertId;
    });
    res.status(201).json(success({
      ...(await getWeeklySchedule(weeklyScheduleId)),
      generatedSessionCount: generated.length,
      assignmentCount: generated.reduce((count, session) => count + session.staffIds.length, 0),
    }, "Weekly schedule created successfully"));
  } catch (err) {
    next(err);
  }
});

router.get("/schedule/weekly/all", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const [rows] = await db.execute("SELECT * FROM weekly_schedules ORDER BY start_date, weekly_schedule_id");
    res.json(success(rows.map(weeklyResponse)));
  } catch (err) {
    next(err);
  }
});

router.get("/schedule/weekly/:weeklyScheduleId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const schedule = await getWeeklySchedule(req.params.weeklyScheduleId, true);
    if (!schedule) return res.status(404).json(error("Weekly schedule not found"));
    res.json(success(schedule));
  } catch (err) {
    next(err);
  }
});

async function weeklyGeneratedIds(weeklyScheduleId) {
  const [rows] = await db.execute(
    "SELECT schedule_id FROM weekly_schedule_daily WHERE weekly_schedule_id = ?",
    [weeklyScheduleId],
  );
  return rows.map((row) => Number(row.schedule_id));
}

async function ensureNoTeachingLogs(scheduleIds) {
  if (!scheduleIds.length) return;
  const placeholders = scheduleIds.map(() => "?").join(",");
  const [logs] = await db.execute(
    `SELECT log_id FROM teaching_logs WHERE schedule_id IN (${placeholders}) LIMIT 1`,
    scheduleIds,
  );
  if (logs.length) throw apiError(409, "A weekly plan with teaching logs cannot be replaced or deleted");
}

async function deleteGeneratedSchedules(connection, scheduleIds) {
  if (!scheduleIds.length) return;
  const placeholders = scheduleIds.map(() => "?").join(",");
  await connection.execute(
    `DELETE FROM schedules WHERE schedule_id IN (${placeholders})`,
    scheduleIds,
  );
}

router.put("/schedule/weekly/:weeklyScheduleId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const weeklyScheduleId = Number(req.params.weeklyScheduleId);
    const existing = await getWeeklySchedule(weeklyScheduleId);
    if (!existing) return res.status(404).json(error("Weekly schedule not found"));

    const oldIds = await weeklyGeneratedIds(weeklyScheduleId);
    await ensureNoTeachingLogs(oldIds);
    const plan = buildWeeklyPlan(req.body);
    const generated = await validatePlan(db, plan, oldIds);

    await transaction(async (connection) => {
      await deleteGeneratedSchedules(connection, oldIds);
      await connection.execute(
        "UPDATE weekly_schedules SET course_id = ?, module_id = ?, start_date = ?, end_date = ?, working_days = ?, sessions = ? WHERE weekly_schedule_id = ?",
        [
          plan.courseId,
          plan.moduleId,
          plan.startDate,
          plan.endDate,
          JSON.stringify(plan.workingDays),
          JSON.stringify(plan.sessions),
          weeklyScheduleId,
        ],
      );
      for (const session of generated) {
        await insertSchedule(connection, session, req.user.id, weeklyScheduleId);
      }
    });

    res.json(success({
      ...(await getWeeklySchedule(weeklyScheduleId)),
      generatedSessionCount: generated.length,
      assignmentCount: generated.reduce((count, session) => count + session.staffIds.length, 0),
    }, "Weekly schedule updated successfully"));
  } catch (err) {
    next(err);
  }
});

router.delete("/schedule/weekly/:weeklyScheduleId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const weeklyScheduleId = Number(req.params.weeklyScheduleId);
    const existing = await getWeeklySchedule(weeklyScheduleId);
    if (!existing) return res.status(404).json(error("Weekly schedule not found"));
    const generatedIds = await weeklyGeneratedIds(weeklyScheduleId);
    await ensureNoTeachingLogs(generatedIds);
    await transaction(async (connection) => {
      await deleteGeneratedSchedules(connection, generatedIds);
      await connection.execute("DELETE FROM weekly_schedules WHERE weekly_schedule_id = ?", [weeklyScheduleId]);
    });
    res.json(success({ weeklyScheduleId }, "Weekly schedule and generated sessions deleted successfully"));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

