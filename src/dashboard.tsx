import { useQuery } from "@tanstack/react-query";
import { api, type Booking, type EventItem, day, money } from "./lib";
import { refCode } from "./ticket";
type Overview = { events: EventItem[]; bookings: number; available: number };
export function Dashboard({
  open,
  version,
}: {
  version: number;
  open: (
    action: "add" | "edit" | "seats" | "delete" | "attendees",
    e?: EventItem,
  ) => void;
}) {
  const { data, error } = useQuery<Overview>({
    queryKey: ["overview", version],
    queryFn: () => api("admin/overview"),
    gcTime: 0,
  });
  if (!data) return <p>{error?.message ?? "Loading overview…"}</p>;
  return (
    <section className="listing">
      <div className="toolbar">
        <h2>Manage events</h2>
        <button className="primary" onClick={() => open("add")}>
          Add event
        </button>
      </div>
      <div className="stats">
        {[
          ["Total events", data.events.length],
          ["Total bookings", data.bookings],
          ["Available seats", data.available],
        ].map(([label, n]) => (
          <div key={label}>
            <p>{label}</p>
            <h2>{n}</h2>
          </div>
        ))}
      </div>
      <table className="inventory">
        <thead>
          <tr>
            <th>Event</th>
            <th>Inventory</th>
            <th>Price</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.events.map((e) => (
            <tr key={e.id}>
              <td>
                <b>{e.name}</b>
                <p>
                  {e.code} · {day(e.date)}
                </p>
              </td>
              <td>{e.seats} available</td>
              <td>{money(e.price)}</td>
              <td>
                <div>
                  <button onClick={() => open("attendees", e)}>Bookings</button>
                  <button onClick={() => open("edit", e)}>Edit</button>
                  <button onClick={() => open("seats", e)}>Add seats</button>
                  <button onClick={() => open("delete", e)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
export function Attendees({ event }: { event: EventItem }) {
  const { data, error } = useQuery<(Booking & { attendee: string })[]>({
    queryKey: ["attendees", event.id],
    queryFn: () => api("events/" + event.id + "/bookings"),
    gcTime: 0,
  });
  return (
    <>
      <h3>{event.name}</h3>
      {data?.length ? (
        data.map((b) => (
          <div key={b.id}>
            <b>{b.attendee}</b>
            <p>
              {refCode(b)} · {b.status}
            </p>
            <p>
              {b.tickets} × {money(b.unitPrice)} · {money(b.total)}
            </p>
          </div>
        ))
      ) : (
        <p>{error?.message ?? (data ? "No bookings yet." : "Loading…")}</p>
      )}
    </>
  );
}
