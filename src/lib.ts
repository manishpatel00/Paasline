export type EventItem = {
  id: number;
  description: string;
  name: string;
  code: string;
  category: string;
  date: string;
  venue: string;
  price: number;
  seats: number;
  image: number;
};
export type Booking = Omit<EventItem, "price" | "seats"> & {
  eventId: number;
  reference: string;
  unitPrice: number;
  status: "confirmed" | "cancelled";
  tickets: number;
  total: number;
  bookedAt: string;
};
export type Session = {
  token: string;
  user: { name: string; email: string; role: string };
};
export type Filters = {
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  available?: boolean;
};
export const money = (price: number) =>
  price
    ? "₹" + price.toLocaleString("en-IN", { maximumFractionDigits: 2 })
    : "Free";
export const format = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(date).toLocaleString("en-US", { timeZone: "Asia/Kolkata", ...opts });
export const day = (date: string) =>
  format(date, { weekday: "short", month: "short", day: "numeric" });
export const time = (date: string) =>
  format(date, { hour: "numeric", minute: "2-digit" });
export const started = (date: string) => Date.parse(date) <= Date.now();
export const local = (date: string) =>
  new Date(Date.parse(date) + 19800000).toISOString().slice(0, 16);
let guest: Promise<{ token: string }> | undefined;
export async function api(
  path: string,
  data?: unknown,
  method = data ? "POST" : "GET",
  key?: string,
): Promise<any> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (key) headers["Idempotency-Key"] = key;
  if (!path.startsWith("auth/") || path === "auth/logout") {
    const session = JSON.parse(localStorage.session || "null");
    if (!session)
      guest ??= api("auth/guest", {}).catch((err) => {
        guest = undefined;
        throw err;
      });
    headers.Authorization = "Bearer " + (session ?? (await guest!)).token;
  }
  const r = await fetch("/api/" + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  if (r.status === 204) return;
  const result = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith("auth/")) {
      localStorage.removeItem("session");
      location.reload();
    }
    throw Error(result.error || "Request failed");
  }
  return result;
}
