export class BridgeError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = 'BridgeError';
    this.code = code;
    this.status = options.status || 400;
    this.detail = options.detail;
  }
}

export function badRequest(message, detail) {
  return new BridgeError('BAD_REQUEST', message, { detail });
}

export function forbidden(message) {
  return new BridgeError('FORBIDDEN', message, { status: 403 });
}

export function notFound(message) {
  return new BridgeError('NOT_FOUND', message, { status: 404 });
}

export function toolError(code, message, detail) {
  return new BridgeError(code || 'TOOL_ERROR', message, { detail });
}

export function serializeError(error) {
  if (error instanceof BridgeError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.detail === undefined ? {} : { detail: error.detail }),
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    message: error?.message || String(error),
  };
}
