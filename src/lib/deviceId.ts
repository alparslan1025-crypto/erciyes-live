const STORAGE_KEY = "erciyes_live_device_id";

/** Tarayıcıda kalıcı, anonim bir cihaz kimliği üretir/okur (localStorage). */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(STORAGE_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(STORAGE_KEY, id);
  }
  return id;
}

function answeredKey(questionId: string) {
  return `erciyes_live_answered_${questionId}`;
}

export function hasAnsweredLocally(questionId: string): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(answeredKey(questionId)) === "1";
}

export function markAnsweredLocally(questionId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(answeredKey(questionId), "1");
}

const NAME_KEY = "erciyes_live_participant_name";

export function getSavedName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_KEY) || "";
}

export function saveName(name: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(NAME_KEY, name);
}
