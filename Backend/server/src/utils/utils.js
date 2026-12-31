function success(data, message) {
  return message ? { status: "success", message, data } : { status: "success", data };
}

function error(message) {
  return { status: "error", message };
}

function apiError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json(error("You do not have permission to perform this action"));
    }
    next();
  };
}

function toDbStatus(status, kind) {
  const values = {
    upcoming: "planned",
    planned: "planned",
    ongoing: "active",
    active: "active",
    completed: "completed",
  };
  if (kind === "course") values.archived = "archived";
  const value = values[String(status || "").toLowerCase()];
  if (!value) throw apiError(400, `Invalid ${kind} status`);
  return value;
}

function toApiStatus(status) {
  if (status === "planned") return "upcoming";
  if (status === "active") return "ongoing";
  return status;
}

module.exports = { success, error, apiError, requireRole, toDbStatus, toApiStatus };

