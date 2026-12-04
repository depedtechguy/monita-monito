import { readState, safeParticipants, json } from "./_shared.mjs";
export default async () => {
  try {
    const state = await readState();
    return json(200, { participants: safeParticipants(state) });
  } catch {
    return json(500, { error: "Unable to load participants. Please try again later." });
  }
};