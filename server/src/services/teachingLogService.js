const db = require("../db/dbCon");
const { apiError } = require("../utils/utils");

function timeValue(value, fieldName) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) {
    throw apiError(400, `${fieldName} must be a valid 24-hour time`);
  }
  return value.length === 5 ? `${value}:00` : value;
}

function validateLog(body = {}) {
  const scheduleId = Number(body.scheduleId);
  if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
    throw apiError(400, "scheduleId is required and must be a valid ID");
  }

  const topicsCovered = String(body.topicsCovered || "").trim();
  if (!topicsCovered) throw apiError(400, "topicsCovered is required");

  const actualStartTime = timeValue(body.actualStartTime, "actualStartTime");
  const actualEndTime = timeValue(body.actualEndTime, "actualEndTime");
  if (actualStartTime >= actualEndTime) {
    throw apiError(400, "actualEndTime must be after actualStartTime");
  }

  const hoursCompleted = Number(body.hoursCompleted);
  if (!Number.isFinite(hoursCompleted) || hoursCompleted <= 0) {
    throw apiError(400, "hoursCompleted must be greater than zero");
  }

  return {
    scheduleId,
    topicsCovered,
    actualStartTime,
    actualEndTime,
    hoursCompleted,
    remarks: body.remarks ? String(body.remarks).trim() : null,
  };
}

async function getLog(logId) {
  const [rows] = await db.execute(
    `SELECT tl.log_id, tl.schedule_id, tl.staff_id, u.name AS staff_name,
            tl.topics_covered, tl.actual_start_time, tl.actual_end_time,
            tl.hours_completed, tl.remarks, tl.status, tl.rejection_reason,
            tl.submitted_at, tl.updated_at
       FROM teaching_logs tl
       JOIN users u ON u.user_id = tl.staff_id
      WHERE tl.log_id = ?`,
    [logId],
  );
  if (!rows.length) return null;
  const row = rows[0];
  return {
    logId: row.log_id,
    scheduleId: row.schedule_id,
    staffId: row.staff_id,
    staffName: row.staff_name,
    topicsCovered: row.topics_covered,
    actualStartTime: row.actual_start_time,
    actualEndTime: row.actual_end_time,
    hoursCompleted: Number(row.hours_completed),
    remarks: row.remarks,
    status: row.status,
    rejectionReason: row.rejection_reason,
    createdAt: row.submitted_at,
    updatedAt: row.updated_at,
  };
}

async function getLogs(where = "", params = []) {
  const [rows] = await db.execute(
    `SELECT tl.log_id FROM teaching_logs tl ${where} ORDER BY tl.submitted_at DESC, tl.log_id DESC`,
    params,
  );
  const logs = [];
  for (const row of rows) logs.push(await getLog(row.log_id));
  return logs;
}

async function checkAssignedStaff(scheduleId, staffId) {
  const [rows] = await db.execute(
    `SELECT s.schedule_id
       FROM schedules s
       LEFT JOIN schedule_staff ss ON ss.schedule_id = s.schedule_id
      WHERE s.schedule_id = ? AND (ss.staff_id = ? OR (ss.staff_id IS NULL AND s.staff_id = ?))
      LIMIT 1`,
    [scheduleId, staffId, staffId],
  );
  if (!rows.length) throw apiError(403, "You can submit a log only for a session assigned to you");
}

async function createLog(data, staffId) {
  const [scheduleRows] = await db.execute(
    "SELECT schedule_id, status FROM schedules WHERE schedule_id = ?",
    [data.scheduleId],
  );
  if (!scheduleRows.length) throw apiError(404, "Schedule not found");
  if (scheduleRows[0].status === "cancelled") throw apiError(400, "A cancelled session cannot have a teaching log");

  await checkAssignedStaff(data.scheduleId, staffId);

  const [existing] = await db.execute(
    "SELECT log_id FROM teaching_logs WHERE schedule_id = ? AND staff_id = ? LIMIT 1",
    [data.scheduleId, staffId],
  );
  if (existing.length) throw apiError(409, "You have already submitted a teaching log for this session");

  const [result] = await db.execute(
    `INSERT INTO teaching_logs
      (schedule_id, staff_id, topics_covered, actual_start_time, actual_end_time,
       hours_completed, remarks, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      data.scheduleId, staffId, data.topicsCovered, data.actualStartTime,
      data.actualEndTime, data.hoursCompleted, data.remarks,
    ],
  );
  return getLog(result.insertId);
}

async function updateLog(logId, data, staffId) {
  const [rows] = await db.execute(
    "SELECT log_id, status FROM teaching_logs WHERE log_id = ? AND staff_id = ?",
    [logId, staffId],
  );
  if (!rows.length) throw apiError(404, "Teaching log not found");
  if (!["pending", "rejected"].includes(rows[0].status)) {
    throw apiError(409, "Only your pending or rejected teaching logs can be edited");
  }

  // scheduleId is intentionally not changed when editing an existing log.
  await db.execute(
    `UPDATE teaching_logs
        SET topics_covered = ?, actual_start_time = ?, actual_end_time = ?,
            hours_completed = ?, remarks = ?, status = 'pending',
            rejection_reason = NULL
      WHERE log_id = ? AND staff_id = ?`,
    [
      data.topicsCovered, data.actualStartTime, data.actualEndTime,
      data.hoursCompleted, data.remarks, logId, staffId,
    ],
  );
  return getLog(logId);
}

async function deleteLog(logId, staffId) {
  const [rows] = await db.execute(
    "SELECT status FROM teaching_logs WHERE log_id = ? AND staff_id = ?",
    [logId, staffId],
  );
  if (!rows.length) throw apiError(404, "Teaching log not found");
  if (!["pending", "rejected"].includes(rows[0].status)) {
    throw apiError(409, "Only your pending or rejected teaching logs can be deleted");
  }
  await db.execute("DELETE FROM teaching_logs WHERE log_id = ? AND staff_id = ?", [logId, staffId]);
}

async function reviewLog(logId, status, rejectionReason) {
  if (!["approved", "rejected"].includes(status)) {
    throw apiError(400, "Review status must be approved or rejected");
  }
  if (status === "rejected" && !String(rejectionReason || "").trim()) {
    throw apiError(400, "rejectionReason is required when rejecting a teaching log");
  }

  const [rows] = await db.execute(
    "SELECT log_id, schedule_id, status FROM teaching_logs WHERE log_id = ?",
    [logId],
  );
  if (!rows.length) throw apiError(404, "Teaching log not found");
  if (rows[0].status !== "pending") throw apiError(409, "Only pending teaching logs can be reviewed");

  await db.execute(
    `UPDATE teaching_logs
        SET status = ?, rejection_reason = ?
      WHERE log_id = ?`,
    [status, status === "rejected" ? String(rejectionReason).trim() : null, logId],
  );

  if (status === "approved") {
    const scheduleId = rows[0].schedule_id;
    const [assignmentRows] = await db.execute(
      `SELECT COUNT(DISTINCT staff_id) AS total
         FROM schedule_staff WHERE schedule_id = ?`,
      [scheduleId],
    );
    let assignedCount = Number(assignmentRows[0].total);
    if (assignedCount === 0) {
      const [legacyRows] = await db.execute(
        "SELECT staff_id FROM schedules WHERE schedule_id = ?",
        [scheduleId],
      );
      assignedCount = legacyRows.length ? 1 : 0;
    }

    const [approvedRows] = await db.execute(
      "SELECT COUNT(DISTINCT staff_id) AS total FROM teaching_logs WHERE schedule_id = ? AND status = 'approved'",
      [scheduleId],
    );
    if (assignedCount > 0 && Number(approvedRows[0].total) >= assignedCount) {
      await db.execute(
        "UPDATE schedules SET status = 'completed' WHERE schedule_id = ?",
        [scheduleId],
      );
    }
  }
  return getLog(logId);
}

module.exports = { validateLog, getLog, getLogs, createLog, updateLog, deleteLog, reviewLog };
