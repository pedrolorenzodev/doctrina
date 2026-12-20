import type { Metadata } from "next";
import { getUiText } from "@/content/ui-text/get-ui-text";
import { NotesPageView } from "@/features/notes-page/notes-page-view";
import { currentLocale } from "@/lib/current-locale";

export async function generateMetadata(): Promise<Metadata> {
  const text = getUiText(await currentLocale()).notesPage;
  return { title: text.title, description: text.lede };
}

export default function MyNotesRoute() {
  return <NotesPageView />;
}
