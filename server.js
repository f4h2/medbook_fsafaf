const express = require("express");
const path = require("path");
const { pool, waitForDatabase } = require("./src/db/pool");
const { migrate } = require("./src/db/migrate");
const { seed } = require("./src/db/seed");
const authRoutes = require("./src/routes/auth.routes");
const doctorRoutes = require("./src/routes/doctors.routes");
const appointmentRoutes = require("./src/routes/appointments.routes");
const waitingListRoutes = require("./src/routes/waitingList.routes");
const { startTimeoutSweeper } = require("./src/workers/timeoutSweeper");

const PORT = Number(process.env.PORT || 4300);

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", async (req, res, next) => {
  try {
    await pool.query("select 1");
    res.json({ ok: true, service: "medbook" });
  } catch (error) {
    next(error);
  }
});

app.use("/api", authRoutes);
app.use("/api", doctorRoutes);
app.use("/api", appointmentRoutes);
app.use("/api", waitingListRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Không tìm thấy API" });
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((error, req, res, _next) => {
  const status = error.statusCode || 500;
  if (status >= 500) console.error(error);
  const body = { error: error.message || "Lỗi máy chủ" };
  // Bổ sung (không thay thế) mã lỗi nghiệp vụ, ví dụ ALREADY_IN_WAITING_LIST (AC-01.3).
  if (status < 500 && error.errorCode) body.code = error.errorCode;
  res.status(status).json(body);
});

async function migrateAndSeed(options = {}) {
  await migrate();
  await seed(options);
}

async function start() {
  await waitForDatabase();
  await migrateAndSeed();
  app.listen(PORT, () => {
    console.log(`MedBook đang chạy tại http://localhost:${PORT}`);
  });
  startTimeoutSweeper();
}

if (require.main === module) {
  start().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { app, pool, migrateAndSeed, waitForDatabase };
