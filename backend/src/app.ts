import express from "express";
import cors from "cors";
import { config } from "./config";
import { tenantContext } from "./middleware/tenant";
import { authContext } from "./middleware/auth";
import { errorHandler } from "./middleware/error";
import authRouter from "./routes/auth";
import companyRouter from "./routes/company";
import employeesRouter from "./routes/employees";
import profileRouter from "./routes/profile";
import payrollRouter from "./routes/payroll";
import salaryStructuresRouter from "./routes/salary-structures";
import settingsRouter from "./routes/settings";
import attendanceRouter from "./routes/attendance";
import dashboardRouter from "./routes/dashboard";
import leaveRouter from "./routes/leave";
import statutoryRouter from "./routes/statutory";
import expensesRouter from "./routes/expenses";
import auditLogsRouter from "./routes/audit-logs";
import offerLettersRouter from "./routes/offer-letters";
import relievingLettersRouter from "./routes/relieving-letters";

export function createApp() {
  const app = express();

  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ extended: true, limit: "25mb" }));

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "2020-hrms-api", time: new Date().toISOString() });
  });

  // All business routes are tenant-scoped, then actor-scoped (soft auth)
  app.use("/api", tenantContext);
  app.use("/api", authContext);
  app.use("/api/auth", authRouter);
  app.use("/api/company", companyRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/employees", employeesRouter);
  app.use("/api/payroll", payrollRouter);
  app.use("/api/salary-structures", salaryStructuresRouter);
  app.use("/api/settings", settingsRouter);
  app.use("/api/attendance", attendanceRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/leave", leaveRouter);
  app.use("/api/statutory", statutoryRouter);
  app.use("/api/expenses", expensesRouter);
  app.use("/api/audit-logs", auditLogsRouter);
  app.use("/api/offer-letters", offerLettersRouter);
  app.use("/api/relieving-letters", relievingLettersRouter);

  // 404
  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use(errorHandler);

  return app;
}
