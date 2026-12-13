import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import {
  ArrowRight,
  Check,
  Download,
  MapPin,
  CalendarDays,
  Minus,
  Plus,
  Ticket,
  ShieldCheck,
  TicketX,
} from "lucide-react";
import {
  type Booking,
  type EventItem,
  day,
  time,
  money,
  format,
  started,
} from "./lib";

const fullDate = (s: string) =>
  format(s, { month: "short", day: "numeric", year: "numeric" });
export const refCode = (b: Booking) =>
  "PL-" + b.reference.slice(0, 8).toUpperCase() + "-" + b.id;
const verifyURL = (b: Booking) => location.origin + "/#/verify/" + b.reference;

export function Verify() {
  const { reference } = useParams();
  const { data, isPending, error } = useQuery({
    queryKey: ["verify", reference],
    queryFn: async () => {
      const r = await fetch("/api/tickets/" + encodeURIComponent(reference!));
      if (!r.ok)
        throw Error(
          r.status === 404 ? "Unknown ticket" : "Unable to verify ticket",
        );
      return r.json();
    },
    retry: false,
    refetchInterval: 10000,
  });
  return (
    <main className="verify">
      <section>
        <b>Passline</b>
        {data?.valid ? <Check /> : <TicketX />}
        <h2>
          {isPending
            ? "Checking ticket…"
            : error
              ? error.message
              : data.valid
                ? "Valid ticket"
                : data.status === "cancelled"
                  ? "Ticket cancelled"
                  : "Event started"}
        </h2>
        {data && (
          <>
            <h3>{data.name}</h3>
            <p>
              {fullDate(data.date)} · {time(data.date)} IST
            </p>
            <p>Admits {data.tickets}</p>
          </>
        )}
        <a href="/">Explore Passline</a>
      </section>
    </main>
  );
}

export function EventSummary({ item: e }: { item: EventItem | Booking }) {
  return (
    <div className="summary">
      <img src={"/" + e.image + ".jpg"} alt="" />
      <div>
        <h3>{e.name}</h3>
        <p>
          <CalendarDays />
          {day(e.date)} · {time(e.date)} IST
        </p>
        <p>
          <MapPin />
          {e.venue}
        </p>
      </div>
    </div>
  );
}

type Stage = "book" | "review" | "checkout";
export function Reservation({
  e,
  stage,
  qty,
  set,
  back,
  signedIn,
  login,
}: {
  e: EventItem;
  stage: Stage;
  qty: number;
  set: (n: number) => void;
  back: () => void;
  signedIn: boolean;
  login: () => void;
}) {
  const total = money(e.price * qty);
  return (
    <div className="flow">
      <EventSummary item={e} />
      {stage === "book" ? (
        <>
          <div className="pairline">
            <span className="tag">{e.category}</span>
            <span>{e.seats} available</span>
          </div>
          <p>{e.description || "General admission at " + e.venue + "."}</p>
          <div className="pairline">
            <div>
              <strong>{money(e.price)}</strong> / person
            </div>
            <div className="counter">
              <button
                type="button"
                aria-label="Remove ticket"
                disabled={qty <= 1}
                onClick={() => set(qty - 1)}
              >
                <Minus />
              </button>
              {qty}
              <button
                type="button"
                aria-label="Add ticket"
                disabled={qty >= e.seats}
                onClick={() => set(qty + 1)}
              >
                <Plus />
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="pairline">
            <span>General admission</span>
            <b>
              {qty} × {money(e.price)}
            </b>
          </div>
          <div className="pairline">
            <span>Subtotal</span>
            <b>{total}</b>
          </div>
          {stage === "checkout" && (
            <p className="notice">
              <ShieldCheck />
              Demo checkout. No payment will be taken. Confirming reserves your
              tickets immediately.
            </p>
          )}
        </>
      )}
      <div className="pairline total">
        <b>Total</b>
        <strong>{total}</strong>
      </div>
      {signedIn ? (
        <button className="primary" disabled={started(e.date) || qty > e.seats}>
          {stage === "book"
            ? "Book tickets"
            : stage === "review"
              ? "Continue to checkout"
              : "Confirm booking"}
          <ArrowRight />
        </button>
      ) : (
        <button type="button" className="primary" onClick={login}>
          Sign in to book
        </button>
      )}
      {stage !== "book" && (
        <button type="button" onClick={back}>
          Back
        </button>
      )}
    </div>
  );
}

export function Confirmation({
  b,
  view,
  home,
}: {
  b: Booking;
  view: () => void;
  home: () => void;
}) {
  return (
    <div className="flow complete">
      <span>
        <Check />
      </span>
      <h2>Booking confirmed</h2>
      <div>
        <h3>{b.name}</h3>
        <p>
          {fullDate(b.date)} · {time(b.date)} IST
        </p>
        <p>{b.venue}</p>
      </div>
      <b>{refCode(b)}</b>
      <button type="button" className="primary" onClick={view}>
        <Ticket />
        See your ticket
      </button>
      <button type="button" onClick={home}>
        Go to home
      </button>
    </div>
  );
}

async function download(b: Booking, qr: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: [400, 720] });
  const img = new Image();
  img.src = "/" + b.image + ".jpg";
  await img.decode();
  // Canvas preserves local currency symbols and international venue names.
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 2160;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(3, 3);
  ctx.fillStyle = "#082418";
  ctx.fillRect(0, 0, 400, 720);
  const crop = Math.min(img.width / 2, img.height);
  ctx.drawImage(
    img,
    (img.width - 2 * crop) / 2,
    (img.height - crop) / 2,
    2 * crop,
    crop,
    0,
    0,
    400,
    200,
  );
  ctx.textAlign = "center";
  const line = (text: string, y: number, size = 15, color = "white") => {
    ctx.font = "600 " + size + "px sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(text, 200, y, 364);
  };
  line("Passline   /   CONFIRMED", 232, 14, "#61efa7");
  line(b.name, 272, 24);
  line(fullDate(b.date) + " · " + time(b.date) + " IST", 304);
  line(b.venue, 334);
  line("Admits " + b.tickets + "   ·   " + money(b.total), 369);
  line(refCode(b), 406, 18, "#61efa7");
  line("Scan to verify current booking status", 670, 13);
  line("Present this pass for your whole group.", 693, 12);
  doc.addImage(canvas.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 400, 720);
  doc.addImage(qr, "PNG", 94, 432, 212, 212);
  doc.save(refCode(b) + ".pdf");
}

export function Pass({ b, history }: { b: Booking; history: () => void }) {
  const { data: qr, error } = useQuery({
    queryKey: ["qr", b.reference],
    queryFn: () =>
      QRCode.toDataURL(verifyURL(b), {
        width: 636,
        margin: 4,
        errorCorrectionLevel: "M",
      }),
  });
  const [busy, setBusy] = useState(false),
    [failed, fail] = useState(false);
  const valid = b.status === "confirmed" && !started(b.date);
  return (
    <div className="flow">
      <div className={valid ? "pass confirmed-pass" : "pass"}>
        <EventSummary item={b} />
        <div className="pairline">
          <span>{fullDate(b.date)}</span>
          <b>
            {b.tickets} × {money(b.unitPrice)}
          </b>
        </div>
        <div className="pairline">
          <span>
            {valid
              ? "Confirmed"
              : b.status === "cancelled"
                ? "Cancelled"
                : "Event started"}
          </span>
          <b>{money(b.total)}</b>
        </div>
        <div className="stub">
          {valid && qr && <img src={qr} alt="Booking QR code" />}
          <b>{refCode(b)}</b>
        </div>
      </div>
      {valid && (
        <button
          type="button"
          className="primary"
          disabled={!qr || busy}
          onClick={async () => {
            setBusy(true);
            fail(false);
            try {
              await download(b, qr!);
            } catch {
              fail(true);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download />
          {busy ? "Preparing PDF…" : "Download ticket"}
        </button>
      )}
      {(failed || error) && (
        <p role="alert">Could not prepare the ticket. Please try again.</p>
      )}
      <button type="button" onClick={history}>
        View my bookings
      </button>
    </div>
  );
}
