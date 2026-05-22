import Link from "next/link";
import { AdminBuilder } from "@/components/AdminBuilder";
import { SetupNotice } from "@/components/SetupNotice";

export default function AdminPage() {
  return (
    <main className="workspace">
      <header className="topbar">
        <Link href="/" className="back-link">Home</Link>
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Test Builder</h1>
        </div>
      </header>
      <SetupNotice />
      <AdminBuilder />
    </main>
  );
}
