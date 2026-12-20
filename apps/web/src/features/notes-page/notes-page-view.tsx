import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageHeader } from "@/components/page-header";
import { PageMain } from "@/components/page-main";
import { getUiText } from "@/content/ui-text/get-ui-text";
import { NotesPage } from "@/features/notes-page/notes-page";
import { savedStateScript } from "@/features/notes-page/saved-state";
import { currentLocale } from "@/lib/current-locale";

export async function NotesPageView() {
  const locale = await currentLocale();
  const text = getUiText(locale);
  const labels = text.notesPage;
  const colors = text.reader.highlight.colors;
  const colorNames = {
    yellow: colors.yellow,
    green: colors.green,
    sky: colors.sky,
    pink: colors.pink,
    orange: colors.orange,
  };
  return (
    <PageMain rail>
      <script dangerouslySetInnerHTML={{ __html: savedStateScript() }} />
      <Breadcrumbs
        label={text.shell.breadcrumb}
        trail={[{ label: text.shell.tree.reference }]}
        current={labels.title}
      />
      <div>
        <div className="max-w-wide">
          <PageHeader id="top" className="mt-10" title={labels.title} lede={labels.lede} />
          <NotesPage locale={locale} text={labels} deleteText={text.reader.notes.delete} colorNames={colorNames} />
        </div>
      </div>
    </PageMain>
  );
}
