import { useState, useEffect } from "react";
import {
  Sparkles,
  CalendarDays,
  MapPin,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  Music2,
  MicVocal,
  Trophy,
  Monitor,
  Drama,
  Clapperboard,
  Trees,
  X,
} from "lucide-react";
import {
  type EventItem,
  type Filters,
  day,
  time,
  format,
  money,
  started,
  local,
} from "./lib";
const categories = [
  ["All events", LayoutGrid],
  ["Music", Music2],
  ["Comedy", MicVocal],
  ["Sports", Trophy],
  ["Tech", Monitor],
  ["Theatre", Drama],
  ["Cinema", Clapperboard],
  ["Outdoors", Trees],
] as const;
type Props = {
  compact?: boolean;
  initialCategory: string;
  events: EventItem[];
  saved: number[];
  onlySaved: boolean;
  toggle: (id: number) => void;
  book: (e: EventItem) => void;
  filters: Filters;
  filter: () => void;
  reset: () => void;
};
function Hero({ events, book }: Pick<Props, "events" | "book">) {
  const [index, set] = useState(0);
  const rank = (e: EventItem) => ({ 13: 1, 14: 2, 10: 3, 1: 4 })[e.image] ?? 5;
  const slides = events
    .filter((e) => e.seats && !started(e.date))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, 4);
  if (!slides.length) return null;
  const n = index % slides.length,
    e = slides[n];
  return (
    <section className="hero" aria-label="Featured events">
      <img
        key={e.id}
        src={"/" + e.image + ".jpg"}
        fetchPriority="high"
        alt=""
      />
      <div className="relative" key={"caption-" + e.id}>
        <span className="featured">
          <Sparkles size={15} fill="currentColor" />
          Featured event
        </span>
        <h1>{e.name}</h1>
        <div className="metadata">
          <span>
            <CalendarDays />
            {day(e.date)} · {time(e.date)}
          </span>
          <span>
            <MapPin />
            {e.venue}
          </span>
        </div>
        <button className="heroBook" onClick={() => book(e)}>
          Book tickets <ArrowRight size={18} />
        </button>
      </div>
      {slides.length > 1 && (
        <>
          <div className="dots">
            {slides.map((item, i) => (
              <button
                key={item.id}
                aria-label={"Show " + item.name}
                aria-current={i === n ? "true" : undefined}
                className={i === n ? "current" : ""}
                onClick={() => set(i)}
              />
            ))}
          </div>
          <div className="arrows">
            <span className="slide-index" aria-live="polite">
              {String(n + 1).padStart(2, "0")}{" "}
              <span>/ {String(slides.length).padStart(2, "0")}</span>
            </span>
            <button
              aria-label="Previous event"
              onClick={() => set((n + slides.length - 1) % slides.length)}
            >
              <ChevronLeft />
            </button>
            <button aria-label="Next event" onClick={() => set(n + 1)}>
              <ChevronRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function Discover({
  compact,
  events,
  saved,
  onlySaved,
  initialCategory,
  toggle,
  book,
  filters: f,
  filter,
  reset,
}: Props) {
  const [q, query] = useState(""),
    [category, choose] = useState(initialCategory);
  const [index, turn] = useState(0);
  useEffect(() => turn(0), [q, category, f]);
  const filtered = events.filter((e) => {
    const date = local(e.date).slice(0, 10);
    return (
      (!onlySaved || saved.includes(e.id)) &&
      (category === "All events" || e.category === category) &&
      [e.name, e.category, e.venue]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()) &&
      (!f.from || date >= f.from) &&
      (!f.to || date <= f.to) &&
      (!f.minPrice || e.price >= +f.minPrice) &&
      (!f.maxPrice || e.price <= +f.maxPrice) &&
      (!f.available || e.seats > 0)
    );
  });
  if (f.sort)
    filtered.sort((a, b) => (a.price - b.price) * (f.sort === "asc" ? 1 : -1));
  const pages = Math.ceil(filtered.length / 6);
  const current = Math.max(0, Math.min(index, pages - 1));
  const count = Object.values(f).filter(Boolean).length;
  const extra = [
    ...new Set([initialCategory, ...events.map((e) => e.category)]),
  ].filter((c) => !categories.some(([name]) => name === c));
  return (
    <>
      {!compact && !onlySaved && category === "All events" && (
        <Hero events={events} book={book} />
      )}
      <section className="listing">
        <div className="toolbar">
          <h2>{onlySaved ? "Saved events" : "Upcoming events"}</h2>
          <div className="tools">
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search events"
                placeholder="Search events, venues..."
                value={q}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <button
              className={"outlineBtn " + (count ? "chosen" : "")}
              onClick={filter}
            >
              <SlidersHorizontal />
              Filters {count || ""}
            </button>
          </div>
        </div>
        <div className="chips">
          {categories.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={category === name}
              onClick={() => choose(name)}
            >
              <Icon />
              {name}
            </button>
          ))}
          {extra.map((name) => (
            <button
              key={name}
              aria-pressed={category === name}
              onClick={() => choose(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="cards grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(current * 6, current * 6 + 6).map((e) => {
            const liked = saved.includes(e.id);
            return (
              <article key={e.id}>
                <div className="poster">
                  <img loading="lazy" src={"/" + e.image + ".jpg"} alt="" />
                  <span className="dateBadge">
                    {format(e.date, { month: "short" })}
                    <b>{format(e.date, { day: "2-digit" })}</b>
                  </span>
                  <button
                    className="heart"
                    aria-label={(liked ? "Unsave " : "Save ") + e.name}
                    aria-pressed={liked}
                    onClick={() => toggle(e.id)}
                  >
                    <Heart fill={liked ? "currentColor" : "none"} />
                  </button>
                </div>
                <div className="info">
                  <div className="tag">{e.category}</div>
                  <h3>
                    <button className="event-link" onClick={() => book(e)}>
                      {e.name}
                    </button>
                  </h3>
                  <p>
                    <CalendarDays />
                    {day(e.date)} · {time(e.date)}
                  </p>
                  <p>
                    <MapPin />
                    {e.venue}
                  </p>
                  <footer>
                    <strong>{money(e.price)}</strong>
                    <button
                      className="primary"
                      disabled={!e.seats || started(e.date)}
                      onClick={() => book(e)}
                    >
                      {started(e.date)
                        ? "Started"
                        : e.seats
                          ? "Book"
                          : "Sold out"}
                    </button>
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
        {pages > 1 && (
          <div className="pages">
            <button disabled={!current} onClick={() => turn(current - 1)}>
              Previous page
            </button>
            {current + 1} / {pages}
            <button
              disabled={current + 1 === pages}
              onClick={() => turn(current + 1)}
            >
              Next page
            </button>
          </div>
        )}
        {!filtered.length && (
          <div className="empty">
            {onlySaved && !saved.length ? (
              "Use the heart on an event to save it here."
            ) : (
              <>
                No matching events
                <button
                  onClick={() => {
                    query("");
                    choose("All events");
                    reset();
                  }}
                >
                  <X />
                  Clear filters
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
