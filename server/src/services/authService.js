const express = require("express");
const bcrypt = require("bcryptjs")
const db = require("../db/dbCon")
const jwt = require("jsonwebtoken")

async function loginUser(body) {
  const { email, password } = body || {};
  if (!email || !password)
    return res.status(400).json(error("Email and password are required"));
  if (!process.env.JWT_SECRET)
    return res.status(500).json(error("JWT_SECRET is not configured"));

  const [rows] = await db.execute(
    "SELECT * FROM users WHERE email = ? LIMIT 1",
    [email],
  );
  const user = rows[0];
  if (!user || user.status !== "active") {
    return res.status(401).json(error("Invalid email or password"));
  }

  const storedPassword = String(user.password || "");
  const isHash = /^\$2[aby]\$/.test(storedPassword);
  const passwordMatches = isHash
    ? await bcrypt.compare(password, storedPassword)
    : password === storedPassword;

  if (!passwordMatches)
    return res.status(401).json(error("Invalid email or password"));

  if (!isHash) {
    const passwordHash = await bcrypt.hash(password, 10);
    await db.execute("UPDATE users SET password = ? WHERE user_id = ?", [
      passwordHash,
      user.user_id,
    ]);
  }

  const token = jwt.sign(
    { id: user.user_id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "8h" },
  );

  return {
    userId: user.user_id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: token
  };
}

module.exports = { loginUser };
