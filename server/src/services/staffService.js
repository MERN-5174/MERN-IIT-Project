const db = require("../db/dbCon");
const bcrypt = require("bcryptjs");
const { apiError } = require("../utils/utils");

const STAFF_FIELDS = `
  user_id AS staffId,
  name,
  email,
  phone,
  designation,
  role,
  status,
  created_at AS createdAt
`;

function parseStaffId(value) {
  const staffId = Number(value);

  if (!Number.isSafeInteger(staffId) || staffId <= 0) {
    throw apiError(400, "Invalid staff ID");
  }

  return staffId;
}

function validateText(value, field, maxLength, required = false) {
  if (value === undefined || value === null) {
    if (required) throw apiError(400, `${field} is required`);
    return null;
  }

  if (typeof value !== "string") {
    throw apiError(400, `${field} must be a string`);
  }

  const cleaned = value.trim();

  if (required && !cleaned) {
    throw apiError(400, `${field} is required`);
  }

  if (cleaned.length > maxLength) {
    throw apiError(400, `${field} must not exceed ${maxLength} characters`);
  }

  return cleaned || null;
}

function validateEmail(value) {
  const email = validateText(value, "Email", 100, true).toLowerCase();

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw apiError(400, "Please provide a valid email address");
  }

  return email;
}

function handleDatabaseError(err) {
  if (err && err.code === "ER_DUP_ENTRY") {
    throw apiError(409, "A user with this email already exists");
  }

  throw err;
}

// 1. Add staff
async function addStaff(body = {}) {
  const name = validateText(body.name, "Name", 100, true);
  const email = validateEmail(body.email);
  const password = validateText(body.password, "Password", 255, true);

  if (password.length < 8) {
    throw apiError(400, "Password must contain at least 8 characters");
  }

  const phone = validateText(body.phone, "Phone", 15);
  const designation = validateText(body.designation, "Designation", 100);

  const hashedPassword = await bcrypt.hash(password, 10);

  try {
    const [result] = await db.execute(
      `INSERT INTO users
       (name, email, password, phone, designation, role, status)
       VALUES (?, ?, ?, ?, ?, 'staff', 'active')`,
      [name, email, hashedPassword, phone, designation]
    );

    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS}
       FROM users
       WHERE user_id = ? AND role = 'staff'`,
      [result.insertId]
    );

    return rows[0];
  } catch (err) {
    handleDatabaseError(err);
  }
}

// 2. Get all staff
async function getAllStaff() {
  const [rows] = await db.execute(
    `SELECT ${STAFF_FIELDS}
     FROM users
     WHERE role = 'staff'
     ORDER BY user_id DESC`
  );

  return rows;
}

// 3. Get staff by ID
async function getStaffById(value) {
  const staffId = parseStaffId(value);

  const [rows] = await db.execute(
    `SELECT ${STAFF_FIELDS}
     FROM users
     WHERE user_id = ? AND role = 'staff'`,
    [staffId]
  );

  if (!rows.length) {
    throw apiError(404, "Staff member not found");
  }

  return rows[0];
}

// 4. Update staff
async function updateStaff(value, body = {}) {
  const staffId = parseStaffId(value);

  const name = validateText(body.name, "Name", 100, true);
  const email = validateEmail(body.email);
  const phone = validateText(body.phone, "Phone", 15);
  const designation = validateText(body.designation, "Designation", 100);

  const [existing] = await db.execute(
    "SELECT user_id FROM users WHERE user_id = ? AND role = 'staff'",
    [staffId]
  );

  if (!existing.length) {
    throw apiError(404, "Staff member not found");
  }

  try {
    await db.execute(
      `UPDATE users
       SET name = ?, email = ?, phone = ?, designation = ?
       WHERE user_id = ? AND role = 'staff'`,
      [name, email, phone, designation, staffId]
    );

    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS}
       FROM users
       WHERE user_id = ? AND role = 'staff'`,
      [staffId]
    );

    return rows[0];
  } catch (err) {
    handleDatabaseError(err);
  }
}

// 5 and 6. Activate / deactivate staff
async function changeStaffStatus(value, status) {
  const staffId = parseStaffId(value);

  const [result] = await db.execute(
    `UPDATE users
     SET status = ?
     WHERE user_id = ? AND role = 'staff'`,
    [status, staffId]
  );

  if (!result.affectedRows) {
    throw apiError(404, "Staff member not found");
  }

  const [rows] = await db.execute(
    `SELECT ${STAFF_FIELDS}
     FROM users
     WHERE user_id = ? AND role = 'staff'`,
    [staffId]
  );

  return rows[0];
}

async function deactivateStaff(value) {
  return changeStaffStatus(value, "inactive");
}

async function activateStaff(value) {
  return changeStaffStatus(value, "active");
}

module.exports = {
  addStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deactivateStaff,
  activateStaff
};