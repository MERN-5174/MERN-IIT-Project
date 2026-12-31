
const db = require("../db/dbCon");

// API status -> Database status
const statusToDB = {
    upcoming: "planned",
    ongoing: "active",
    completed: "completed",
};

// Database status -> API status
const statusToAPI = {
    planned: "upcoming",
    active: "ongoing",
    completed: "completed",
};

// Standard error helper
function createError(message, statusCode = 400) {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
}

// Validate and normalize module status
function normalizeStatus(status) {
    if (status === undefined || status === null) {
        return undefined;
    }

    const normalized = String(status).toLowerCase();

    if (!statusToDB[normalized]) {
        throw createError(
            "Invalid module status. Use upcoming, ongoing or completed."
        );
    }

    return statusToDB[normalized];
}

// Convert database module data into API response format
function formatModule(module) {
    if (!module) return null;

    return {
        moduleId: module.module_id,
        courseId: module.course_id,
        moduleName: module.module_name,
        description: module.description,
        plannedHours: Number(module.planned_hours),
        status: statusToAPI[module.status] || module.status,
    };
}

// Validate module ID
function validateModuleId(moduleId) {
    const id = Number(moduleId);

    if (!Number.isInteger(id) || id <= 0) {
        throw createError("Invalid module ID.");
    }

    return id;
}

// Check whether module exists
async function getModuleById(moduleId, connection = db) {
    const [rows] = await connection.execute(
        `SELECT module_id, course_id, module_name,
                description, planned_hours, status
         FROM modules
         WHERE module_id = ?`,
        [moduleId]
    );

    return rows[0] || null;
}

// POST /module/add
async function addModule(data) {
    const {
        courseId,
        moduleName,
        description = null,
        plannedHours = 0,
        status = "upcoming",
    } = data;

    const courseID = Number(courseId);
    const hours = Number(plannedHours);

    if (!Number.isInteger(courseID) || courseID <= 0) {
        throw createError("A valid courseId is required.");
    }

    if (!moduleName || !String(moduleName).trim()) {
        throw createError("Module name is required.");
    }

    if (String(moduleName).trim().length > 150) {
        throw createError("Module name cannot exceed 150 characters.");
    }

    if (!Number.isFinite(hours) || hours < 0 || hours > 999999.99) {
        throw createError("Planned hours must be a valid non-negative number.");
    }

    const dbStatus = normalizeStatus(status);

    // Verify that the course exists
    const [courses] = await db.execute(
        "SELECT course_id FROM courses WHERE course_id = ?",
        [courseID]
    );

    if (courses.length === 0) {
        throw createError("Course not found.", 404);
    }

    const [result] = await db.execute(
        `INSERT INTO modules
            (course_id, module_name, description, planned_hours, status)
         VALUES (?, ?, ?, ?, ?)`,
        [
            courseID,
            String(moduleName).trim(),
            description,
            hours,
            dbStatus,
        ]
    );

    const module = await getModuleById(result.insertId);

    return formatModule(module);
}

// GET /module/course/:courseId
async function getModulesByCourse(courseId) {
    const courseID = validateModuleId(courseId);

    const [courses] = await db.execute(
        "SELECT course_id FROM courses WHERE course_id = ?",
        [courseID]
    );

    if (courses.length === 0) {
        throw createError("Course not found.", 404);
    }

    const [rows] = await db.execute(
        `SELECT module_id, course_id, module_name,
                description, planned_hours, status
         FROM modules
         WHERE course_id = ?
         ORDER BY module_id ASC`,
        [courseID]
    );

    return rows.map(formatModule);
}

// GET /module/:moduleId
async function getModule(moduleId) {
    const id = validateModuleId(moduleId);

    const module = await getModuleById(id);

    if (!module) {
        throw createError("Module not found.", 404);
    }

    return formatModule(module);
}

// PUT /module/:moduleId
async function updateModule(moduleId, data) {
    const id = validateModuleId(moduleId);

    const allowedFields = {
        moduleName: "module_name",
        description: "description",
        plannedHours: "planned_hours",
        status: "status",
    };

    const updates = [];
    const values = [];

    for (const [field, column] of Object.entries(allowedFields)) {
        if (data[field] === undefined) continue;

        let value = data[field];

        if (field === "moduleName") {
            if (!String(value).trim()) {
                throw createError("Module name cannot be empty.");
            }

            value = String(value).trim();

            if (value.length > 150) {
                throw createError("Module name cannot exceed 150 characters.");
            }
        }

        if (field === "plannedHours") {
            value = Number(value);

            if (!Number.isFinite(value) || value < 0 || value > 999999.99) {
                throw createError("Planned hours must be a valid non-negative number.");
            }
        }

        if (field === "status") {
            value = normalizeStatus(value);
        }

        updates.push(`${column} = ?`);
        values.push(value);
    }

    if (updates.length === 0) {
        throw createError("At least one field is required for update.");
    }

    const existingModule = await getModuleById(id);

    if (!existingModule) {
        throw createError("Module not found.", 404);
    }

    values.push(id);

    await db.execute(
        `UPDATE modules
         SET ${updates.join(", ")}
         WHERE module_id = ?`,
        values
    );

    const updatedModule = await getModuleById(id);

    return formatModule(updatedModule);
}

// DELETE /module/:moduleId
async function deleteModule(moduleId) {
    const id = validateModuleId(moduleId);

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // Lock the module row while checking dependencies
        const [modules] = await connection.execute(
            `SELECT module_id
             FROM modules
             WHERE module_id = ?
             FOR UPDATE`,
            [id]
        );

        if (modules.length === 0) {
            throw createError("Module not found.", 404);
        }

        // Check regular schedules
        const [schedules] = await connection.execute(
            `SELECT COUNT(*) AS total
             FROM schedules
             WHERE module_id = ?`,
            [id]
        );

        if (Number(schedules[0].total) > 0) {
            throw createError(
                "Cannot delete module because it is associated with existing schedules."
            );
        }

        // Check weekly schedules
        const [weeklySchedules] = await connection.execute(
            `SELECT COUNT(*) AS total
             FROM weekly_schedules
             WHERE module_id = ?`,
            [id]
        );

        if (Number(weeklySchedules[0].total) > 0) {
            throw createError(
                "Cannot delete module because it is associated with existing weekly plans."
            );
        }

        await connection.execute(
            "DELETE FROM modules WHERE module_id = ?",
            [id]
        );

        await connection.commit();

        return true;

    } catch (err) {
        await connection.rollback();
        throw err;

    } finally {
        connection.release();
    }
}

module.exports = {
    addModule,
    getModulesByCourse,
    getModule,
    updateModule,
    deleteModule,
};
