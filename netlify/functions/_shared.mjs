import { getStore } from "@netlify/blobs";
import { createHash, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

// IMPORTANT: Do not create/cache the Blobs store at module scope.
// Netlify provides request/runtime context credentials. Obtain a fresh
// store handle inside each operation so a warm function instance does not
// keep reusing an expired context token.
function getDataStore() {
  return getStore("monita-monito-data");
}

export const emptyState = () => ({
  participants: [],
  assignments: null,
  drawLocked: false,
  createdAt: null
});

export async function readState() {
  const store = getDataStore();
  return (await store.get("state", { type: "json" })) || emptyState();
}

export async function writeState(state) {
  const store = getDataStore();
  await store.setJSON("state", state);
}

export function passwordOk(provided) {
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected || typeof provided !== "string") return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function pinHash(pin, salt) {
  return scryptSync(String(pin), salt, 32).toString("hex");
}

export function makeSalt() {
  return randomInt(0, 0x7fffffff).toString(16) +
    randomInt(0, 0x7fffffff).toString(16);
}

export function verifyPin(pin, person) {
  if (!person?.pinHash || !person?.pinSalt) return false;
  const a = Buffer.from(pinHash(pin, person.pinSalt), "hex");
  const b = Buffer.from(person.pinHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export function safeParticipants(state) {
  return (state.participants || []).map(({ id, name }) => ({ id, name }));
}

export function generateDerangement(participants) {
  const n = participants.length;
  if (n < 2) throw new Error("At least two participants are required.");

  for (let attempt = 0; attempt < 10000; attempt++) {
    const indices = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    if (indices.every((recipient, giver) => recipient !== giver)) {
      const map = {};
      participants.forEach((giver, i) => {
        map[giver.id] = participants[indices[i]].id;
      });
      return map;
    }
  }

  throw new Error("Could not generate a valid draw. Please try again.");
}