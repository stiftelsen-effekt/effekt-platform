// Entry point of the Cloud Run migrate jobs (effektapi-db-migrate, geeffektivt-db-migrate), set
// by cloud.deploy.yaml: `node prisma/migrate-deploy.mjs` runs `prisma migrate deploy` after one
// mysql2 login that fills MySQL's caching_sha2_password cache.
//
// Why: after Cloud SQL restarts (maintenance), the first login of a caching_sha2_password user
// needs the full exchange, and Prisma's migrate engine fails it over the /cloudsql socket with
// P1000 "Authentication failed" even with the right password (Norway, 2026-11-04 to 11-10, and
// again after the 2026-12-02 maintenance; docs/deploy.md). warm-login.mjs signs in once with
// mysql2, which can do that exchange; once it has succeeded, the server has the password cached
// and Prisma gets in.
import { spawnSync } from "node:child_process";
import net from "node:net";
import mysql from "mysql2/promise";
import { warmLogin } from "./warm-login.mjs";

const raw = process.env.DB_URL;
if (!raw) throw new Error("DB_URL is not set");
const url = new URL(raw);

await warmLogin(
  {
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    socket: url.searchParams.get("socket"),
    host: url.hostname,
    port: Number(url.port) || 3306,
  },
  { createConnection: mysql.createConnection, netConnect: net.connect },
);
console.log("Running prisma migrate deploy");

const { status, error } = spawnSync("./node_modules/.bin/prisma", ["migrate", "deploy"], {
  stdio: "inherit",
});
if (error) throw error;
process.exit(status ?? 1);
