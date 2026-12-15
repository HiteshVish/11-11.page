import { useState, type FormEvent } from "react";
import { Dialog } from "./dialog";
import { Spark, GoogleMark } from "./icons";
import { errorMessage, navigate, type Wishes } from "./use-wishes";
import { getDrafts } from "@/lib/drafts";

export function Receipt({ active }: { active: boolean }) {
  return (
    <Dialog
      active={active}
      dismiss={() => navigate("")}
      id="heard"
      aria-labelledby="hh"
    >
      <div className="wrap">
        <Spark className="star" />
        <h2 id="hh" tabIndex={-1} style={{ outline: 0 }}>
          The universe has heard you.
        </h2>
        <div className="rule" aria-hidden="true" />
        <p className="sub">Your wish was received at first light.</p>
        <div className="panel">
          <button
            className="pill"
            id="toLogin"
            type="button"
            onClick={() => navigate("login")}
          >
            Sign in to track your wishes
          </button>
          <button
            className="pill"
            id="guest"
            type="button"
            onClick={() => navigate("")}
          >
            Continue as guest
          </button>
          <p>
            Signing in lets you see every wish you’ve sent, all in one place.
          </p>
        </div>
      </div>
    </Dialog>
  );
}

function googleError() {
  if (typeof window === "undefined") return "";
  switch (new URLSearchParams(location.search).get("auth")) {
    case "unconfigured":
      return "Google sign-in isn’t configured. Please sign in with email.";
    case "error":
      return "Google sign-in failed. Please try again or sign in with email.";
    default:
      return "";
  }
}

export function Auth({
  active,
  signIn,
}: {
  active: boolean;
  signIn: Wishes["signIn"];
}) {
  const [email, setEmail] = useState(false);
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  function resetMessage() {
    setMessage("");
    if (googleError()) {
      sessionStorage.removeItem("1111-import");
      history.replaceState(null, "", location.pathname + location.hash);
    }
  }
  function google() {
    if (getDrafts().length) sessionStorage.setItem("1111-import", "1");
    location.assign(new URL("/api/auth/google", location.origin));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    resetMessage();
    setBusy(true);
    try {
      await signIn(register, new FormData(event.currentTarget));
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      id="auth"
      aria-labelledby="ah"
      active={active}
      dismiss={() => navigate("")}
    >
      <button
        className="x"
        type="button"
        aria-label="Back"
        onClick={() => navigate("")}
      >
        ×
      </button>
      <div className="wrap">
        <Spark className="star" />
        <h2 id="ah" tabIndex={-1} style={{ outline: 0 }}>
          Preserve your wishes forever.
        </h2>
        <div className="rule" aria-hidden="true" />
        <p className="sub">
          Sign in to keep every wish safe until first light.
        </p>
        <div className="panel">
          <button
            className="pill g"
            type="button"
            onClick={google}
            disabled={busy}
          >
            <GoogleMark />
            Continue with Google
          </button>
          <p className="alt">
            or{" "}
            <button
              className="em"
              type="button"
              aria-expanded={email}
              onClick={() => {
                resetMessage();
                setEmail(!email);
                if (!email)
                  requestAnimationFrame(() =>
                    document
                      .querySelector<HTMLInputElement>(
                        "#auth input[name=email]",
                      )
                      ?.focus(),
                  );
              }}
            >
              sign in with email
            </button>
          </p>
          <form method="post" hidden={!email} onSubmit={submit}>
            <input
              name="name"
              type="text"
              placeholder="Your name"
              aria-label="Your name"
              autoComplete="name"
              hidden={!register}
              disabled={!register}
              required={register}
              maxLength={60}
            />
            <input
              name="email"
              type="email"
              placeholder="Email address"
              aria-label="Email address"
              autoComplete="email"
              required
              maxLength={254}
            />
            <input
              name="password"
              type="password"
              placeholder="Password"
              aria-label="Password"
              autoComplete={register ? "new-password" : "current-password"}
              minLength={8}
              maxLength={256}
              required
            />
            <button className="btn main" type="submit" disabled={busy}>
              {register ? "Create account" : "Sign in"}
            </button>
          </form>
          <p id="msg" role="status">
            {message || (active && googleError())}
          </p>
          <button
            className="link"
            type="button"
            hidden={!email}
            disabled={busy}
            onClick={() => {
              resetMessage();
              setRegister(!register);
            }}
          >
            {register
              ? "Already have an account? Sign in"
              : "New here? Create an account"}
          </button>
          <p className="note">We never post anything on your behalf.</p>
        </div>
      </div>
    </Dialog>
  );
}
