import { Plus } from "lucide-react";
import styles from "@/app/landing.module.css";

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className={styles.accordion}>
      {items.map(({ q, a }) => (
        <details key={q} name="invitely-faq">
          <summary>{q}<Plus size={19} strokeWidth={1.6} aria-hidden="true" /></summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}
