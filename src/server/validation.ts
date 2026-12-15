/** Only these messages are safe to return to a client. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Input = Record<string, unknown>;

export function object(value: unknown): Input {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, "Expected a JSON object.");
  }
  return value as Input;
}

export function text(value: unknown, field: string, max: number): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > max ||
    /[\u0000-\u001f\u007f]/u.test(value)
  ) {
    throw new ApiError(
      400,
      `Enter a valid ${field} (up to ${max} characters).`,
    );
  }
  return value.trim();
}

export function boolean(value: unknown): boolean {
  if (typeof value !== "boolean")
    throw new ApiError(400, "Expected true or false.");
  return value;
}

export function emailAddress(value: unknown): string {
  const email = text(value, "email address", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "Enter a valid email address.");
  }
  return email;
}

export function password(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || value.length > 256) {
    throw new ApiError(400, "Use a password between 8 and 256 characters.");
  }
  return value;
}

export function id(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new ApiError(400, "Invalid ID.");
  }
  return value;
}
