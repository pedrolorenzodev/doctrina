import { highlightsStorageKey } from "@/lib/highlight-store";
import { notesStorageKey } from "@/lib/note-store";

export const savedStateAttribute = "data-my-notes";

export function savedStateScript(): string {
  const keys = JSON.stringify([notesStorageKey, highlightsStorageKey]);
  return `(function(){var d=document.documentElement,s="empty";try{${keys}.forEach(function(k){var v=JSON.parse(localStorage.getItem(k)||"[]");if(Array.isArray(v)&&v.length)s="saved"})}catch(e){}d.setAttribute(${JSON.stringify(savedStateAttribute)},s)})()`;
}
