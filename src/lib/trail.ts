/** What the result of a single passage should lead to: the passage after it, heard or read as this one was. It is kept on the device, since the server only knows the answers; the card that resumes the passage reads it too. */
export type Trail = { id: string; ear?: boolean; next?: string };
const KEY = "step-trail";
export const leave = (t: Trail) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch {} };
export const trail = (id: string | null): Trail | null => { try { const t = JSON.parse(localStorage.getItem(KEY) ?? "null") as Trail | null; return id && t?.id === id ? t : null; } catch { return null; } };
/** the day in Riyadh, counted from 1970 */
export const dayNo = () => Math.floor((Date.now() + 3 * 36e5) / 864e5);
const HEARD = "step-heard-day";
/** a passage was listened to and answered today */
export const markHeard = () => { try { localStorage.setItem(HEARD, String(dayNo())); } catch {} };
export const heardToday = () => { try { return Number(localStorage.getItem(HEARD)) === dayNo(); } catch { return false; } };
