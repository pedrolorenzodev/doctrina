import type { Metadata } from "next";
import { Document } from "@/components/document";
import { getSearchIndexAsset } from "@/content/search-index-asset";
import { getSiteTree } from "@/content/get-site-tree";
import { getUiText } from "@/content/ui-text/get-ui-text";
import { verseSearchText } from "@/content/ui-text/verse-search";
import { DrawerProvider } from "@/features/shell/drawer";
import { HashArrival } from "@/features/shell/hash-arrival";
import { LastPlaceRecorder } from "@/features/shell/last-place-recorder";
import { SearchDialog } from "@/features/shell/search-dialog";
import { SearchProvider } from "@/components/search-provider";
import { ShellGrid } from "@/features/shell/shell-grid";
import { Sidebar } from "@/features/shell/sidebar";
import { TitleEntrance } from "@/features/shell/title-entrance";
import { TreeCarryScript, TreeScript } from "@/features/shell/tree-script";
import { SmoothScroll } from "@/features/shell/smooth-scroll";
import { TopBar } from "@/features/shell/top-bar";
import { currentLocale } from "@/lib/current-locale";
import { shareImage, siteUrl } from "@/lib/site-url";
import { locales } from "@doctrina/core/locale";
import "@/app/globals.css";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const { site } = getUiText(locale);
  return {
    metadataBase: new URL(siteUrl),
    title: site.title,
    description: site.description,
    openGraph: {
      type: "website",
      siteName: site.title,
      title: site.title,
      description: site.description,
      locale: locale === "es" ? "es_AR" : "en_US",
      images: [{ url: shareImage.path, width: shareImage.width, height: shareImage.height, alt: site.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: site.title,
      description: site.description,
      images: [shareImage.path],
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const { shell, search } = getUiText(locale);
  const searchIndex = await getSearchIndexAsset(locale);
  const groups = await getSiteTree(locale);
  const hasTree = groups.length > 0;
  const text = {
    navLabel: shell.navLabel,
    collapseAll: shell.collapseAll,
    expand: shell.expand,
    collapse: shell.collapse,
    chapterGrid: shell.chapterGrid,
    chapterOf: shell.chapterOf,
    soon: shell.soon,
  };
  return (
    <Document lang={locale}>
      <SmoothScroll />
      <HashArrival />
      <TitleEntrance />
      <LastPlaceRecorder />
      <DrawerProvider>
        <SearchProvider indexUrl={searchIndex.url}>
          <a
            href="#content"
            className="fixed top-2 left-2 z-100 -translate-y-20 rounded-6 border border-rule-2 bg-bg flex min-h-11 items-center px-3.5 text-ui-sm font-medium text-ink no-underline transition-transform duration-150 ease-standard focus:translate-y-0"
          >
            {shell.skipToContent}
          </a>
          <TopBar withMenu={hasTree} />
          {hasTree ? (
            <ShellGrid>
              <TreeScript />
              <Sidebar groups={groups} text={text} />
              <TreeCarryScript />
              {children}
            </ShellGrid>
          ) : (
            children
          )}
          <SearchDialog
            text={search}
            verseText={verseSearchText[locale]}
            locale={locale}
            lookupText={{ es: getUiText("es").search.lookup, en: getUiText("en").search.lookup }}
          />
        </SearchProvider>
      </DrawerProvider>
    </Document>
  );
}
