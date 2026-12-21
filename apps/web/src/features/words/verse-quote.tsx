import Link from "next/link";
import type { VerseQuote as VerseQuoteData } from "@/content/get-word-study";

export function VerseQuote({ verse, children }: { verse: VerseQuoteData; children?: React.ReactNode }) {
  return (
    <blockquote className="m-0 mt-3.5 max-w-160 border-l-2 border-rule-2 pl-4">
      <p className="m-0 font-head text-quote-window font-light text-ink italic opsz-24 guillemets">{verse.text}</p>
      <Link href={verse.href} className="link-page hit-44 mt-1.5 inline-block text-ui-sm">
        {verse.reference}
      </Link>
      {children}
    </blockquote>
  );
}
