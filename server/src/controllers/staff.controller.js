const db = require("../db/dbCon");
const bcrypt = require("bcryptjs");
const { success, error, apiError } = require("../utils/utils");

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
  if (typeof value !== "string") throw apiError(400, `${field} must be a string`);
  const cleaned = value.trim();
  if (required && !cleaned) throw apiError(400, `${field} is required`);
  if (cleaned.length > maxLength) throw apiError(400, `${field} must not exceed ${maxLength} characters`);
  return cleaned || null;
}

function validateEmail(value) {
  const email = validateText(value, "Email", 100, true).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw apiError(400, "Please provide a valid email address");
  return email;
}

function handleDatabaseError(err, next) {
  if (err && err.code === "ER_DUP_ENTRY") {
    return next(apiError(409, "A user with this email already exists"));
  }
  return next(err);
}

async function addStaff(req, res, next) {
  try {
    const name = validateText(req.body.name, "Name", 100, true);
    const email = validateEmail(req.body.email);
    const password = validateText(req.body.password, "Password", 255, true);
    if (password.length < 8) throw apiError(400, "Password must contain at least 8 characters");
    const phone = validateText(req.body.phone, "Phone", 15);
    const designation = validateText(req.body.designation, "Designation", 100);
    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await db.execute(
      "INSERT INTO users (name, email, password, phone, designation, role, status) VALUES (?, ?, ?, ?, ?, 'staff', 'active')",
      [name, email, hashedPassword, phone, designation],
    );

    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS} FROM users WHERE user_id = ? AND role = 'staff'`,
      [result.insertId],
    );
    res.status(201).json(success(rows[0], "Staff created successfully"));
  } catch (err) {
    handleDatabaseError(err, next);
  }
}

async function getAllStaff(req, res, next) {
  try {
    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS} FROM users WHERE role = 'staff' ORDER BY user_id DESC`,
    );
    res.json(success(rows, "Staff list fetched successfully"));
  } catch (err) {
    next(err);
  }
}

async function getStaffById(req, res, next) {
  try {
    const staffId = parseStaffId(req.params.staffId);
    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS} FROM users WHERE user_id = ? AND role = 'staff'`,
      [staffId],
    );
    if (!rows.length) return res.status(404).json(error("Staff member not found"));
    res.json(success(rows[0], "Staff details fetched successfully"));
  } catch (err) {
    next(err);
  }
}

async function updateStaff(req, res, next) {
  try {
    const staffId = parseStaffId(req.params.staffId);
    const name = validateText(req.body.name, "Name", 100, true);
    const email = validateEmail(req.body.email);
    const phone = validateText(req.body.phone, "Phone", 15);
    const designation = validateText(req.body.designation, "Designation", 100);

    const [existing] = await db.execute(
      "SELECT user_id FROM users WHERE user_id = ? AND role = 'staff'",
      [staffId],
    );
    if (!existing.length) return res.status(404).json(error("Staff member not found"));

    await db.execute(
      "UPDATE users SET name = ?, email = ?, phone = ?, designation = ? WHERE user_id = ? AND role = 'staff'",
      [name, email, phone, designation, staffId],
    );
    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS} FROM users WHERE user_id = ? AND role = 'staff'`,
      [staffId],
    );
    res.json(success(rows[0], "Staff updated successfully"));
  } catch (err) {
    handleDatabaseError(err, next);
  }
}

async function changeStaffStatus(req, res, next, status, message) {
  try {
    const staffId = parseStaffId(req.params.staffId);
    const [result] = await db.execute(
      "UPDATE users SET status = ? WHERE user_id = ? AND role = 'staff'",
      [status, staffId],
    );
    if (!result.affectedRows) return res.status(404).json(error("Staff member not found"));
    const [rows] = await db.execute(
      `SELECT ${STAFF_FIELDS} FROM users WHERE user_id = ? AND role = 'staff'`,
      [staffId],
    );
    res.json(success(rows[0], message));
  } catch (err) {
    next(err);
  }
}

function deactivateStaff(req, res, next) {
  return changeStaffStatus(req, res, next, "inactive", "Staff deactivated successfully");
}

function activateStaff(req, res, next) {
  return changeStaffStatus(req, res, next, "active", "Staff reactivated successfully");
}

module.exports = {
  addStaff,
  getAllStaff,
  getStaffById,
  updateStaff,
  deactivateStaff,
  activateStaff,
};
