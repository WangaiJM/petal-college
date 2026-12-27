// Where each uploaded file is used: the website pages that show it now or in the version kept for
// undo, and the programmes with it as their picture. A used file can't be deleted.
import { Programme } from "../programmes/programme.model.js";
import { PageContent } from "./pageContent.model.js";

export async function mediaUsage() {
  const [pages, programmes] = await Promise.all([
    PageContent.find().lean() as unknown as Promise<{ page: string; content?: unknown; previous?: unknown }[]>,
    Programme.find({ picture: /^media:/ }).select("name picture").lean(),
  ]);
  const usage = new Map<string, string[]>();
  const add = (fileId: string, place: string) => {
    const places = usage.get(fileId) ?? [];
    if (!places.includes(place)) usage.set(fileId, [...places, place]);
  };
  for (const page of pages) {
    // A plain text search is enough: pages store files as "media:<id>".
    const text = JSON.stringify([page.content ?? {}, page.previous ?? {}]);
    for (const match of text.matchAll(/media:([a-f0-9]{24})/g)) add(match[1], page.page);
  }
  for (const programme of programmes) add(programme.picture!.slice(6), programme.name);
  return usage;
}
