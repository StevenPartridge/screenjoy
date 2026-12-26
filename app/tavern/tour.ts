import { currentRelease } from "../release-players.mjs";

// Tour links do a full navigation to keep the separate story slot out of normal play.
const offline = typeof location !== "undefined" && location.protocol === "file:";
export const tour = typeof location !== "undefined" && (offline
  ? new URLSearchParams(location.search).get("tales") === "all"
  : location.pathname.replace(/\/$/, "") === "/poker/tales");
export function tourLink() {
  if (offline) return tour ? "?" : "?tales=all";
  const url = new URL(location.href);
  const params = new URLSearchParams({ saver: "poker", version: currentRelease });
  for (const field of ["seed", "speed"]) {
    const value = url.searchParams.get(field);
    if (value !== null) params.set(field, value);
  }
  return (tour ? "/" : "/poker/tales") + "?" + params.toString().replaceAll("&","&amp;");
}
