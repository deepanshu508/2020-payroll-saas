import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";

export interface Actor {
  name: string;
  role: string;
  id: string | null;
  email: string | null;
}

// Soft authentication: decodes the JWT when present and attaches the actor to
// the request. Falls back to a demo actor so the live demo keeps working even
// without an explicit token. Audit logs always have a concrete actor.
export function authContext(req: Request, _res: Response, next: NextFunction) {
  const header = req.header("Authorization");
  let actor: Actor = {
    name: "Rajeev Sharma",
    role: "HR_ADMIN",
    id: null,
    email: "Salaryslips@2020technologies.in",
  };

  if (header && header.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), config.jwtSecret) as any;
      actor = {
        name: payload.name ?? "Rajeev Sharma",
        role: payload.role ?? "HR_ADMIN",
        id: payload.sub ?? null,
        email: payload.email ?? null,
      };
    } catch {
      // invalid / expired token — fall back to demo actor
    }
  }

  (req as any).actor = actor;
  next();
}
