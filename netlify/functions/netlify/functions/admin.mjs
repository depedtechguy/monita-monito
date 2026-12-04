import { randomUUID } from "node:crypto";
import {
  readState, writeState, passwordOk, pinHash, makeSalt,
  generateDerangement, json
} from "./_shared.mjs";

export default async function handler(request) {
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  try {
    const body = await request.json();
    if (!passwordOk(body.password)) {
      return json(401, { error: "Administrator password is incorrect or ADMIN_PASSWORD is not configured for this deployment." });
    }

    const state = await readState();

    if (body.action === "load") {
      return json(200, {
        participants: state.participants.map(p => ({
          id: p.id, name: p.name, wishlist: p.wishlist || [], pin: ""
        })),
        drawLocked: !!state.drawLocked
      });
    }

    if (body.action === "save") {
      if (state.drawLocked) return json(409, { error: "Reset the draw before editing participants." });
      if (!Array.isArray(body.participants)) return json(400, { error: "Participant list is missing." });

      const input = body.participants.filter(p => String(p.name || "").trim());
      if (input.length !== 28) {
        return json(400, { error: `Please provide exactly 28 participants. You currently have ${input.length}.` });
      }
      const names = input.map(p => String(p.name).trim().toLowerCase());
      if (new Set(names).size !== names.length) return json(400, { error: "Each participant must have a unique name." });

      const previous = new Map((state.participants || []).map(p => [p.name.toLowerCase(), p]));
      const participants = input.map(p => {
        const name = String(p.name).trim();
        const pin = String(p.pin || "").trim();
        const old = previous.get(name.toLowerCase());
        let pinSalt, pinHashValue;

        if (/^\d{4}$/.test(pin)) {
          pinSalt = makeSalt();
          pinHashValue = pinHash(pin, pinSalt);
        } else if (old?.pinHash && !pin) {
          pinSalt = old.pinSalt;
          pinHashValue = old.pinHash;
        } else {
          throw new Error(`Enter a 4-digit PIN for ${name}.`);
        }

        return {
          id: old?.id || randomUUID(),
          name,
          wishlist: Array.isArray(p.wishlist)
            ? p.wishlist.map(x => String(x).trim()).filter(Boolean).slice(0, 30)
            : [],
          pinSalt,
          pinHash: pinHashValue
        };
      });

      state.participants = participants;
      await writeState(state);
      return json(200, {
        participants: participants.map(p => ({
          id: p.id, name: p.name, wishlist: p.wishlist, pin: ""
        }))
      });
    }

    if (body.action === "generate") {
      if (state.drawLocked) return json(409, { error: "A draw has already been generated. Reset it first if a new draw is required." });
      if (state.participants.length !== 28) return json(400, { error: "Save exactly 28 participants before generating the draw." });

      state.assignments = generateDerangement(state.participants);
      state.drawLocked = true;
      state.createdAt = new Date().toISOString();
      await writeState(state);
      return json(200, { count: state.participants.length, drawLocked: true });
    }

    if (body.action === "reset") {
      state.assignments = null;
      state.drawLocked = false;
      state.createdAt = null;
      await writeState(state);
      return json(200, { drawLocked: false });
    }

    return json(400, { error: "Unknown administrator action." });
  } catch (error) {
    console.error("admin function error:", error);
    return json(400, { error: error.message || "Unable to complete administrator action." });
  }
}