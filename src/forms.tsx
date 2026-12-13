import type { Idea } from "./invites";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { local, type Filters, type EventItem } from "./lib";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="title"
    >
      <div className="flex justify-between gap-2">
        <h2 id="title">{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function FilterFields({
  filters: f,
  reset,
}: {
  filters: Filters;
  reset: () => void;
}) {
  return (
    <>
      <div className="pair">
        <label>
          From
          <input type="date" name="from" defaultValue={f.from} />
        </label>
        <label>
          To
          <input type="date" name="to" defaultValue={f.to} />
        </label>
      </div>
      <div className="pair">
        <label>
          Min price (₹)
          <input
            name="minPrice"
            type="number"
            min="0"
            step=".01"
            defaultValue={f.minPrice}
          />
        </label>
        <label>
          Max price (₹)
          <input
            name="maxPrice"
            type="number"
            min="0"
            step=".01"
            defaultValue={f.maxPrice}
          />
        </label>
      </div>
      <label>
        Sort by
        <select name="sort" defaultValue={f.sort}>
          <option value="">Soonest first</option>
          <option value="asc">Price, low to high</option>
          <option value="desc">Price, high to low</option>
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="available" defaultChecked={f.available} />
        Hide sold out events
      </label>
      <button className="primary">Apply filters</button>
      <button type="button" onClick={reset}>
        Reset filters
      </button>
    </>
  );
}
export function EventFields({
  event: e,
  idea,
}: {
  event?: EventItem;
  idea?: Idea;
}) {
  return (
    <>
      <label>
        Event name
        <input required name="name" defaultValue={e?.name ?? idea?.name} />
      </label>
      <div className="pair">
        <label>
          Code
          <input required name="code" defaultValue={e?.code} />
        </label>
        <label>
          Category
          <input
            name="category"
            required
            defaultValue={e?.category ?? idea?.category}
          />
        </label>
      </div>
      <label>
        Description
        <textarea
          name="description"
          maxLength={1500}
          defaultValue={e?.description}
        />
      </label>
      <label>
        Venue and city
        <input name="venue" required defaultValue={e?.venue} />
      </label>
      <label>
        Start time (IST)
        <input
          name="date"
          type="datetime-local"
          required
          defaultValue={e && local(e.date)}
        />
      </label>
      <div className="pair">
        <label>
          Price (₹)
          <input
            name="price"
            required
            type="number"
            min="0"
            step=".01"
            defaultValue={e?.price}
          />
        </label>
        {!e && (
          <label>
            Seats
            <input name="seats" type="number" min="0" required />
          </label>
        )}
        <label>
          Photo
          <select name="image" defaultValue={e?.image ?? idea?.image}>
            {[
              "Concert",
              "Crowd",
              "Stage",
              "Tech",
              "Cinema",
              "Festival",
              "Lights",
              "Comedy",
              "Cycling",
              "Mountains",
              "Running",
              "Drinks",
              "DJ",
              "Singer",
              "Theatre",
            ].map((title, i) => (
              <option key={i} value={i + 1}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button className="primary">Save event</button>
    </>
  );
}
