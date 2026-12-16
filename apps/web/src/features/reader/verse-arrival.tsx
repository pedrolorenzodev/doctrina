"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { clearArrival, markArrival } from "@/lib/arrival-mark";
import { scrollOffset, scrollToLayoutPosition } from "@/lib/scroll";

const verseLead = 2;

const arrivalHash = /^#(?:v-\d+|d-[A-Za-z0-9.-]+)$/;

const verseRangeHash = /^#v-(\d+)-(\d+)$/;

function placeAsThird(hash: string) {
  const number = Number(hash.slice(3));
  const place = () => {
    const lead = document.getElementById(`v-${number - verseLead}`);
    if (!lead) return;
    scrollTo({ top: lead.getBoundingClientRect().top + scrollY - scrollOffset(), behavior: "instant" });
  };
  requestAnimationFrame(() => requestAnimationFrame(place));
}

function rangeElements(hash: string): HTMLElement[] {
  const [, from = "", to = ""] = verseRangeHash.exec(hash) ?? [];
  const elements: HTMLElement[] = [];
  for (let verse = Number(from); verse <= Number(to); verse += 1) {
    const element = document.getElementById(`v-${verse}`);
    if (element) elements.push(element);
  }
  return elements;
}

export function VerseArrival() {
  const pathname = usePathname();
  useEffect(() => {
    const arrive = () => {
      const hash = decodeURIComponent(location.hash);
      const range = rangeElements(hash);
      const [first] = range;
      if (first) {
        markArrival(range);
        requestAnimationFrame(() => scrollToLayoutPosition(first, true));
        return;
      }
      const marked = arrivalHash.test(hash) ? document.getElementById(hash.slice(1)) : null;
      if (!marked) {
        clearArrival();
        return;
      }
      markArrival(marked);
      if (new URLSearchParams(location.search).get("place") === "third") placeAsThird(hash);
    };
    arrive();
    addEventListener("hashchange", arrive);
    return () => {
      clearArrival();
      removeEventListener("hashchange", arrive);
    };
  }, [pathname]);
  return null;
}
