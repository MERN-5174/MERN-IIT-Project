
const jwt = require("jsonwebtoken");
const { error } = require("../utils/utils");

function authenticate(req, res, next) {
  const authorization = req.headers.authorization || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json(error("A Bearer token is required"));
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json(error("Invalid or expired token"));
  }
}

module.exports = { authenticate };
