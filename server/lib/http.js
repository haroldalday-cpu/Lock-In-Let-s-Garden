// Small helpers shared by all routes.

/** Throw one of these from a route to send a 4xx response with a message. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function parseId(raw, name = 'id') {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) {
    throw new HttpError(400, `${name} must be a positive whole number`);
  }
  return id;
}

/** The Postgres error code (e.g. '23505'), whether or not Drizzle wrapped the error. */
export function pgCode(err) {
  return err?.cause?.code ?? err?.code;
}

export const PG_UNIQUE_VIOLATION = '23505';
export const PG_FOREIGN_KEY_VIOLATION = '23503';
// Deleting a row that an ON DELETE RESTRICT foreign key still points to.
export const PG_RESTRICT_VIOLATION = '23001';

/** 404 for unknown /api routes, as JSON instead of Express's HTML page. */
export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// Express recognises error handlers by their 4 parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  // Errors from Express's own middleware, e.g. malformed JSON bodies (400).
  if (err.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
