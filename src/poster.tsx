import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function Masthead() {
  return (
    <h1 aria-label="Passline" className="masthead">
      <span aria-hidden>Pass</span>
      <svg aria-hidden viewBox="0 0 31 14" fill="currentColor">
        <path
          fillRule="evenodd"
          d="M0 0H1.5V12.5H4V14H1V13H0Z M6 0H8V2H6ZM6 4H7.5V14H6Z M10 4H11.5V5H13V4H18V5H19V6H20V14H18.5V6.5H17.5V5.5H13.5V6.5H11.5V14H10Z M24 4H29V5H30V6H31V10H23.5V11.5H24.5V12.5H28.5V11.5H30V13H29V14H24V13H23V12H22V6H23V5H24ZM23.5 8.5H29.5V6.5H28.5V5.5H24.5V6.5H23.5Z"
        />
      </svg>
      <sup>™</sup>
    </h1>
  );
}

export function Globe() {
  return (
    <svg
      viewBox="0 0 140 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
      className="orbit"
    >
      <g transform="rotate(24 70 60)">
        <circle cx="70" cy="60" r="51" />
        {[18, 35, 46].map((r) => (
          <ellipse key={r} cx="70" cy="60" rx={r} ry="51" />
        ))}
        <path d="M70 9V111M19 60H121M22 43H118M22 77H118M32 26H108M32 94H108" />
      </g>
      <ellipse cx="70" cy="60" rx="73" ry="18" transform="rotate(-30 70 60)" />
      <path
        fill="currentColor"
        d="M112 14Q112 28 126 28Q112 28 112 42Q112 28 98 28Q112 28 112 14"
      />
    </svg>
  );
}

function paint(ctx: CanvasRenderingContext2D, t: number) {
  ctx.fillStyle = "#06170e";
  ctx.fillRect(0, 0, 600, 360);
  ctx.fillStyle = "#33ea78";
  for (let i = 0; i < 47; i++) {
    const x = (i * 197) % 597,
      y = (i * i * 13) % 160;
    ctx.fillRect(x, y, 1.6, 1.6);
    if (i % 8 === 0) {
      ctx.fillRect(x - 4, y, 10, 1.5);
      ctx.fillRect(x, y - 4, 1.5, 10);
    }
  }
  ctx.strokeStyle = "#022614";
  ctx.lineWidth = 1.6;
  for (let j = 0; j < 17; j++) {
    const r = 35 + j * 0.68;
    for (let i = -3; i < 17; i++) {
      const x = i * 49 + (j % 2) * 24 + 12 * Math.sin(j * 0.47 + t);
      const y =
        166 +
        16 * j +
        53 * Math.sin(x * 0.0105 + j * 0.24 + t * 0.6) -
        48 * Math.exp(-(((x - 390 + j * 4) / 140) ** 2)) +
        7 * Math.sin(x * 0.027 + j * 0.47 + t);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
export function Waves() {
  const ref = useRef<HTMLCanvasElement>(null);
  const time = useRef(0);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    paint(ctx, time.current);
    if (paused) return;
    let frame = 0,
      last = 0;
    function tick(now: number) {
      if (now - last >= 40) {
        time.current += Math.min(now - last, 80) * 0.00042;
        paint(ctx, time.current);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [paused]);
  return (
    <div className="waves">
      <canvas aria-hidden width="1200" height="720" ref={ref} />
      <button
        onClick={() => pause(!paused)}
        aria-label={paused ? "Play animation" : "Pause animation"}
      >
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}

const digits = [
  "1111110",
  "0110000",
  "1101101",
  "1111001",
  "0110011",
  "1011011",
  "1011111",
  "1110000",
  "1111111",
  "1111011",
];
// Code 128 B for PL-BLR, including the check character and stop pattern.
const cityModules =
  "11010010000111011101101000110111010011011100100010110001000110111011000101110100011001001100011101011";
export function CityBarcode() {
  return (
    <svg
      className="city-code"
      role="img"
      aria-label="Bengaluru code PL-BLR"
      viewBox="0 0 123 26"
    >
      <rect width="123" height="26" rx="2" fill="#e1f6e7" />
      <g fill="#06170e" shapeRendering="crispEdges">
        {Array.from(cityModules.matchAll(/1+/g), (match) => (
          <rect
            key={match.index}
            x={11 + match.index!}
            y={3}
            width={match[0].length}
            height={20}
          />
        ))}
      </g>
    </svg>
  );
}
export function SeatDisplay({ count }: { count: number }) {
  const value = String(count);
  const display = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = display.current!;
    const observer = new IntersectionObserver(
      ([entry]) => node.classList.toggle("lit", entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="matrix" ref={display}>
      <svg
        role="img"
        aria-label={value + " available tickets"}
        viewBox={`0 0 ${6 * value.length} 7`}
      >
        {value.split("").map((char, i) => (
          <g key={i + char} transform={`translate(${6 * i} 0)`}>
            {Array.from({ length: 35 }, (_, index) => {
              const col = index % 5,
                row = Math.floor(index / 5);
              const segment =
                row === 0
                  ? 0
                  : row === 6
                    ? 3
                    : row === 3
                      ? 6
                      : col === 0
                        ? row < 3
                          ? 5
                          : 4
                        : col === 4
                          ? row < 3
                            ? 1
                            : 2
                          : -1;
              if (digits[Number(char)][segment] !== "1") return null;
              return (
                <rect
                  key={index}
                  style={{ animationDelay: (i * 6 + col + row) * 28 + "ms" }}
                  x={col + 0.1}
                  y={row + 0.1}
                  width=".8"
                  height=".8"
                  rx=".23"
                  fill={["#6dd5ad", "#36cd92", "#a2f2cf"][index % 3]}
                />
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}
