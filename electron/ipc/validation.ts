export type IpcResult<T> =
  | { success: true; data: T }
  | { success: false; error: string };

export const ALLOWED_ICONS = new Set([
  'Code2',
  'Server',
  'GraduationCap',
  'Sigma',
  'BookOpen',
  'Brain',
  'Cpu',
  'Database',
  'FlaskConical',
  'Globe',
  'Layers',
  'Calculator',
  'Terminal',
  'FileCode',
  'Atom',
  'Compass',
  'Target',
  'Trophy',
  'Zap',
  'PenTool',
]);

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const ISO_DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function ok<T>(data: T): IpcResult<T> {
  return { success: true, data };
}

export function fail<T = never>(err: unknown): IpcResult<T> {
  if (err instanceof Error && err.message) {
    return { success: false, error: err.message };
  }
  return { success: false, error: 'An unexpected error occurred.' };
}

export function assertPositiveInt(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid ${fieldName}: expected a positive integer.`);
  }
  return value;
}

export function assertNonEmptyString(
  value: unknown,
  fieldName: string,
  maxLength = 120
): string {
  if (typeof value !== 'string') {
    throw new Error(`Invalid ${fieldName}: expected a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`${fieldName} cannot be empty.`);
  }
  if (trimmed.length > maxLength) {
    throw new Error(`${fieldName} cannot exceed ${maxLength} characters.`);
  }
  return trimmed;
}

export function assertOptionalString(
  value: unknown,
  fieldName: string,
  maxLength = 5000
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw new Error(`Invalid ${fieldName}: expected a string.`);
  }
  if (value.length > maxLength) {
    throw new Error(`${fieldName} cannot exceed ${maxLength} characters.`);
  }
  return value;
}

export function assertOptionalHexColor(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || !HEX_COLOR_REGEX.test(value.trim())) {
    throw new Error('Invalid color: expected a 6-digit hex color code (e.g. #3B82F6).');
  }
  return value.trim().toUpperCase();
}

export function assertOptionalIcon(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string' || !ALLOWED_ICONS.has(value.trim())) {
    return 'BookOpen';
  }
  return value.trim();
}

export function assertOptionalBoolean(value: unknown, fieldName: string): boolean | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') {
    throw new Error(`Invalid ${fieldName}: expected a boolean.`);
  }
  return value;
}

export function assertOptionalDateString(value: unknown, fieldName: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string' || !ISO_DATE_ONLY_REGEX.test(value.trim())) {
    throw new Error(`Invalid ${fieldName}: expected YYYY-MM-DD format.`);
  }
  return value.trim();
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
