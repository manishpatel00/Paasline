import { CityBarcode } from "./poster";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MapPin,
  Ticket,
  UserRound,
} from "lucide-react";
import { api, day, time, type Session, type EventItem } from "./lib";
import "./auth.css";

const credentials = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your full name")
    .max(60, "Use at most 60 characters")
    .optional(),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .refine(
      (s) => new TextEncoder().encode(s).length <= 72,
      "Use at most 72 bytes",
    ),
});
type Credentials = z.infer<typeof credentials>;
type AuthProps = {
  signup: boolean;
  feature?: EventItem;
  returning: boolean;
  finish: (account: Session) => void;
  back: () => void;
  switchMode: () => void;
};
export function AuthPage({
  signup,
  feature,
  returning,
  finish,
  back,
  switchMode,
}: AuthProps) {
  const [visible, show] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Credentials>({ resolver: zodResolver(credentials) });
  const title = signup ? "Create your account" : "Welcome back";
  useEffect(() => {
    const old = document.title;
    document.title = title + " · Passline";
    return () => {
      document.title = old;
    };
  }, [title]);
  const submit = handleSubmit(async (values) => {
    try {
      const result: Session = await api(
        signup ? "auth/register" : "auth/login",
        values,
      );
      localStorage.setItem("session", JSON.stringify(result));
      finish(result);
    } catch (e) {
      setError("root", {
        message:
          e instanceof TypeError
            ? "Could not reach Passline. Check your connection and try again."
            : (e as Error).message,
      });
    }
  });
  function field(key: keyof Credentials, title: string, placeholder: string) {
    const Icon =
      key === "name" ? UserRound : key === "email" ? Mail : LockKeyhole;
    const password = key === "password";
    return (
      <div className="auth-field">
        <label htmlFor={key}>{title}</label>
        <div>
          <Icon />
          <input
            id={key}
            {...register(key)}
            required
            aria-invalid={!!errors[key]}
            aria-describedby={errors[key] ? key + "-error" : undefined}
            autoComplete={
              password ? (signup ? "new-password" : "current-password") : key
            }
            type={
              password && !visible
                ? "password"
                : key === "email"
                  ? "email"
                  : "text"
            }
            placeholder={placeholder}
          />
          {password && (
            <button
              type="button"
              onClick={() => show(!visible)}
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          )}
        </div>
        {errors[key] && (
          <small id={key + "-error"} role="alert">
            {errors[key].message}
          </small>
        )}
      </div>
    );
  }
  return (
    <main className="auth-page">
      {signup ? (
        <section className="welcome-art">
          <div className="auth-brand">
            <Ticket />
            Passline
          </div>
          <div className="welcome-pass">
            <div className="pass-head">
              <Ticket /> Passline <span>✦</span>
            </div>
            <img alt="" src={"/" + (feature?.image ?? 1) + ".jpg"} />
            <div className="pass-event">
              <small>{returning ? "Your selection" : "Featured event"}</small>
              <h2>{feature?.name ?? "Live music"}</h2>
              {feature && (
                <p>
                  {day(feature.date)} · {time(feature.date)}
                  <br />
                  {feature.venue}
                </p>
              )}
            </div>
            <div className="tear">
              <span>
                BENGALURU
                <br />
                IN
              </span>
              <CityBarcode />
            </div>
          </div>
        </section>
      ) : (
        <section className="auth-art">
          <img
            className="venue-photo"
            src={
              returning && feature
                ? "/" + feature.image + ".jpg"
                : "/crowd.webp"
            }
            alt=""
            fetchPriority="high"
          />
          <div className="auth-brand">
            <Ticket />
            Passline
          </div>
          {feature && (
            <div className="auth-caption">
              <span className="pass-label">
                {returning ? "Your selection" : "Featured event"}
              </span>
              <h2>{feature.name}</h2>
              <p>
                <CalendarDays />
                {day(feature.date)} · {time(feature.date)}
              </p>
              <p>
                <MapPin />
                {feature.venue}
              </p>
            </div>
          )}
        </section>
      )}
      <section className="auth-panel">
        <button
          className="auth-back"
          type="button"
          disabled={isSubmitting}
          onClick={back}
        >
          <ArrowLeft /> {returning ? "Back to event" : "Back to events"}
        </button>
        <form noValidate onSubmit={submit}>
          <h1>
            {title}
            <span aria-hidden="true">.</span>
          </h1>
          <p>
            {returning
              ? "Continue to your reservation for " + feature?.name + "."
              : signup
                ? "Book events and keep all your tickets in one place."
                : "Sign in to manage your bookings and tickets."}
          </p>
          <fieldset disabled={isSubmitting}>
            {signup && field("name", "Full name", "Your name")}
            {field("email", "Email", "you@example.com")}
            {field(
              "password",
              "Password",
              signup ? "At least 8 characters" : "Enter your password",
            )}
            {errors.root && (
              <p className="auth-error" role="alert">
                {errors.root.message}
              </p>
            )}
            <button type="submit" className="primary">
              {isSubmitting ? "Please wait…" : signup ? "Sign up" : "Sign in"}
              <ArrowRight />
            </button>
          </fieldset>
          <div className="auth-toggle">
            {signup ? "Already have an account?" : "New to Passline?"}{" "}
            <button type="button" disabled={isSubmitting} onClick={switchMode}>
              {signup ? "Sign in" : "Create account"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
