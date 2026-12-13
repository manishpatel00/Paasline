import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Heart,
  Ticket,
  MapPin,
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
import {
  HashRouter,
  Routes,
  Route,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Reservation,
  Confirmation,
  Pass,
  Verify,
  refCode,
  EventSummary,
} from "./ticket";
import { Dashboard, Attendees } from "./dashboard";
import "./forest.css";
const client = new QueryClient();
const credentials = z.object({
  email: z.email(),
  password: z.string().min(8),
  name: z.string().trim().min(1).optional(),
});
const titles = {
  organizer: "Create an event",
  install: "Get Passline",
  login: "Sign in",
  register: "Create account",
  book: "Event details",
  review: "Review booking",
  checkout: "Checkout",
  ticket: "Your ticket",
  attendees: "Event bookings",
  success: "Confirmation",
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
  const navigate = useNavigate(),
    location = useLocation();
  const pathName = location.pathname.slice(1);
  const page =
    ["Manage", "Discover", "Saved", "My bookings"].find(
      (tab) => tab === pathName || encodeURIComponent(tab) === pathName,
    ) ?? "Home";
  const initialCategory = location.state?.group ?? "All events";
  const [key, checkoutKey] = useState("");
  const { register, reset } = useForm<z.infer<typeof credentials>>();
  const [mode, modal] = useState<Mode | null>(null);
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
    if (page === "Manage" && !admin) navigate("/Discover", { replace: true });
  }, [page, admin, navigate]);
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
    reset();
    select(e);
    quantity(1);
    fail("");
    modal(m);
  }
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.key]);
  function go(dest: string, group = "All events") {
    if (page === "Home") filter({});
    open(null);
    navigate(dest === "Home" ? "/" : "/" + encodeURIComponent(dest), {
      state: { group },
    });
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
          const parsed = credentials.safeParse(data);
          if (!parsed.success) throw Error(parsed.error.issues[0].message);
          const result = await api("auth/" + mode, parsed.data);
          localStorage.session = JSON.stringify(result);
          auth(result);
          if (e) {
            modal("book");
            return;
          }
          if (page === "Home")
            go(result.user.role === "admin" ? "Manage" : "Discover");
          break;
        }
        case "account":
          await api("auth/logout", {});
          localStorage.removeItem("session");
          client.clear();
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
          if (session) {
            select(e);
            checkoutKey(crypto.randomUUID());
            modal("review");
          }
          return;
        case "review":
          modal("checkout");
          return;
        case "checkout": {
          const b = await api(
            path + "/book",
            { tickets: qty, expectedPrice: selected!.price },
            "POST",
            key,
          );
          setBooking(b);
          refresh((v) => v + 1);
          modal(b.status === "confirmed" ? "success" : "ticket");
          return;
        }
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
  const catalogue = (
    <Discover
      key={page + initialCategory}
      compact={page === "Home"}
      initialCategory={initialCategory}
      events={events}
      onlySaved={page === "Saved"}
      saved={saved}
      toggle={toggle}
      filters={filters}
      filter={() => open("filters")}
      reset={() => filter({})}
      book={(item) => open("book", item)}
    />
  );
  const tabs = [
    ["Discover", Compass],
    ["My bookings", Ticket],
    ["Saved", Heart],
  ] as const;
  return (
    <>
      {page === "Home" ? (
        <Landing
          register={() => open("register")}
          events={events}
          name={session?.user.name}
          account={() => open(session ? "account" : "login")}
          create={() => open(admin ? "add" : "organizer")}
          discover={(group) => go("Discover", group)}
          book={(item) => open("book", item)}
          install={() => open("install")}
        >
          {loadError ? (
            <button className="error" onClick={() => refresh((v) => v + 1)}>
              {loadError} · Retry
            </button>
          ) : ready ? (
            catalogue
          ) : (
            <p>Loading events…</p>
          )}
        </Landing>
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
                      fill="#9bfeb4"
                    />
                    <path
                      d="M8 12h26q4 0 4 4v4a4 4 0 0 0 0 8v3q0 4-4 4H8q-4 0-4-4v-3a4 4 0 0 0 0-8v-4q0-4 4-4"
                      fill="#00ac5a"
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
                        {refCode(b)} · {b.tickets} ticket
                        {b.tickets === 1 ? "" : "s"} · {money(b.total)}
                      </p>
                      <p>
                        Booked {day(b.bookedAt)} · {time(b.bookedAt)} IST
                      </p>
                    </div>
                    {b.status === "confirmed" && (
                      <button
                        className="primary"
                        onClick={() => {
                          setBooking(b);
                          open("ticket");
                        }}
                      >
                        View ticket
                      </button>
                    )}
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
              <Dashboard open={open} version={version} />
            ) : (
              catalogue
            )}
          </main>
        </>
      )}
      {mode && (
        <Modal
          key={mode}
          title={titles[mode]}
          close={() => !busy && open(null)}
        >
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
                      <input
                        {...register("name")}
                        autoComplete="name"
                        required
                      />
                    </label>
                  )}
                  <label>
                    Email
                    <input
                      {...register("email")}
                      type="email"
                      required
                      autoComplete="email"
                    />
                  </label>
                  <label>
                    Password
                    <input
                      {...register("password")}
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
                      modal(mode === "login" ? "register" : "login")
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
              {mode === "attendees" && <Attendees event={e} />}
              {(mode === "book" ||
                mode === "review" ||
                mode === "checkout") && (
                <Reservation
                  stage={mode}
                  e={mode === "book" ? e : selected!}
                  signedIn={!!session}
                  login={() => modal("login")}
                  qty={qty}
                  set={quantity}
                  back={() => {
                    fail("");
                    modal(mode === "checkout" ? "review" : "book");
                  }}
                />
              )}
              {mode === "success" && (
                <Confirmation
                  b={booking!}
                  view={() => modal("ticket")}
                  home={() => go("Home")}
                />
              )}
              {mode === "ticket" && (
                <Pass
                  b={bookings.find((b) => b.id === booking!.id) ?? booking!}
                  history={() => go("My bookings")}
                />
              )}
              {mode === "cancel" && (
                <>
                  <EventSummary item={booking!} />
                  <p>
                    {refCode(booking!)} · Release {booking!.tickets} ticket(s)
                    worth {money(booking!.total)}? You cannot undo this
                    cancellation.
                  </p>
                  <button className="danger">Yes, cancel</button>
                  <button type="button" onClick={() => open(null)}>
                    Keep tickets
                  </button>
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
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <HashRouter>
      <Routes>
        <Route path="/verify/:reference" element={<Verify />} />
        <Route path="*" element={<App />} />
      </Routes>
    </HashRouter>
  </QueryClientProvider>,
);
