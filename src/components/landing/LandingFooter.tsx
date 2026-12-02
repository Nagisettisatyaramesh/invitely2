import Link from "next/link";
import { ArrowUp } from "lucide-react";
import styles from "@/app/landing.module.css";

// Section links point at the home page, so they work from every page that shows the footer.
const columns: { title: string; links: [string, string][] }[] = [
  {
    title: "Templates",
    links: [
      ["Weddings", "/templates?type=wedding"],
      ["Birthdays", "/templates?type=birthday"],
      ["Corporate events", "/templates?type=corporate"],
      ["Other celebrations", "/templates?type=celebration"],
      ["All templates", "/templates"],
    ],
  },
  {
    title: "Product",
    links: [
      ["How it works", "/#how"],
      ["Features", "/#features"],
      ["Pricing", "/#pricing"],
      ["FAQ", "/#faq"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ],
  },
];

export function LandingFooter() {
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <footer className={styles.footer}>
      <div className={`${styles.shell} ${styles.footerInner}`}>
        <div className={styles.footerIntro}>
          <p>Beautiful invitations. One simple link.</p>
          {contact && <a className={styles.footerContact} href={`mailto:${contact}`}>{contact}</a>}
        </div>
        {columns.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(([label, href]) => (
              <Link key={href} href={href}>{label}</Link>
            ))}
          </nav>
        ))}
        <div className={styles.footerBottom}>
          <Link href="/" aria-label="Invitely home" className={styles.footerWordmark}>invitely<span>.</span></Link>
          <div className={styles.footerUtilities}>
            <p>© {new Date().getUTCFullYear()} Invitely</p>
            <p>Animated emoji: <a href="https://googlefonts.github.io/noto-emoji-animation/" target="_blank" rel="noopener noreferrer">Noto Emoji</a> by Google, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></p>
            <a href="#" className={styles.footerTop}>Back to top <ArrowUp size={15} aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
