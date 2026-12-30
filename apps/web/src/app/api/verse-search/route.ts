import { after, type NextRequest } from "next/server";
import type { VerseSearchResponse } from "@doctrina/core/bible-search/response";
import { isLocale } from "@doctrina/core/locale";
import { findVerses, warmVerseSearch } from "@/content/verse-search/find-verses";

const queryLimit = 400;
const pageLimit = 50;
const defaultPage = 25;
const offsetLimit = 40_000;
const editionPattern = /^[a-z0-9-]{1,40}$/;

function wholeNumber(value: string | null, fallback: number, max: number): number {
  if (!value || !/^\d{1,6}$/.test(value)) return fallback;
  return Math.min(Number(value), max);
}

const answer = (body: VerseSearchResponse, cache: string, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": cache } });

export async function GET(request: NextRequest): Promise<Response> {
  const params = request.nextUrl.searchParams;
  const locale = params.get("lang") ?? "";
  if (!isLocale(locale)) return new Response(null, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  const query = (params.get("q") ?? "").slice(0, queryLimit).replace(/\s+/g, " ").trim();
  const empty: VerseSearchResponse = { query, total: 0, verses: [] };
  if (query === "") {
    after(() => warmVerseSearch().catch(() => undefined));
    return answer(empty, "private, no-store");
  }
  const edition = params.get("edition") ?? "";
  try {
    const found = await findVerses({
      query,
      locale,
      edition: editionPattern.test(edition) ? edition : null,
      offset: wholeNumber(params.get("offset"), 0, offsetLimit),
      limit: Math.max(1, wholeNumber(params.get("limit"), defaultPage, pageLimit)),
      mode: params.get("mode") === "meaning" ? "meaning" : "words",
    });
    return found ? answer(found, "private, max-age=300") : answer(empty, "private, no-store");
  } catch (error) {
    console.error("verse search failed", error);
    return answer(empty, "private, no-store", 503);
  }
}
