import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "./config.js";

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** HTTP Basic auth on the operator pages when ADMIN_PASSWORD is set. Any user name works; only the password is checked. */
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!config.adminPassword) return next();
  const header = req.header("authorization") ?? "";
  const [scheme, encoded] = header.split(" ");
  if (scheme === "Basic" && encoded) {
    const decoded = Buffer.from(encoded, "base64").toString("utf8");
    const password = decoded.slice(decoded.indexOf(":") + 1);
    if (same(password, config.adminPassword)) return next();
  }
  res.set("WWW-Authenticate", 'Basic realm="OnTetri operator", charset="UTF-8"').status(401).send("Password required");
}
