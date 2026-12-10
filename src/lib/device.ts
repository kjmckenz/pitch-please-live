const KEY = "pitchlive-device";

/** Anonymous id for this browser. Call only in the browser (effects, event handlers). */
export function getDeviceKey(): string {
  try {
    const existing = localStorage.getItem(KEY);
    if (existing) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(KEY, created);
    return created;
  } catch {
    // Storage blocked: the id lasts for this page only.
    return crypto.randomUUID();
  }
}
