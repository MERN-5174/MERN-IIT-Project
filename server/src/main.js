const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
// const usersRouter = require("./users");
const coursesRouter = require("./routes/courseManagement");
// const modulesRouter = require("./modules");
const schedulesRouter = require("./routes/schedules");
// const logsRouter = require("./logs");
// const dashboardRouter = require("./dashboard");
const { error } = require("./utils/utils");

const app = express();

app.use(express.json());

app.get("/test", (req, res) => {
  res.json({ status: "success", message: "Server started successfully" });
});

// app.use(usersRouter);
app.use("/course",coursesRouter);
// app.use(modulesRouter);
app.use(schedulesRouter);
// app.use(logsRouter);
// app.use(dashboardRouter);

app.use((err, req, res, next) => {
  console.error("ERROR:", err);
  const status = err.status || 500;
  res.status(status).json(error(status === 500 ? "Internal Server Error" : err.message));
});

const port = Number(process.env.CMSPORT || 4444);

app.listen(port, () => {
  console.log("Server Started at", port);
});

