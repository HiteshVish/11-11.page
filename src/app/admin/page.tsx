import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/icons";
import { currentUser } from "@/server/auth";
import { AdminDashboard } from "./AdminDashboard";
import { Access, SignOut } from "./Access";
import styles from "./admin.module.css";

export const metadata: Metadata = {
  title: "Admin dashboard | 11:11",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AdminPage() {
  const user = await currentUser();

  return (
    <main className={styles.sky}>
      <div className={styles.top}>
        <Link
          href="/"
          className="brand"
          aria-label="11:11 home"
          prefetch={false}
        >
          <BrandMark />
          <span>11:11</span>
        </Link>
        {user && <SignOut name={user.name} />}
      </div>
      {user?.admin ? <AdminDashboard /> : <Access signedIn={!!user} />}
    </main>
  );
}
