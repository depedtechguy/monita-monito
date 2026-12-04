import { readState, verifyPin, json } from "./_shared.mjs";

export default async function handler(request) {
  if (request.method !== "POST") return json(405, { error: "Method not allowed." });
  try {
    const { name, pin } = await request.json();
    if (typeof name !== "string" || !/^\d{4}$/.test(String(pin || ""))) {
      return json(400, { error: "Enter your name and 4-digit PIN." });
    }
    const state = await readState();
    if (!state.drawLocked || !state.assignments) {
      return json(409, { error: "The organizer has not opened the draw yet." });
    }
    const person = (state.participants || []).find(p => p.name.toLowerCase() === name.trim().toLowerCase());
    if (!person || !verifyPin(pin, person)) return json(401, { error: "Name or PIN is incorrect." });
    const recipientId = state.assignments[person.id];
    const recipient = state.participants.find(p => p.id === recipientId);
    if (!recipient) return json(500, { error: "Your assignment could not be found. Contact the organizer." });
    return json(200, { recipient: { name: recipient.name, wishlist: recipient.wishlist || [] } });
  } catch (error) {
    console.error("reveal function error:", error);
    return json(500, { error: "Unable to reveal your result. Check Netlify function logs." });
  }
}