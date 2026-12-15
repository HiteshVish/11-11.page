import { useEffect, useState } from "react";
import { BrandMark } from "./icons";
import { navigate } from "./use-wishes";

function Alignment() {
  const [time, setTime] = useState("PM");
  useEffect(() => {
    function align() {
      const now = new Date();
      const minutes = now.getHours() * 60 + now.getMinutes();
      setTime(minutes >= 11 * 60 + 11 && minutes < 23 * 60 + 11 ? "PM" : "AM");
    }
    align();
    const timer = setInterval(align, 30000);
    return () => clearInterval(timer);
  }, []);
  return <div className="npill">Next Alignment &nbsp;•&nbsp; 11:11 {time}</div>;
}

const tabs = [
  [
    "home",
    "Home",
    <path key="home" d="M3.5 11L12 3.5 20.5 11V20.5H14.5V14.5H9.5V20.5H3.5Z" />,
  ],
  [
    "wish",
    "Wish",
    <path
      key="wish"
      d="M12 2l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17l-5.9 3.2 1.2-6.6L2.5 9l6.6-.9z"
    />,
  ],
  [
    "explore",
    "Explore",
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M16 8l-2.2 5.8L8 16l2.2-5.8z" />
    </>,
  ],
  [
    "profile",
    "Profile",
    <>
      <circle cx="12" cy="7.5" r="4" />
      <path d="M4 21c.8-4.5 4.3-6.5 8-6.5s7.2 2 8 6.5z" />
    </>,
  ],
] as const;

export function Header({ section, name }: { section: string; name?: string }) {
  const inHub =
    section === "profile" || section === "explore" || section === "community";
  const active = inHub
    ? section === "explore"
      ? "explore"
      : "profile"
    : "wish";
  return (
    <>
      <header>
        <button className="brand" type="button" onClick={() => navigate("")}>
          <BrandMark />
          <span>11:11</span>
        </button>
        <Alignment />
        <button
          className="vault glass"
          type="button"
          title={inHub && !name ? "Sign in to track your wishes" : "My Vault"}
          onClick={() => navigate(inHub ? "vault" : "profile")}
        >
          <span>{name || "Hitesh"}</span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="#fff"
            strokeWidth="1.2"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10.5" />
            <circle cx="12" cy="9.6" r="3.3" />
            <path d="M5.6 18.8c1.5-3 4-4 6.4-4s4.9 1 6.4 4" />
          </svg>
        </button>
      </header>
      <nav className="glass" aria-label="Main">
        {tabs.map(([id, label, shape]) => (
          <a
            key={id}
            href={"#" + id}
            aria-label={label}
            className={active === id ? "on" : undefined}
            aria-current={active === id ? "page" : undefined}
          >
            <svg viewBox="0 0 24 24">{shape}</svg>
          </a>
        ))}
      </nav>
    </>
  );
}
