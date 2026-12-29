
const express = require("express");

const { success } = require("../utils/utils");

const {
  loginUser,
} = require("../services/authService");

const router = express.Router();

// Admin and Staff Login
router.post("/auth/login", async (req, res, next) => {
  try {
    const result = await loginUser(req.body);

    res.json(
      success(
        result,
        "Login successful",
      ),
    );
  } catch (err) {
    next(err);
  }
});

module.exports = router;
