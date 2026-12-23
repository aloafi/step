import { settled, student } from "./api";

/** a duel from ten fresh questions, or from a finished set with its answers as the ones to beat */
export const makeDuel = (attempt: string | null, name = "") => settled().then(() => student<string>("new_duel", { p_attempt: attempt, p_name: name || null }));
/** the name a guest gave before */
export const nick = () => { try { return localStorage.getItem("step-nick") ?? ""; } catch { return ""; } };
