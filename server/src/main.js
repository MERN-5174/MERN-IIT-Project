
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");

const authRouter = require("./routes/authRouter");
const coursesRouter = require("./routes/courseManagement");
const schedulesRouter = require("./routes/schedules");
const logsRouter = require("./routes/teachingLogs");
const staffRouter = require("./routes/staff");
const moduleRoutes = require("./routes/moduleRoutes");
const dashboardRouter = require("./routes/dashboard")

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
app.use("/auth", authRouter);
app.use("/course",coursesRouter);
app.use("/schedule",schedulesRouter);
app.use("/logs",logsRouter);
app.use("/staff", staffRouter);
app.use("/module", moduleRoutes);
app.use("/dashboard",dashboardRouter);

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

const port = Number(process.env.CMSPORT || 4444);

app.listen(port, () => {
  console.log("Server Started at", port);
});
