import Link from "next/link";
import { ClipboardList, GraduationCap, Headphones } from "lucide-react";

const portals = [
  {
    title: "Admin Panel",
    description: "Create tests, add questions, upload native speaker audio, and set timings.",
    href: "/admin",
    icon: ClipboardList,
  },
  {
    title: "Student Panel",
    description: "Enter a test code, hear each question, prepare, record, and submit answers.",
    href: "/student",
    icon: Headphones,
  },
  {
    title: "Teacher Panel",
    description: "Review submitted answers, listen to recordings, score, and leave feedback.",
    href: "/teacher",
    icon: GraduationCap,
  },
];

export default function Home() {
  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">IELTS / Multilevel speaking MVP</p>
          <h1>Computer-based English speaking exams</h1>
          <p className="hero-copy">
            A simple Supabase-backed platform for creating speaking tests, recording student answers,
            and reviewing submissions.
          </p>
        </div>
      </section>

      <section className="portal-grid" aria-label="Portals">
        {portals.map((portal) => {
          const Icon = portal.icon;
          return (
            <Link className="portal-card" href={portal.href} key={portal.href}>
              <span className="icon-shell">
                <Icon size={24} aria-hidden />
              </span>
              <span>
                <strong>{portal.title}</strong>
                <span>{portal.description}</span>
              </span>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
