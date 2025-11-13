import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toArray<T>(value?: T | T[]) {
  if (value === undefined || value === null) {
    return [] as T[];
  }
  return Array.isArray(value) ? value : [value];
}

export function toNumber(value?: string | number | null) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value
      .replace(/[^\d,.-]/g, "")
      .replace(",", ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

const EUROPEAN_DATE_REGEX = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})(?:\s+(.+))?$/;

export function parseAirtableDate(value?: string | null) {
  if (!value) {
    return null;
  }

  const isoDate = new Date(value);
  if (!Number.isNaN(isoDate.getTime())) {
    return isoDate;
  }

  const match = value.match(EUROPEAN_DATE_REGEX);
  if (!match) {
    return null;
  }

  const [, day, month, year, rawTime = ""] = match;
  let hours = 0;
  let minutes = 0;
  let meridiem: string | undefined;

  if (rawTime.trim().length > 0) {
    const timeMatch = rawTime.replace(/\s+/g, "").match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/i);
    if (timeMatch) {
      hours = Number(timeMatch[1]) || 0;
      minutes = Number(timeMatch[2] || "0") || 0;
      meridiem = timeMatch[3]?.toLowerCase();
    }
  }

  if (meridiem === "pm" && hours < 12) {
    hours += 12;
  } else if (meridiem === "am" && hours === 12) {
    hours = 0;
  }

  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    hours,
    minutes,
  );

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
