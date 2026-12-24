/** What the result of a single passage should lead to: the passage after it, heard or read as this one was. It is kept on the device, since the server only knows the answers; the card that resumes the passage reads it too. */
export type Trail = { id: string; ear?: boolean; next?: string };
const KEY = "step-trail";
export const leave = (t: Trail) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {} };
export const trail = (id: string | null): Trail | null => { try { const t = JSON.parse(localStorage.getItem(KEY) ?? "null") as Trail | null; return id && t?.id === id ? t : null; } catch { return null; } };
/** the day in Riyadh, counted from 1970 */
export const dayNo = () => Math.floor((Date.now() + 3 * 36e5) / 864e5);
/** what was done today and only this device can tell: a passage listened to and answered, the rules gone over */
type Deed = "heard" | "rules";
export const markToday = (d: Deed) => { try { localStorage.setItem(`step-${d}-day`, String(dayNo())); } catch {} };
export const wasToday = (d: Deed) => { try { return Number(localStorage.getItem(`step-${d}-day`)) === dayNo(); } catch { return false; } };
