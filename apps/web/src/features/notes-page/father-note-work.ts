export type FatherNoteDivision = { ordinal: number; place: string; locator: string; text: string };

export type FatherNoteEdition = {
  key: string;
  view: string;
  abbreviation: string;
  divisions: FatherNoteDivision[];
};

export type FatherNoteWork = { id: string; name: string; href: string; editions: FatherNoteEdition[] };
