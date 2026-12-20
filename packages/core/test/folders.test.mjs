import { createFolder, folderIdsOf, isFolder, setNoteFolders, toggleNoteFolder } from "@doctrina/core/folders";
import { isNote } from "@doctrina/core/notes";

const failures = [];
const check = (name, ok, detail = "") => {
  if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ""}`);
};

const folders = [createFolder("  Pan de vida  ", 1, "f1"), createFolder("Melquisedec", 2, "f2")];
const note = {
  id: "n1",
  scope: "unit",
  translationId: "rv1909",
  book: "John",
  chapter: 6,
  verse: 35,
  verseTo: 35,
  from: null,
  to: null,
  quote: null,
  text: "x",
  createdAt: 1,
  updatedAt: 1,
};

check("a folder name is trimmed", folders[0].name === "Pan de vida");
check("a long name is cut at 40", createFolder("a".repeat(60), 1, "x").name.length === 40);
check("a folder is valid", isFolder(folders[0]));
check("an empty name is not a folder", !isFolder({ id: "x", name: " ", createdAt: 1 }));
check("an old note has no folders", folderIdsOf(note, folders).length === 0);
check("an old note is still a note", isNote(note));
check("a note with folders is still a note", isNote({ ...note, folderIds: ["f1"] }));
check("malformed folder ids are ignored", folderIdsOf({ ...note, folderIds: "f1" }, folders).length === 0);
check("unknown folder ids are ignored", folderIdsOf({ ...note, folderIds: ["f9", "f1", 3] }, folders).join() === "f1");
let list = toggleNoteFolder([note], "n1", "f1", folders);
list = toggleNoteFolder(list, "n1", "f2", folders);
check("a note can be in two folders", folderIdsOf(list[0], folders).join() === "f1,f2");
list = toggleNoteFolder(list, "n1", "f1", folders);
check("toggling removes a folder", folderIdsOf(list[0], folders).join() === "f2");
check("set keeps unique ids", setNoteFolders([note], "n1", ["f1", "f1"])[0].folderIds.join() === "f1");

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}
