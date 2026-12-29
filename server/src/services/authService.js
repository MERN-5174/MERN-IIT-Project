
const db = require("../db/dbCon");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { apiError } = require("../utils/utils");

// Validate email
function emailValue(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw apiError(400, "Email is required");
  }

  const email = value.trim().toLowerCase();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw apiError(400, "Please provide a valid email address");
  }

  return email;
}

// Validate password
function passwordValue(value) {
  if (typeof value !== "string" || !value) {
    throw apiError(400, "Password is required");
  }

  return value;
}

// Normalize login request
function normalizeLogin(body = {}) {
  return {
    email: emailValue(body.email),
    password: passwordValue(body.password),
  };
}

// Find user by email
async function getUserByEmail(email) {
  const [rows] = await db.execute(
    `SELECT
      user_id,
      name,
      email,
      password_hash,
      role,
      status
    FROM users
    WHERE email = ?
    LIMIT 1`,
    [email],
  );

  return rows.length ? rows[0] : null;
}

// Verify user password
async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

// Generate JWT token
function generateToken(user) {
  if (!process.env.JWT_SECRET) {
    throw apiError(500, "Authentication configuration error");
  }

  return jwt.sign(
    {
      id: user.user_id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    },
  );
}

// Authenticate user
async function loginUser(body = {}) {
  const credentials = normalizeLogin(body);

  const user = await getUserByEmail(credentials.email);

  // Do not reveal whether an email exists
  if (!user) {
    throw apiError(401, "Invalid email or password");
  }

  // Only active accounts can log in
  if (String(user.status).toLowerCase() !== "active") {
    throw apiError(403, "Your account is inactive. Please contact the administrator");
  }

  // Only Admin and Staff can access this login API
  const role = String(user.role).toLowerCase();

  if (!["admin", "staff"].includes(role)) {
    throw apiError(403, "You are not authorized to access this application");
  }

  // Verify password
  const isPasswordValid = await verifyPassword(
    credentials.password,
    user.password_hash,
  );

  if (!isPasswordValid) {
    throw apiError(401, "Invalid email or password");
  }

  // Generate JWT
  const token = generateToken(user);

  return {
    user: {
      userId: user.user_id,
      name: user.name,
      email: user.email,
      role,
    },
    token,
  };
}

module.exports = {
  emailValue,
  passwordValue,
  normalizeLogin,
  getUserByEmail,
  verifyPassword,
  generateToken,
  loginUser,
};
