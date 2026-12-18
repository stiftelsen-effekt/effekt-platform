import type { Express, RequestHandler } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { createContext } from "./context";
import { passMultipartBodyToTrpc, TRPC_MAX_BODY_SIZE } from "./reportsMultipart";
import { appRouter } from "./router";

/**
 * The public widget and gift card mutations (widget.registerDonation, giftcard.register etc.) create
 * donors, agreements and payments without a login, so the per-IP rate limit has to count each one.
 * A batch request (`/trpc/a,b?batch=1`) would run many procedures in one counted request, so a
 * batch that includes one of them is refused. The website's widget client never batches.
 */
export const publicMutations = new Set(
  Object.entries(appRouter._def.procedures as unknown as Record<string, { _def: { type: string } }>)
    .filter(
      ([path, procedure]) =>
        // giftcard.register creates a donor and a donation like widget.registerDonation
        (path.startsWith("widget.") || path.startsWith("giftcard.")) &&
        procedure._def.type === "mutation",
    )
    .map(([path]) => path),
);

/**
 * Public reads that answer with a shared cache header (`Cache-Control: public`) and to any origin
 * (CORS `*`): site.impactCosts, which all three websites' intervention widgets call. In a batch the
 * header would also cover the other calls' answers, a donor's data among them, so a batch that
 * includes one is refused too.
 */
export const publicCachedReads = new Set(["site.impactCosts"]);

const refuse = (res: Parameters<RequestHandler>[1], message: string) =>
  res.status(400).json({
    error: { message, code: -32600, data: { code: "BAD_REQUEST", httpStatus: 400 } },
  });

const procedureName = /^\w+(\.\w+)*$/;

/**
 * The procedure names in a request path below /trpc: `/a.b` is one call, `/a.b,c.d` a batch. Null
 * when the path has any other form (another `/`, an empty name, characters no procedure name has,
 * invalid URL encoding).
 *
 * tRPC's Express adapter is more lenient: it drops a trailing `/` and takes the last segment, so
 * `/x/a.b/` would run a.b. The guards below decide by procedure name, so they have to read the path
 * exactly as tRPC does. That holds for paths in this form (tRPC also decodes once and splits on
 * `,`); every other path is refused by rejectNonCanonicalPaths before the guards and tRPC see it.
 * The tRPC clients only build paths in this form.
 */
export const proceduresOfPath = (path: string): string[] | null => {
  if (!path.startsWith("/")) return null;
  let names: string[];
  try {
    names = decodeURIComponent(path.slice(1)).split(",");
  } catch {
    return null;
  }
  return names.every((name) => procedureName.test(name)) ? names : null;
};

/** Refuses the request paths that proceduresOfPath doesn't read. Mounted before the guards. */
export const rejectNonCanonicalPaths: RequestHandler = (req, res, next) => {
  if (!proceduresOfPath(req.path)) {
    refuse(res, "Invalid tRPC path");
    return;
  }
  next();
};

export const rejectBatchedWidgetMutations: RequestHandler = (req, res, next) => {
  const paths = proceduresOfPath(req.path) ?? [];
  if (paths.length > 1 && paths.some((path) => publicMutations.has(path))) {
    refuse(res, "Widget mutations cannot be batched");
    return;
  }
  if (paths.length > 1 && paths.some((path) => publicCachedReads.has(path))) {
    refuse(res, `${paths.find((path) => publicCachedReads.has(path))} cannot be batched`);
    return;
  }
  next();
};

/**
 * Whether a request path (`/trpc/site.impactCosts`) is a single call of a public cached read. Those
 * answer to any origin (CORS `*`, server.ts), like the legacy impact API: the Danish and Swedish
 * sites and their previews call site.impactCosts on the Norwegian API. No credentials are sent.
 */
export const isPublicCachedRead = (path: string) => {
  if (!path.startsWith("/trpc/")) return false;
  const paths = proceduresOfPath(path.slice(5)) ?? [];
  return paths.length === 1 && publicCachedReads.has(paths[0]);
};

/**
 * Runs the limiter for single (unbatched) calls of the public widget mutations. A batch that
 * includes one never gets here (rejectBatchedWidgetMutations).
 */
const limitPublicMutations =
  (limiter: RequestHandler): RequestHandler =>
  (req, res, next) => {
    const paths = proceduresOfPath(req.path) ?? [];
    if (req.method === "POST" && paths.length === 1 && publicMutations.has(paths[0])) {
      return limiter(req, res, next);
    }
    next();
  };

/**
 * @param options.publicMutationLimiter Per-IP limiter for the public widget mutations
 *   (server.ts passes the one it also uses for the public REST donation routes)
 */
export const mountTrpc = (
  app: Express,
  options: { publicMutationLimiter?: RequestHandler } = {},
) => {
  // tRPC doesn't answer CORS preflights; the CORS headers are set by the global middleware
  app.options("/trpc/*splat", (req, res) => {
    res.sendStatus(204);
  });

  app.use(
    "/trpc",
    rejectNonCanonicalPaths,
    rejectBatchedWidgetMutations,
    ...(options.publicMutationLimiter ? [limitPublicMutations(options.publicMutationLimiter)] : []),
    passMultipartBodyToTrpc,
    createExpressMiddleware({
      router: appRouter,
      createContext,
      maxBodySize: TRPC_MAX_BODY_SIZE,
      onError: ({ error, path }) => {
        if (error.code === "INTERNAL_SERVER_ERROR") console.error("tRPC %s:", path, error);
      },
    }),
  );
};
