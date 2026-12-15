"use client";

import { Auth, Receipt } from "./auth";
import { Composer } from "./composer";
import { Header } from "./header";
import { Hub } from "./hub";
import { Notice, Vault } from "./vault";
import { useSection, useWishes } from "./use-wishes";

export function WishApp() {
  const section = useSection();
  const wishes = useWishes(section);
  const data = wishes.data;
  const user = data?.user;
  const hub = ["profile", "community", "explore"].includes(section);
  const account = section === "login" || section === "vault";
  const showVault = !!data && (section === "live" || (account && !!user));
  const login = account && !user && (section === "login" || !!data);

  return (
    <>
      <Composer release={wishes.release} />
      <Header section={section} name={user?.name} />
      {hub && data && <Hub section={section} wishes={wishes} />}
      <Vault
        key={user?.id}
        active={showVault}
        live={section === "live"}
        wishes={wishes}
      />
      <Receipt active={section === "heard" && !user} />
      <Auth key={String(login)} active={login} signIn={wishes.signIn} />
      {!showVault && <Notice wishes={wishes} />}
    </>
  );
}
