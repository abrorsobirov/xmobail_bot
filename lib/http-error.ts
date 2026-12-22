export class HttpError extends Error { constructor(public status: number, public code: string) { super(code); } }
export function need(ok: unknown, code = "invalid"): asserts ok { if (!ok) throw new HttpError(400, code); }
