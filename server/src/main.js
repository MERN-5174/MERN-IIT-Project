
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");

// const usersRouter = require("./users");
const coursesRouter = require("./routes/courseManagement");
// const modulesRouter = require("./modules");
const schedulesRouter = require("./routes/schedules");
const staffRouter = require("./routes/staff.routes");

const { error } = require("./utils/utils");

const app = express();

// Middleware
app.use(express.json());

// Test API
app.get("/test", (req, res) => {
  res.json({
    status: "success",
    message: "Server started successfully"
  });
});

// Existing routes
// app.use(usersRouter);
app.use("/course",coursesRouter);
// app.use(modulesRouter);
app.use(schedulesRouter);
// app.use(logsRouter);
// app.use(dashboardRouter);

// Staff Management routes
app.use("/staff", staffRouter);

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error("ERROR:", err);

  const status = err.status || 500;

  res.status(status).json(
    error(
      status === 500
        ? "Internal Server Error"
        : err.message
    )
  );
});

// Start server
const port = Number(process.env.CMSPORT || 4444);

app.listen(port, () => {
  console.log("Server Started at", port);
});
