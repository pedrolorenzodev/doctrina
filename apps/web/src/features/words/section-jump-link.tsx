"use client";

import type { MouseEvent, ReactNode } from "react";
import { scrollToElement } from "@/lib/scroll";

type SectionJumpLinkProps = { target: string; className: string; children: ReactNode };

export function SectionJumpLink({ target, className, children }: SectionJumpLinkProps) {
  const jump = (event: MouseEvent<HTMLAnchorElement>) => {
    const element = document.getElementById(target);
    if (!element || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    scrollToElement(element);
  };
  return (
    <a href={`#${target}`} onClick={jump} className={className}>
      {children}
    </a>
  );
}
