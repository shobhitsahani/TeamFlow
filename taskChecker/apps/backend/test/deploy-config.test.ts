import { describe, expect, it } from "bun:test";
import { loadConfig } from "../src/config.js";
import { pgSslOption } from "../src/db/ssl.js";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  try {
    fn();
  } finally {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

const STRONG_SECRET = "k7F3q9Zm2vX8pL4nQ6wE1rT5yU0iOaSdFgHjK";

describe("deployment config helpers", () => {
  it("falls back migrateDatabaseUrl to DATABASE_URL when DATABASE_MIGRATE_URL is unset", () => {
    withEnv(
      {
        NODE_ENV: "production",
        JWT_SECRET: STRONG_SECRET,
        ALLOW_AUTH_FALLBACK: undefined,
        DATABASE_URL: "postgres://user:pass@dpg-123-a:5432/teamflow",
        DATABASE_URL_4: undefined,
        DATABASE_MIGRATE_URL: undefined,
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.databaseUrl).toBe("postgres://user:pass@dpg-123-a:5432/teamflow");
        expect(cfg.migrateDatabaseUrl).toBe("postgres://user:pass@dpg-123-a:5432/teamflow");
      },
    );
  });

  it("falls back migrateDatabaseUrl to DATABASE_URL when DATABASE_MIGRATE_URL is placeholder", () => {
    withEnv(
      {
        NODE_ENV: "production",
        JWT_SECRET: STRONG_SECRET,
        ALLOW_AUTH_FALLBACK: undefined,
        DATABASE_URL: "postgres://user:pass@dpg-123-a:5432/teamflow",
        DATABASE_URL_4: undefined,
        DATABASE_MIGRATE_URL: "process.env.DATABASE_URL_4",
      },
      () => {
        expect(loadConfig().migrateDatabaseUrl).toBe("postgres://user:pass@dpg-123-a:5432/teamflow");
      },
    );
  });

  it("keeps explicit DATABASE_MIGRATE_URL and local dev fallback separate", () => {
    withEnv(
      {
        NODE_ENV: "development",
        DATABASE_URL: "postgres://teamflow:teamflow@localhost:5432/teamflow",
        DATABASE_MIGRATE_URL: "postgres://postgres:postgres@localhost:5432/teamflow",
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.databaseUrl).toBe("postgres://teamflow:teamflow@localhost:5432/teamflow");
        expect(cfg.migrateDatabaseUrl).toBe("postgres://postgres:postgres@localhost:5432/teamflow");
      },
    );

    withEnv(
      {
        NODE_ENV: "development",
        DATABASE_URL: undefined,
        DATABASE_URL_4: undefined,
        DATABASE_MIGRATE_URL: undefined,
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.databaseUrl).toBe("postgres://teamflow:teamflow@localhost:5432/teamflow");
        expect(cfg.migrateDatabaseUrl).toBe("postgres://postgres:postgres@localhost:5432/teamflow");
      },
    );
  });

  it("sets production vs dev worker tuning defaults and honors overrides", () => {
    withEnv(
      {
        NODE_ENV: "production",
        JWT_SECRET: STRONG_SECRET,
        ALLOW_AUTH_FALLBACK: undefined,
        WORKER_DRAIN_DELAY_SEC: undefined,
        WORKER_STALLED_INTERVAL_MS: undefined,
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.workerDrainDelaySec).toBe(30);
        expect(cfg.workerStalledIntervalMs).toBe(120_000);
      },
    );

    withEnv(
      {
        NODE_ENV: "development",
        WORKER_DRAIN_DELAY_SEC: undefined,
        WORKER_STALLED_INTERVAL_MS: undefined,
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.workerDrainDelaySec).toBe(5);
        expect(cfg.workerStalledIntervalMs).toBe(30_000);
      },
    );

    withEnv(
      {
        NODE_ENV: "production",
        JWT_SECRET: STRONG_SECRET,
        ALLOW_AUTH_FALLBACK: undefined,
        WORKER_DRAIN_DELAY_SEC: "60",
        WORKER_STALLED_INTERVAL_MS: "240000",
      },
      () => {
        const cfg = loadConfig();
        expect(cfg.workerDrainDelaySec).toBe(60);
        expect(cfg.workerStalledIntervalMs).toBe(240_000);
      },
    );
  });

  it("pgSslOption returns undefined when URL sets sslmode or ssl, otherwise prefer", () => {
    expect(pgSslOption("postgres://u:p@host:5432/db")).toBe("prefer");
    expect(pgSslOption("postgres://u:p@host:5432/db?application_name=api")).toBe("prefer");
    expect(pgSslOption("postgres://u:p@host:5432/db?sslmode=require")).toBeUndefined();
    expect(pgSslOption("postgres://u:p@host:5432/db?foo=1&sslmode=disable")).toBeUndefined();
    expect(pgSslOption("postgres://u:p@host:5432/db?ssl=true")).toBeUndefined();
  });
});
