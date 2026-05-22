import Link from "next/link";
import { SetupNotice } from "@/components/SetupNotice";
import { TeacherReview } from "@/components/TeacherReview";

export default function TeacherPage() {
  return (
    <main className="workspace">
      <header className="topbar">
        <Link href="/" className="back-link">Home</Link>
        <div>
          <p className="eyebrow">Teacher</p>
          <h1>Review Submissions</h1>
        </div>
      </header>
      <SetupNotice />
      <TeacherReview />
    </main>
  );
}
