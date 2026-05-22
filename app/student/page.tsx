import Link from "next/link";
import { SetupNotice } from "@/components/SetupNotice";
import { StudentExam } from "@/components/StudentExam";

export default function StudentPage() {
  return (
    <main className="workspace">
      <header className="topbar">
        <Link href="/" className="back-link">Home</Link>
        <div>
          <p className="eyebrow">Student</p>
          <h1>Speaking Exam</h1>
        </div>
      </header>
      <SetupNotice />
      <StudentExam />
    </main>
  );
}
