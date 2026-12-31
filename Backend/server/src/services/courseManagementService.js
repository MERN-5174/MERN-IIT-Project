
const db = require("../db/dbCon");

const { apiError } = require("../utils/utils");

// API status to database status mapping
const statusToDb = {
    upcoming: "planned",
    ongoing: "active",
    completed: "completed",
};

// Database status to API status mapping
const statusToApi = {
    planned: "upcoming",
    active: "ongoing",
    completed: "completed",
};

// Validate course name
function courseNameValue(value) {
    if (typeof value !== "string" || !value.trim()) {
        throw apiError(400, "courseName is required");
    }

    const courseName = value.trim();

    if (courseName.length > 150) {
        throw apiError(400, "courseName cannot exceed 150 characters");
    }

    return courseName;
}

// Validate optional description
function descriptionValue(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (typeof value !== "string") {
        throw apiError(400, "description must be a string");
    }

    return value.trim() || null;
}

// Validate date
function dateValue(value, fieldName) {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        throw apiError(400, `${fieldName} must use YYYY-MM-DD`);
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        throw apiError(400, `${fieldName} is not a valid date`);
    }

    return value;
}

// Validate course date range
function checkDateRange(startDate, endDate) {
    if (startDate && endDate && startDate > endDate) {
        throw apiError(400, "endDate must be after or equal to startDate");
    }
}

// Validate total planned hours
function totalPlannedHoursValue(value = 0) {
    if (
        typeof value === "string" &&
        !value.trim()
    ) {
        throw apiError(400, "totalPlannedHours must be a valid number");
    }

    const hours = Number(value);

    if (!Number.isFinite(hours) || hours < 0) {
        throw apiError(
            400,
            "totalPlannedHours must be a non-negative number"
        );
    }

    if (hours > 999999.99) {
        throw apiError(
            400,
            "totalPlannedHours exceeds the maximum allowed value"
        );
    }

    if (Math.round(hours * 100) !== hours * 100) {
        throw apiError(
            400,
            "totalPlannedHours can have at most two decimal places"
        );
    }

    return hours;
}

// Validate course status
function courseStatusValue(value = "upcoming") {
    const status = String(value).toLowerCase();

    if (!statusToDb[status]) {
        throw apiError(
            400,
            "status must be upcoming, ongoing, or completed"
        );
    }

    return status;
}

// Normalize course request body
function normalizeCourse(body = {}) {
    const courseName = courseNameValue(body.courseName);

    const description = descriptionValue(body.description);

    const startDate = dateValue(body.startDate, "startDate");

    const endDate = dateValue(body.endDate, "endDate");

    checkDateRange(startDate, endDate);

    const totalPlannedHours = totalPlannedHoursValue(
        body.totalPlannedHours === undefined
            ? 0
            : body.totalPlannedHours
    );

    const status = courseStatusValue(body.status);

    return {
        courseName,
        description,
        startDate,
        endDate,
        totalPlannedHours,
        status,
    };
}

// Validate course ID
function courseIdValue(value) {
    const courseId = Number(value);

    if (!Number.isInteger(courseId) || courseId <= 0) {
        throw apiError(400, "Invalid course ID");
    }

    return courseId;
}

// Get course by ID
async function getCourse(courseId) {
    const id = courseIdValue(courseId);

    const [rows] = await db.execute(
        `SELECT
      course_id,
      course_name,
      description,
      start_date,
      end_date,
      total_planned_hours,
      status,
      created_at
    FROM courses
    WHERE course_id = ?`,
        [id]
    );

    if (!rows.length) return null;

    const row = rows[0];

    return {
        courseId: row.course_id,
        courseName: row.course_name,
        description: row.description,
        startDate: row.start_date,
        endDate: row.end_date,
        totalPlannedHours: Number(row.total_planned_hours),
        status: statusToApi[row.status] || row.status,
        createdAt: row.created_at,
    };
}

// Get all courses
async function getCourses() {
    const [rows] = await db.execute(
        `SELECT
      course_id,
      course_name,
      description,
      start_date,
      end_date,
      total_planned_hours,
      status,
      created_at
    FROM courses
    ORDER BY created_at DESC, course_id DESC`
    );

    return rows.map((row) => ({
        courseId: row.course_id,
        courseName: row.course_name,
        description: row.description,
        startDate: row.start_date,
        endDate: row.end_date,
        totalPlannedHours: Number(row.total_planned_hours),
        status: statusToApi[row.status] || row.status,
        createdAt: row.created_at,
    }));
}

// Insert course
async function insertCourse(executor, data) {
    const [result] = await executor.execute(
        `INSERT INTO courses (
      course_name,
      description,
      start_date,
      end_date,
      total_planned_hours,
      status
    ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
            data.courseName,
            data.description,
            data.startDate,
            data.endDate,
            data.totalPlannedHours,
            statusToDb[data.status],
        ]
    );

    return result.insertId;
}

// Update course
async function updateCourse(executor, courseId, data) {
    const id = courseIdValue(courseId);

    const [result] = await executor.execute(
        `UPDATE courses SET
      course_name = ?,
      description = ?,
      start_date = ?,
      end_date = ?,
      total_planned_hours = ?,
      status = ?
    WHERE course_id = ?`,
        [
            data.courseName,
            data.description,
            data.startDate,
            data.endDate,
            data.totalPlannedHours,
            statusToDb[data.status],
            id,
        ]
    );

    if (result.affectedRows === 0) {
        const existing = await getCourse(id);

        if (!existing) {
            throw apiError(404, "Course not found");
        }
    }

    return id;
}

// Delete course
async function deleteCourse(executor, courseId) {
    const id = courseIdValue(courseId);

    const [rows] = await executor.execute(
        "SELECT course_id FROM courses WHERE course_id = ?",
        [id]
    );

    if (!rows.length) {
        throw apiError(404, "Course not found");
    }

    try {
        await executor.execute(
            "DELETE FROM courses WHERE course_id = ?",
            [id]
        );
    } catch (err) {
        if (err.code === "ER_ROW_IS_REFERENCED_2" ||
            err.code === "ER_NO_REFERENCED_ROW_2") {
            throw apiError(
                409,
                "Course cannot be deleted because it is associated with other records"
            );
        }

        throw err;
    }

    return id;
}

// Database transaction handler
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

module.exports = {
    apiError,
    courseNameValue,
    descriptionValue,
    dateValue,
    checkDateRange,
    totalPlannedHoursValue,
    courseStatusValue,
    normalizeCourse,
    courseIdValue,
    getCourse,
    getCourses,
    insertCourse,
    updateCourse,
    deleteCourse,
    transaction,
};
