import { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cake,
  Heart,
  Martini,
  Pencil,
  Star,
  Disc3,
  Flame,
  Leaf,
  Sun,
} from "lucide-react";
import { Modal } from "./forms";
import "@fontsource/anton/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "./invites.css";

export type Idea = { name: string; category: string; image: number };
const ideas: Idea[] = [
  { name: "Birthday Party", category: "Family", image: 2 },
  { name: "Backyard BBQ", category: "Food & Drink", image: 12 },
  { name: "Poker Night", category: "Games", image: 12 },
  { name: "Run Club", category: "Sports", image: 11 },
  { name: "Thanksgiving", category: "Family", image: 12 },
  { name: "Cocktail Hour", category: "Food & Drink", image: 12 },
  { name: "Wedding Celebration", category: "Family", image: 2 },
  { name: "Creative Workshop", category: "Arts & Culture", image: 4 },
  { name: "Hackathon", category: "Tech", image: 4 },
  { name: "Book Talk", category: "Books", image: 4 },
  { name: "Back to the 90s", category: "Music", image: 13 },
];
function Design({ index }: { index: number }) {
  const layouts = [
    <>
      <b>
        it's my
        <br />
        birthday!
      </b>
      <Cake />
      <i>✧</i>
    </>,
    <>
      <b>BBQ</b>
      <svg
        viewBox="0 0 100 60"
        fill="#172737"
        stroke="#ffe6bd"
        strokeWidth="1.5"
      >
        <path d="M29 58L44 28H56L71 58H64L50 33L36 58Z" />
        <path d="M43 9V4H57V9M25 24C25 3 75 3 75 24ZM24 26C24 51 76 51 76 26Z" />
        <circle cx="31" cy="55" r="4" />
        <path d="M30 20Q34 13 43 12M65 30Q62 36 57 37" fill="none" />
      </svg>
      <Flame />
    </>,
    <>
      <b>Poker</b>
      <strong>NIGHT</strong>
      {["♠", "♥", "♣", "♦"].map((s) => (
        <i key={s}>{s}</i>
      ))}
    </>,
    <>
      <b>LET’S RUN</b>
      <svg
        viewBox="0 0 100 70"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {[0, 1, 2].map((i) => (
          <g
            key={i}
            transform={`translate(${i * 33 + 2} ${i === 1 ? 3 : 14}) scale(.78)`}
          >
            <circle cx="31" cy="7" r="6" fill="currentColor" stroke="none" />
            <path d="M6 27L17 16L26 17L34 29L43 23M26 17L17 37L33 46L36 61M17 37L9 51L-4 49" />
            <path d="M23 20L17 33" strokeWidth="11" />
          </g>
        ))}
      </svg>
    </>,
    <>
      <Sun />
      <Leaf />
      <b>Happy</b>
      <strong>
        THANKS
        <br />
        GIVING
      </strong>
    </>,
    <>
      <b>Cocktail Hour</b>
      <Martini />
      <span>✦</span>
    </>,
    <>
      <b>
        Love is
        <br />
        in the air
      </b>
      <Heart />
      <Heart />
      <span>✧</span>
    </>,
    <>
      <Pencil />
      <Star />
      <Star />
      <b>WORKSHOP</b>
    </>,
    <>
      {"HACK".split("").map((c) => (
        <i key={c}>{c}</i>
      ))}
    </>,
    <>
      <b>
        BOOK
        <br />
        TALK
      </b>
    </>,
    <>
      <Disc3 />
      <b>
        BACK TO
        <br />
        THE 90s
      </b>
    </>,
  ];
  return (
    <span aria-hidden className={"print art" + index}>
      {layouts[index]}
    </span>
  );
}
export function Invitations({ create }: { create: (idea: Idea) => void }) {
  const [current, setCurrent] = useState<number | null>(null);
  return (
    <>
      <div className="invites">
        {ideas.map(({ name }, i) => (
          <button
            type="button"
            key={name}
            aria-label={"Preview " + name}
            aria-haspopup="dialog"
            className={"invite tile" + i}
            onClick={() => setCurrent(i)}
          >
            <Design index={i} />
          </button>
        ))}
      </div>
      {current !== null && (
        <Modal title={ideas[current].name} close={() => setCurrent(null)}>
          <div className="design-view">
            <button
              aria-label="Previous invitation"
              onClick={() =>
                setCurrent((current + ideas.length - 1) % ideas.length)
              }
            >
              <ChevronLeft />
            </button>
            <div>
              <Design index={current} />
            </div>
            <button
              aria-label="Next invitation"
              onClick={() => setCurrent((current + 1) % ideas.length)}
            >
              <ChevronRight />
            </button>
          </div>
          <button
            className="primary use-idea"
            onClick={() => {
              setCurrent(null);
              create(ideas[current]);
            }}
          >
            Create a similar event <ArrowRight />
          </button>
        </Modal>
      )}
    </>
  );
}
