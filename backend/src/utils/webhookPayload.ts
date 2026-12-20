/**
 * Keeps outbound webhook bodies within the size cap. Long string values are
 * shortened and end in `...`, so the body stays valid JSON.
 */
import { StatusCodes } from "http-status-codes";
import { AppError } from "../errors/AppError";

const ELLIPSIS = "...";
/** Envelope fields receivers use to route and de-duplicate events. */
const PROTECTED_KEYS = new Set(["id", "type", "occurredAt"]);

interface StringSlot {
  holder: Record<string, unknown>;
  key: string;
  value: string;
}

function collectStrings(node: unknown, slots: StringSlot[], isRoot: boolean): void {
  if (typeof node !== "object" || node === null) return;
  const holder = node as Record<string, unknown>;
  for (const [key, value] of Object.entries(holder)) {
    if (isRoot && PROTECTED_KEYS.has(key)) continue;
    if (typeof value === "string") slots.push({ holder, key, value });
    else collectStrings(value, slots, false);
  }
}

const serializedBytes = (value: unknown): number =>
  Buffer.byteLength(JSON.stringify(value), "utf8");

/**
 * Returns `payload` unchanged when it fits, otherwise a truncated copy.
 *
 * @throws {AppError} 413 when shortening strings cannot make it fit.
 */
export function capWebhookPayload<T>(payload: T, maxBytes: number): T {
  if (serializedBytes(payload) <= maxBytes) return payload;

  const copy = JSON.parse(JSON.stringify(payload)) as T;
  for (let size = serializedBytes(copy); size > maxBytes; size = serializedBytes(copy)) {
    const slots: StringSlot[] = [];
    collectStrings(copy, slots, true);
    const longest = slots
      .filter((slot) => slot.value.length > ELLIPSIS.length)
      .sort((a, b) => b.value.length - a.value.length)[0];
    if (!longest) {
      throw new AppError(
        `Webhook payload exceeds the ${maxBytes}-byte limit`,
        StatusCodes.REQUEST_TOO_LONG,
        "WEBHOOK_PAYLOAD_TOO_LARGE"
      );
    }
    // Split by code point so a surrogate pair is never cut in half.
    const characters = Array.from(longest.value);
    const keep = Math.max(0, characters.length - (size - maxBytes) - ELLIPSIS.length);
    longest.holder[longest.key] = characters.slice(0, keep).join("") + ELLIPSIS;
  }
  return copy;
}
