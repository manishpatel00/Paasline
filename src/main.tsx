import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Heart,
  Ticket,
  MapPin,
  Minus,
  Plus,
  CheckCircle2,
  ChevronDown,
  UserRound,
} from "lucide-react";
import {
  api,
  type EventItem,
  type Booking,
  type Session,
  type Filters,
  day,
  time,
  money,
  started,
} from "./lib";
import { Discover } from "./discover";
import { Modal, FilterFields, EventFields } from "./forms";
import "@fontsource-variable/inter/index.css";
import "./style.css";

import { Landing } from "./landing";
import "./landing.css";
function route() {
  const hash = location.hash.slice(1);
  return (
    ["Discover", "My bookings", "Saved", "Manage"].find(
      (tab) => encodeURIComponent(tab) === hash,
    ) || "Home"
  );
}
const titles = {
  organizer: "Create an event",
  install: "Get Passline",
  login: "Sign in",
  register: "Create account",
  book: "Book tickets",
  success: "Booking confirmed",
  cancel: "Cancel booking?",
  filters: "Filters",
  add: "Add event",
  edit: "Edit event",
  seats: "Add seats",
  delete: "Delete event?",
  account: "Your account",
};
type Mode = keyof typeof titles;
function App() {
  const [session, auth] = useState<Session | null>(
    JSON.parse(localStorage.session || "null"),
  );
  const [events, list] = useState<EventItem[]>([]),
    [bookings, orders] = useState<Booking[]>([]);
  const [page, navigate] = useState(route),
    [mode, modal] = useState<Mode | null>(null);
  const [selected, select] = useState<EventItem>(),
    [booking, setBooking] = useState<Booking>();
  const [qty, quantity] = useState(1),
    [busy, working] = useState(false),
    [error, fail] = useState(""),
    [loadError, report] = useState("");
  const [version, refresh] = useState(0),
    [ready, loaded] = useState(false);
  const [filters, filter] = useState<Filters>({});
  const [saved, save] = useState<number[]>(
    JSON.parse(localStorage.saved || "[]"),
  );
  const admin = session?.user.role === "admin";
  useEffect(() => {
    let live = true;
    Promise.all([api("events"), session ? api("bookings/me") : []])
      .then(([items, history]) => {
        if (live) {
          list(items);
          orders(history);
          report("");
          loaded(true);
        }
      })
      .catch((e) => {
        if (live) report(e.message);
      });
    return () => {
      live = false;
    };
  }, [session, version]);
  useEffect(() => {
    const timer = setInterval(() => refresh((v) => v + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  function open(m: Mode | null, e?: EventItem) {
    select(e);
    quantity(1);
    fail("");
    modal(m);
  }
  const [initialCategory, category] = useState<string>(
    history.state?.group ?? "All events",
  );
  useEffect(() => {
    function back() {
      open(null);
      navigate(route());
      category(history.state?.group ?? "All events");
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function go(dest: string, group = "All events") {
    history.pushState(
      { group },
      "",
      location.pathname +
        (dest === "Home" ? "" : "#" + encodeURIComponent(dest)),
    );
    category(group);
    if (page === "Home") filter({});
    open(null);
    navigate(dest);
    window.scrollTo(0, 0);
  }
  function toggle(id: number) {
    const next = saved.includes(id)
      ? saved.filter((i) => i !== id)
      : [...saved, id];
    localStorage.saved = JSON.stringify(next);
    save(next);
  }
  const e = (events.find((item) => item.id === selected?.id) ?? selected)!;
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (busy) return;
    working(true);
    fail("");
    const data = Object.fromEntries(new FormData(ev.currentTarget)) as Record<
      string,
      string
    >;
    const path = "events/" + e?.id;
    try {
      switch (mode) {
        case "login":
        case "register": {
          const result = await api("auth/" + mode, data);
          localStorage.session = JSON.stringify(result);
          auth(result);
          if (e) {
            open("book", e);
            return;
          }
          if (page === "Home")
            go(result.user.role === "admin" ? "Manage" : "Discover");
          break;
        }
        case "account":
          await api("auth/logout", {});
          localStorage.removeItem("session");
          auth(null);
          orders([]);
          go("Discover");
          return;
        case "filters":
          if (
            (data.from && data.to && data.from > data.to) ||
            (data.maxPrice && +data.minPrice > +data.maxPrice)
          )
            throw Error("Check the selected range");
          filter({ ...data, available: !!data.available });
          break;
        case "book":
          await api(path + "/book", { tickets: qty, expectedPrice: e.price });
          refresh((v) => v + 1);
          open("success", e);
          return;
        case "cancel":
          await api("bookings/" + booking!.id + "/cancel", {});
          break;
        case "seats":
          await api(path + "/add-seats", { seats: +data.seats });
          break;
        case "delete":
          await api(path, undefined, "DELETE");
          break;
        case "edit":
        case "add": {
          const date = new Date(data.date + ":00+05:30").toISOString();
          if (started(date)) throw Error("Choose a future start time");
          await api(
            e ? path : "events",
            {
              ...data,
              price: +data.price,
              image: +data.image,
              date,
              ...(!e ? { seats: +data.seats } : {}),
            },
            e ? "PUT" : "POST",
          );
          break;
        }
      }
      open(null);
      refresh((v) => v + 1);
    } catch (err) {
      fail((err as Error).message);
      refresh((v) => v + 1);
    } finally {
      working(false);
    }
  }
  const tabs = [
    ["Discover", Compass],
    ["My bookings", Ticket],
    ["Saved", Heart],
  ] as const;
  return (
    <>
      {page === "Home" ? (
        <Landing
          events={events}
          name={session?.user.name}
          account={() => open(session ? "account" : "login")}
          create={() => open(admin ? "add" : "organizer")}
          discover={(group) => go("Discover", group)}
          book={(item) => open(session ? "book" : "login", item)}
          install={() => open("install")}
        />
      ) : (
        <>
          <header>
            <div className="wrap bar">
              <button className="brand" onClick={() => go("Home")}>
                <svg width="37" height="37" viewBox="0 0 40 40" fill="none">
                  <g transform="rotate(-16 20 20)">
                    <rect
                      x="2"
                      y="6"
                      width="31"
                      height="23"
                      rx="6"
                      fill="#b298ff"
                    />
                    <path
                      d="M8 12h26q4 0 4 4v4a4 4 0 0 0 0 8v3q0 4-4 4H8q-4 0-4-4v-3a4 4 0 0 0 0-8v-4q0-4 4-4"
                      fill="#6939f5"
                    />
                    <path
                      d="M26 15v17"
                      stroke="white"
                      strokeWidth="2"
                      strokeDasharray="3 3"
                    />
                  </g>
                </svg>
                Passline
              </button>
              <nav>
                {tabs.map(([name, Icon]) => (
                  <button
                    key={name}
                    className={page === name ? "active" : ""}
                    onClick={() => go(name)}
                  >
                    <Icon />
                    {name}
                  </button>
                ))}
                {admin && (
                  <button
                    className={page === "Manage" ? "active" : ""}
                    onClick={() => go("Manage")}
                  >
                    Manage
                  </button>
                )}
              </nav>
              <div className="right">
                <span>
                  <MapPin />
                  Bengaluru
                </span>
                <button
                  className="primary"
                  onClick={() => open(session ? "account" : "login")}
                >
                  {session ? (
                    <>
                      {session.user.name.split(" ")[0]}
                      <ChevronDown />
                    </>
                  ) : (
                    <>
                      <UserRound />
                      Sign in
                    </>
                  )}
                </button>
              </div>
            </div>
          </header>
          <main className="wrap">
            {loadError && (
              <button className="error" onClick={() => refresh((v) => v + 1)}>
                {loadError} · Retry
              </button>
            )}
            {!ready ? (
              <div className="empty">Loading events…</div>
            ) : page === "My bookings" ? (
              <section className="listing">
                <h2>My bookings</h2>
                {!bookings.length && (
                  <div className="empty">
                    {session
                      ? "No tickets yet."
                      : "Sign in to view your tickets."}
                    <button
                      className="primary"
                      onClick={() => (session ? go("Discover") : open("login"))}
                    >
                      {session ? "Discover events" : "Sign in"}
                    </button>
                  </div>
                )}
                {bookings.map((b) => (
                  <div key={b.id} className="row">
                    <img src={"/" + b.image + ".jpg"} alt="" />
                    <div className="grow">
                      <div className="tag">
                        {b.status === "confirmed" ? "Confirmed" : "Cancelled"}
                      </div>
                      <h3>{b.name}</h3>
                      <p>
                        {day(b.date)} · {time(b.date)} · {b.venue}
                      </p>
                      <p>
                        #{b.id} · {b.tickets} ticket{b.tickets === 1 ? "" : "s"}{" "}
                        · {money(b.total)}
                      </p>
                    </div>
                    {b.status === "confirmed" && !started(b.date) && (
                      <button
                        className="outlineBtn"
                        onClick={() => {
                          setBooking(b);
                          open("cancel");
                        }}
                      >
                        Cancel booking
                      </button>
                    )}
                  </div>
                ))}
              </section>
            ) : page === "Manage" && admin ? (
              <section className="listing">
                <div className="toolbar">
                  <h2>Manage events</h2>
                  <button className="primary" onClick={() => open("add")}>
                    Add event
                  </button>
                </div>
                {events.map((item) => (
                  <div className="row" key={item.id}>
                    <div className="grow">
                      <h3>{item.name}</h3>
                      {item.code} · {item.seats} available · {money(item.price)}
                    </div>
                    <button onClick={() => open("edit", item)}>Edit</button>
                    <button onClick={() => open("seats", item)}>
                      Add seats
                    </button>
                    <button onClick={() => open("delete", item)}>Delete</button>
                  </div>
                ))}
              </section>
            ) : (
              <Discover
                key={page}
                initialCategory={initialCategory}
                events={events}
                onlySaved={page === "Saved"}
                saved={saved}
                toggle={toggle}
                filters={filters}
                filter={() => open("filters")}
                reset={() => filter({})}
                book={(item) => open(session ? "book" : "login", item)}
              />
            )}
          </main>
        </>
      )}
      {mode && (
        <Modal title={titles[mode]} close={() => !busy && open(null)}>
          <form onSubmit={submit}>
            <fieldset disabled={busy}>
              {mode === "organizer" && (
                <>
                  <p>
                    Only Passline admins can publish events.{" "}
                    {session
                      ? "Sign out and use an admin account to continue."
                      : "Sign in with your admin account to create your first event."}
                  </p>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => open(session ? "account" : "login")}
                  >
                    {session ? "Your account" : "Sign in"}
                  </button>
                </>
              )}
              {mode === "install" && (
                <p>
                  Open Passline in Safari or Chrome on your phone. In Safari,
                  tap Share and choose Add to Home Screen. In Chrome, open the
                  menu and choose Add to Home screen.
                </p>
              )}
              {(mode === "login" || mode === "register") && (
                <>
                  {mode === "register" && (
                    <label>
                      Full name
                      <input name="name" autoComplete="name" required />
                    </label>
                  )}
                  <label>
                    Email
                    <input
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                    />
                  </label>
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      required
                      minLength={8}
                      placeholder="At least 8 characters"
                      autoComplete={
                        mode === "login" ? "current-password" : "new-password"
                      }
                    />
                  </label>
                  <button className="primary">
                    {mode === "login" ? "Sign in" : "Sign up"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      open(mode === "login" ? "register" : "login", e)
                    }
                  >
                    {mode === "login" ? "Create account" : "Back to sign in"}
                  </button>
                </>
              )}
              {mode === "account" && (
                <>
                  <p>{session?.user.email}</p>
                  <button className="primary">Sign out</button>
                </>
              )}
              {mode === "filters" && (
                <FilterFields
                  filters={filters}
                  reset={() => {
                    filter({});
                    open(null);
                  }}
                />
              )}
              {mode === "book" && (
                <>
                  <img
                    className="w-full h-32 rounded-xl object-cover"
                    src={"/" + e.image + ".jpg"}
                    alt=""
                  />
                  <div>
                    <h3>{e.name}</h3>
                    <p>
                      {day(e.date)} · {time(e.date)}
                    </p>
                    <p>{e.venue}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{e.seats} available</span>
                    <div className="counter">
                      <button
                        type="button"
                        aria-label="Remove ticket"
                        disabled={qty === 1}
                        onClick={() => quantity(qty - 1)}
                      >
                        <Minus />
                      </button>
                      {qty}
                      <button
                        type="button"
                        aria-label="Add ticket"
                        disabled={qty >= e.seats}
                        onClick={() => quantity(qty + 1)}
                      >
                        <Plus />
                      </button>
                    </div>
                  </div>
                  <strong>Total · {money(qty * e.price)}</strong>
                  <button
                    className="primary"
                    disabled={started(e.date) || qty > e.seats}
                  >
                    Confirm booking
                  </button>
                </>
              )}
              {mode === "success" && (
                <>
                  <CheckCircle2 size={42} color="#6635ef" />
                  <h3>{e.name}</h3>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => go("My bookings")}
                  >
                    View my bookings
                  </button>
                </>
              )}
              {mode === "cancel" && (
                <>
                  <p>
                    Release {booking!.tickets} ticket(s) for {booking!.name}?
                    This cannot be undone.
                  </p>
                  <button className="danger">Yes, cancel</button>
                </>
              )}
              {(mode === "add" || mode === "edit") && <EventFields event={e} />}
              {mode === "seats" && (
                <>
                  <label>
                    Additional seats
                    <input required min="1" name="seats" type="number" />
                  </label>
                  <button className="primary">Update seats</button>
                </>
              )}
              {mode === "delete" && (
                <>
                  <p>Remove {e.name} from the catalogue?</p>
                  <button className="danger">Yes, delete</button>
                </>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
            </fieldset>
          </form>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
