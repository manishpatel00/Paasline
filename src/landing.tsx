import {
  ArrowRight,
  Music2,
  MicVocal,
  Trophy,
  Monitor,
  Drama,
  Clapperboard,
  Trees,
  HouseHeart,
  BookOpenText,
  Dices,
  BrainCircuit,
  Utensils,
  Footprints,
  Palette,
  Globe,
  Dumbbell,
  Flower2,
  Bitcoin,
  CalendarDays,
} from "lucide-react";
import { day, type EventItem } from "./lib";

const icons: Record<string, typeof Music2> = {
  Family: HouseHeart,
  Books: BookOpenText,
  Games: Dices,
  Tech: Monitor,
  "Food & Drink": Utensils,
  AI: BrainCircuit,
  Running: Footprints,
  "Arts & Culture": Palette,
  Climate: Globe,
  Fitness: Dumbbell,
  Wellness: Flower2,
  Crypto: Bitcoin,
  Music: Music2,
  Sports: Trophy,
  Comedy: MicVocal,
  Theatre: Drama,
  Cinema: Clapperboard,
  Outdoors: Trees,
};
const colors = [
  "#c268dc",
  "#f4be00",
  "#dd8b24",
  "#538bff",
  "#ff8d03",
  "#ff75a8",
  "#91bd34",
  "#c5b830",
  "#39be59",
  "#3db6d9",
  "#57b7c4",
  "#9874ee",
];
const groups = [
  [
    "Sound Society",
    "Live bands, open mics and festival nights for music lovers.",
    "Music",
  ],
  [
    "Build Club",
    "Meet developers, founders and people building new products.",
    "Tech",
  ],
  ["Run Together", "Find your pace at local runs and races.", "Sports"],
  [
    "After Hours",
    "Stand-up shows and new voices on the comedy circuit.",
    "Comedy",
  ],
  [
    "The Stage Door",
    "Plays and live performances from local theatre groups.",
    "Theatre",
  ],
  ["Screen Club", "Share a screening with fellow film fans.", "Cinema"],
  ["Trail Seekers", "Spend a weekend exploring the outdoors.", "Outdoors"],
];
type LandingProps = {
  children: import("react").ReactNode;
  register: () => void;
  events: EventItem[];
  name?: string;
  account: () => void;
  create: () => void;
  discover: (category?: string) => void;
  book: (item: EventItem) => void;
  install: () => void;
};
function Invitations() {
  return (
    <div aria-hidden="true" className="invites">
      {Array.from({ length: 11 }, (_, i) => (
        <div key={i} className={"invite tile" + i}>
          <div
            style={{
              backgroundPosition:
                ((i % 4) * 100) / 3 + "% " + Math.floor(i / 4) * 50 + "%",
            }}
          />
        </div>
      ))}
    </div>
  );
}
export function Landing({
  children,
  register,
  events,
  name,
  account,
  create,
  discover,
  book,
  install,
}: LandingProps) {
  const categories = [
    ...new Set([...events.map((e) => e.category), ...Object.keys(icons)]),
  ].slice(0, 12);
  return (
    <main className="landing">
      <section className="opening">
        <div className="topline">
          <span>✦ Passline</span>
          <div>
            <button onClick={() => discover()}>Explore</button>
            <button onClick={account}>{name || "Sign In"}</button>
            {!name && <button onClick={register}>Sign up</button>}
          </div>
        </div>
        <Invitations />
        <div className="pitch">
          <div className="wordmark">
            Passline<sup>✦</sup>
          </div>
          <h1>
            Delightful
            <br /> events
            <br /> <span className="sunset">start here</span>
          </h1>
          <p>
            From <button onClick={() => discover("Sports")}>run clubs</button>{" "}
            to <button onClick={() => discover("Tech")}>launch parties</button>{" "}
            and <button onClick={() => discover("Music")}>live shows,</button>{" "}
            Passline makes every event feel effortless.
          </p>
          <button className="create" onClick={create}>
            Create Your First Event
          </button>
          <button className="explore" onClick={() => discover()}>
            Discover Events <ArrowRight />
          </button>
        </div>
      </section>
      <div className="wrap">{children}</div>
      <div className="directory">
        {events.length > 0 && (
          <section>
            <h2>Upcoming Major Events</h2>
            <div className="directory-grid">
              {events
                .filter((e) => e.seats > 0)
                .slice(0, 4)
                .map((e) => (
                  <button key={e.id} className="major" onClick={() => book(e)}>
                    <img src={"/" + e.image + ".jpg"} alt="" />
                    <div>
                      <b>{e.name}</b>
                      <small>
                        {day(e.date)} · {e.venue.split(",").at(-1)}
                      </small>
                    </div>
                  </button>
                ))}
            </div>
          </section>
        )}
        <section>
          <h2>Explore Global Communities</h2>
          <div className="directory-grid">
            {groups.map(([title, description, category], i) => {
              const Icon = icons[category];
              return (
                <button
                  key={title}
                  className="community"
                  onClick={() => discover(category)}
                >
                  <span style={{ background: colors[i] }}>
                    <Icon />
                  </span>
                  <b>{title}</b>
                  <small>{description}</small>
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <h2>Browse by Category</h2>
          <div className="directory-grid">
            {categories.map((category, i) => {
              const Icon = icons[category] ?? CalendarDays;
              return (
                <button
                  key={category}
                  className="category"
                  onClick={() => discover(category)}
                >
                  <Icon color={colors[i]} />
                  {category}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <section className="farewell">
        <h2 className="sunset">
          Your next unforgettable
          <br /> memory awaits.
        </h2>
        <div>
          <button onClick={() => discover()}>Discover Events</button>
          <button onClick={install}>Get the App</button>
        </div>
      </section>
    </main>
  );
}
