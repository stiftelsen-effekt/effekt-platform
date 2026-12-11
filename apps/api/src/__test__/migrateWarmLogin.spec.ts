import { describe, expect, it, vi } from "vitest";

// prisma/warm-login.mjs runs in the migrate jobs before `prisma migrate deploy` (docs/deploy.md)
const load = async () =>
  (await import("../../prisma/warm-login.mjs")) as {
    warmLogin: (target: object, deps: object) => Promise<string>;
  };

const denied = () =>
  Object.assign(new Error("Access denied for user"), { code: "ER_ACCESS_DENIED_ERROR" });

const connection = () => ({
  query: vi.fn().mockResolvedValue([]),
  end: vi.fn().mockResolvedValue(undefined),
});

const target = {
  user: "migrate",
  password: "s3cret-xyz",
  socket: "/cloudsql/p:r:i",
  host: "",
  port: 3306,
};

describe("warmLogin before prisma migrate deploy", () => {
  it("signs in with the RSA exchange first, over the socket as a stream", async () => {
    const { warmLogin } = await load();
    const conn = connection();
    const createConnection = vi.fn().mockResolvedValue(conn);
    const netConnect = vi.fn().mockReturnValue("socket-stream");

    const way = await warmLogin(target, { createConnection, netConnect, log: () => {} });

    expect(way).toBe("rsa");
    expect(createConnection).toHaveBeenCalledTimes(1);
    const options = createConnection.mock.calls[0][0];
    expect(options.socketPath).toBeUndefined();
    expect(options.stream()).toBe("socket-stream");
    expect(netConnect).toHaveBeenCalledWith("/cloudsql/p:r:i");
    expect(conn.query).toHaveBeenCalledWith("SELECT 1");
    expect(conn.end).toHaveBeenCalled();
  });

  it("falls back to clear text over the /cloudsql socket when the RSA login is denied", async () => {
    const { warmLogin } = await load();
    const createConnection = vi
      .fn()
      .mockRejectedValueOnce(denied())
      .mockResolvedValueOnce(connection());

    const way = await warmLogin(target, { createConnection, netConnect: vi.fn(), log: () => {} });

    expect(way).toBe("cleartext-socket");
    expect(createConnection.mock.calls[1][0]).toMatchObject({
      user: "migrate",
      password: "s3cret-xyz",
      socketPath: "/cloudsql/p:r:i",
    });
  });

  it("never sends the password in clear text over TCP", async () => {
    const { warmLogin } = await load();
    const createConnection = vi.fn().mockRejectedValue(denied());

    await expect(
      warmLogin(
        { ...target, socket: null, host: "db.example", port: 3307 },
        { createConnection, netConnect: vi.fn(), log: () => {} },
      ),
    ).rejects.toThrow(/rsa → ER_ACCESS_DENIED_ERROR/);
    expect(createConnection).toHaveBeenCalledTimes(1);
  });

  it("fails before Prisma, naming every way it tried, when the password is wrong", async () => {
    const { warmLogin } = await load();
    const createConnection = vi.fn().mockRejectedValue(denied());

    const error = await warmLogin(target, {
      createConnection,
      netConnect: vi.fn(),
      log: () => {},
    }).catch((e: Error) => e);

    expect(String(error)).toContain("rsa → ER_ACCESS_DENIED_ERROR");
    expect(String(error)).toContain("cleartext-socket → ER_ACCESS_DENIED_ERROR");
    expect(String(error)).not.toContain("s3cret-xyz");
  });

  it("closes the connection even when the check query fails", async () => {
    const { warmLogin } = await load();
    const bad = {
      query: vi.fn().mockRejectedValue(new Error("boom")),
      end: vi.fn().mockResolvedValue(undefined),
    };
    const createConnection = vi.fn().mockResolvedValueOnce(bad).mockResolvedValueOnce(connection());

    await expect(
      warmLogin(target, { createConnection, netConnect: vi.fn(), log: () => {} }),
    ).resolves.toBe("cleartext-socket");
    expect(bad.end).toHaveBeenCalled();
  });
});
