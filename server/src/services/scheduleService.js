const db = require("../db/dbCon");
const { apiError } = require("../utils/utils");

const sessionToDb = { theory: "lecture", lab: "workshop", practical: "practical" };
const sessionToApi = { lecture: "theory", workshop: "lab", practical: "practical" };

function dateValue(value, fieldName) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw apiError(400, `${fieldName} must use YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw apiError(400, `${fieldName} is not a valid date`);
  }
  return value;
}

function timeValue(value, fieldName) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) {
    throw apiError(400, `${fieldName} must be a valid 24-hour time`);
  }
  return value.length === 5 ? `${value}:00` : value;
}

function checkTimeRange(startTime, endTime) {
  if (startTime >= endTime) throw apiError(400, "endTime must be after startTime");
}

function staffIdsValue(value, singleValue) {
  let staffIds = value;
  if (staffIds === undefined && singleValue !== undefined) staffIds = [singleValue];
  if (!Array.isArray(staffIds) || staffIds.length === 0) {
    throw apiError(400, "staffIds must contain at least one staff ID");
  }
  const numbers = staffIds.map(Number);
  if (numbers.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw apiError(400, "staffIds must contain valid numeric IDs");
  }
  if (new Set(numbers).size !== numbers.length) {
    throw apiError(400, "Duplicate staff assignments are not allowed");
  }
  return numbers;
}

function sessionTypeValue(value) {
  const type = String(value || "").toLowerCase();
  if (!sessionToDb[type]) throw apiError(400, "sessionType must be theory, lab, or practical");
  return type;
}

function scheduleStatusValue(value = "scheduled") {
  const status = String(value).toLowerCase();
  if (!["scheduled", "completed", "missed", "cancelled"].includes(status)) {
    throw apiError(400, "Invalid schedule status");
  }
  return status;
}

async function validateReferences(executor, courseId, moduleId, staffIds) {
  const [courses] = await executor.execute("SELECT course_id FROM courses WHERE course_id = ?", [courseId]);
  if (!courses.length) throw apiError(404, "Course not found");

  if (moduleId !== null && moduleId !== undefined) {
    const [modules] = await executor.execute(
      "SELECT module_id FROM modules WHERE module_id = ? AND course_id = ?",
      [moduleId, courseId],
    );
    if (!modules.length) throw apiError(400, "Module does not belong to the selected course");
  }

  const placeholders = staffIds.map(() => "?").join(",");
  const [staff] = await executor.execute(
    `SELECT user_id FROM users WHERE role = 'staff' AND status = 'active' AND user_id IN (${placeholders})`,
    staffIds,
  );
  if (staff.length !== staffIds.length) {
    throw apiError(400, "Every assigned staff member must exist and be active");
  }
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

async function validateNoConflicts(executor, scheduleDate, startTime, endTime, staffIds, excludeIds = [], planned = []) {
  const [rows] = await executor.execute(
    "SELECT s.schedule_id, s.start_time, s.end_time, ss.staff_id FROM schedules s JOIN schedule_staff ss ON ss.schedule_id = s.schedule_id WHERE s.schedule_date = ? AND s.status <> 'cancelled'",
    [scheduleDate],
  );
  const excluded = new Set(excludeIds.map(Number));
  for (const row of rows) {
    if (excluded.has(Number(row.schedule_id))) continue;
    if (staffIds.includes(Number(row.staff_id)) &&
        overlaps(startTime, endTime, String(row.start_time), String(row.end_time))) {
      throw apiError(409, `Staff member ${row.staff_id} already has an overlapping schedule`);
    }
  }

  for (const other of planned) {
    if (other.scheduleDate !== scheduleDate) continue;
    if (other.staffIds.some((id) => staffIds.includes(id)) &&
        overlaps(startTime, endTime, other.startTime, other.endTime)) {
      throw apiError(409, "The requested sessions overlap for an assigned staff member");
    }
  }
}

function normalizeSchedule(body = {}) {
  const courseId = Number(body.courseId);
  const moduleId = body.moduleId === null || body.moduleId === undefined || body.moduleId === ""
    ? null
    : Number(body.moduleId);
  if (!Number.isInteger(courseId) || courseId <= 0) throw apiError(400, "courseId is required");
  if (moduleId !== null && (!Number.isInteger(moduleId) || moduleId <= 0)) {
    throw apiError(400, "moduleId must be a valid ID");
  }
  const staffIds = staffIdsValue(body.staffIds, body.staffId);
  const scheduleDate = dateValue(body.scheduleDate, "scheduleDate");
  const startTime = timeValue(body.startTime, "startTime");
  const endTime = timeValue(body.endTime, "endTime");
  checkTimeRange(startTime, endTime);
  const sessionType = sessionTypeValue(body.sessionType);
  return {
    courseId,
    moduleId,
    staffIds,
    scheduleDate,
    startTime,
    endTime,
    sessionType,
    topic: body.topic || null,
    status: scheduleStatusValue(body.status),
  };
}

async function insertSchedule(executor, data, createdBy, weeklyScheduleId = null) {
  const [result] = await executor.execute(
    "INSERT INTO schedules (course_id, module_id, staff_id, schedule_date, start_time, end_time, session_type, topic, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      data.courseId,
      data.moduleId,
      data.staffIds[0],
      data.scheduleDate,
      data.startTime,
      data.endTime,
      sessionToDb[data.sessionType],
      data.topic,
      data.status,
      createdBy,
    ],
  );

  for (const staffId of data.staffIds) {
    await executor.execute(
      "INSERT INTO schedule_staff (schedule_id, staff_id) VALUES (?, ?)",
      [result.insertId, staffId],
    );
  }

  if (weeklyScheduleId !== null) {
    await executor.execute(
      "INSERT INTO weekly_schedule_daily (weekly_schedule_id, schedule_id) VALUES (?, ?)",
      [weeklyScheduleId, result.insertId],
    );
  }
  return result.insertId;
}

async function transaction(work) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

async function getSchedule(scheduleId) {
  const [rows] = await db.execute(
    "SELECT s.*, c.course_name, m.module_name FROM schedules s JOIN courses c ON c.course_id = s.course_id LEFT JOIN modules m ON m.module_id = s.module_id WHERE s.schedule_id = ?",
    [scheduleId],
  );
  if (!rows.length) return null;
  const row = rows[0];
  const [staff] = await db.execute(
    "SELECT u.user_id, u.name, u.email FROM schedule_staff ss JOIN users u ON u.user_id = ss.staff_id WHERE ss.schedule_id = ? ORDER BY u.user_id",
    [scheduleId],
  );
  return {
    scheduleId: row.schedule_id,
    courseId: row.course_id,
    courseName: row.course_name,
    moduleId: row.module_id,
    moduleName: row.module_name,
    staffIds: staff.map((person) => person.user_id),
    staff,
    scheduleDate: row.schedule_date,
    startTime: row.start_time,
    endTime: row.end_time,
    sessionType: sessionToApi[row.session_type] || row.session_type,
    topic: row.topic,
    status: row.status,
  };
}

async function getSchedules(where = "", params = []) {
  const [rows] = await db.execute(
    `SELECT s.schedule_id FROM schedules s ${where} ORDER BY s.schedule_date, s.start_time, s.schedule_id`,
    params,
  );
  const result = [];
  for (const row of rows) result.push(await getSchedule(row.schedule_id));
  return result;
}

function parseJson(value, fallback) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return fallback;
  try { return JSON.parse(value); } catch (err) { return fallback; }
}

function buildWeeklyPlan(body = {}) {
  const courseId = Number(body.courseId);
  const moduleId = body.moduleId === null || body.moduleId === undefined || body.moduleId === ""
    ? null
    : Number(body.moduleId);
  if (!Number.isInteger(courseId) || courseId <= 0) throw apiError(400, "courseId is required");
  if (moduleId !== null && (!Number.isInteger(moduleId) || moduleId <= 0)) {
    throw apiError(400, "moduleId must be a valid ID");
  }
  const startDate = dateValue(body.startDate, "startDate");
  const endDate = dateValue(body.endDate, "endDate");
  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const days = Math.floor((end - start) / 86400000) + 1;
  if (days < 1 || days > 7) throw apiError(400, "A weekly plan can cover at most seven consecutive days");

  const validDays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const workingDays = body.workingDays;
  if (!Array.isArray(workingDays) || !workingDays.length ||
      workingDays.some((day) => !validDays.includes(String(day).toLowerCase()))) {
    throw apiError(400, "workingDays must contain valid weekday names");
  }
  const normalizedDays = [...new Set(workingDays.map((day) => String(day).toLowerCase()))];
  if (normalizedDays.length !== workingDays.length) throw apiError(400, "Duplicate working days are not allowed");

  if (!Array.isArray(body.sessions) || !body.sessions.length) {
    throw apiError(400, "sessions must contain at least one session template");
  }
  const sessions = body.sessions.map((session) => {
    const staffIds = staffIdsValue(session.staffIds, session.staffId);
    const startTime = timeValue(session.startTime, "session startTime");
    const endTime = timeValue(session.endTime, "session endTime");
    checkTimeRange(startTime, endTime);
    return {
      staffIds,
      startTime,
      endTime,
      sessionType: sessionTypeValue(session.sessionType),
      topic: session.topic || null,
      status: "scheduled",
    };
  });
  return { courseId, moduleId, startDate, endDate, workingDays: normalizedDays, sessions };
}

function weekdayName(dateString) {
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][
    new Date(`${dateString}T00:00:00.000Z`).getUTCDay()
  ];
}

function generatedSessions(plan) {
  const result = [];
  const current = new Date(`${plan.startDate}T00:00:00.000Z`);
  const end = new Date(`${plan.endDate}T00:00:00.000Z`);
  while (current <= end) {
    const scheduleDate = current.toISOString().slice(0, 10);
    if (plan.workingDays.includes(weekdayName(scheduleDate))) {
      for (const session of plan.sessions) {
        result.push({ ...session, courseId: plan.courseId, moduleId: plan.moduleId, scheduleDate });
      }
    }
    current.setUTCDate(current.getUTCDate() + 1);
  }
  if (!result.length) throw apiError(400, "The date range has no matching working days");
  return result;
}

async function validatePlan(executor, plan, excludeIds = []) {
  const allSessions = generatedSessions(plan);
  const planned = [];
  for (const session of allSessions) {
    await validateReferences(executor, plan.courseId, plan.moduleId, session.staffIds);
    await validateNoConflicts(
      executor,
      session.scheduleDate,
      session.startTime,
      session.endTime,
      session.staffIds,
      excludeIds,
      planned,
    );
    planned.push(session);
  }
  return allSessions;
}

module.exports = {
  apiError,
  dateValue,
  timeValue,
  staffIdsValue,
  sessionTypeValue,
  scheduleStatusValue,
  validateReferences,
  validateNoConflicts,
  normalizeSchedule,
  insertSchedule,
  transaction,
  getSchedule,
  getSchedules,
  parseJson,
  buildWeeklyPlan,
  generatedSessions,
  validatePlan,
};

