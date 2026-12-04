import { readState, safeParticipants, json } from "./_shared.mjs";

export default async function handler() {
  try {
    const state = await readState();
    return json(200, { participants: safeParticipants(state) });
  } catch (error) {
    console.error("participants function error:", error);
    return json(500, { error: "Unable to load participants. Check Netlify function logs." });
  }
}