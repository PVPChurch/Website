// Rules for Service Recordings and Pages, shared by the site build and the tests.
//
// The build is deliberately lenient (see CONTEXT.md and docs/adr/0002):
// - a problem that would break a page throws a ContentError, which fails the build
//   (Cloudflare then keeps serving the previous version and emails the Maintainer);
// - anything merely missing (a Sermon Title, a Bible Passage) just makes a Service
//   Recording Incomplete, and it is still shown.

import { youtubeId, watchUrl } from "./youtube.js";
import { slug, longDate, calendarParts, isoDay, toDate } from "./text.js";

export class ContentError extends Error {
  constructor(file, problem) {
    super(`${file}: ${problem}`);
    this.name = "ContentError";
  }
}

const isBlank = (value) => value === undefined || value === null || (typeof value !== "object" && String(value).trim() === "");

/** Accepts the Bible Passages as a list, a single string, or nothing. */
function passageList(value) {
  const list = Array.isArray(value) ? [...value] : isBlank(value) ? [] : [value];
  return list.filter((item) => typeof item === "string" || typeof item === "number").map((item) => String(item).trim()).filter(Boolean);
}

/**
 * A Service Recording has no page of its own: wherever it's listed, it links straight to
 * the video on YouTube (docs/adr/0004). Its Bible Passages are shown as plain text.
 */
export function normaliseRecording(data, file) {
  const date = toDate(data.date);
  if (!date) {
    throw new ContentError(file, `the service date "${data.date ?? ""}" isn't a date. Use the date picker.`);
  }

  const videoId = youtubeId(data.youtube);
  if (!videoId) {
    throw new ContentError(file, `"${data.youtube ?? ""}" isn't a YouTube video link.`);
  }

  const sermonTitle = isBlank(data.sermonTitle) ? null : String(data.sermonTitle).trim();
  const passages = passageList(data.passages);
  const series = isBlank(data.series) ? null : String(data.series).trim();
  const displayDate = longDate(date);

  return {
    date,
    isoDate: isoDay(date),
    displayDate,
    calendar: calendarParts(date),
    videoId,
    watchUrl: watchUrl(videoId),
    sermonTitle,
    // Without a Sermon Title, the date is the headline.
    headline: sermonTitle ?? `Sunday service, ${displayDate.replace(/^Sunday /, "")}`,
    passages,
    series,
    seriesSlug: series ? slug(series) : null,
    incomplete: !sermonTitle || passages.length === 0,
    published: data.published !== false,
  };
}

// Page addresses that would clash with the site's own sections.
export const RESERVED_PAGE_SLUGS = [
  "recordings", "series", "gallery", "media", "assets", "api",
  "message-sent", "message-not-sent", "editing-guide", "404",
];

/** The Page that carries the contact form, by its file name (contact.md). */
export const CONTACT_PAGE_SLUG = "contact";

export function normalisePage(data, file, fileSlug) {
  if (isBlank(data.title)) {
    throw new ContentError(file, "this Page has no title.");
  }
  if (RESERVED_PAGE_SLUGS.includes(fileSlug)) {
    throw new ContentError(
      file,
      `a Page can't be called "${fileSlug}" because the site already uses /${fileSlug}/. Rename the file.`,
    );
  }
  const toPhoto = (photo) => {
    if (isBlank(photo.description)) {
      throw new ContentError(file, `the photo ${photo.image} has no description. Say what's in it, for people who can't see it.`);
    }
    return { image: String(photo.image).trim(), description: String(photo.description).trim() };
  };
  const photo = isBlank(data.photo?.image) ? null : toPhoto(data.photo);
  const photos = (Array.isArray(data.photos) ? data.photos : [])
    .filter((item) => !isBlank(item?.image))
    .map(toPhoto);
  return {
    title: String(data.title).trim(),
    summary: isBlank(data.summary) ? null : String(data.summary).trim(),
    url: `/${fileSlug}/`,
    inMenu: data.inMenu === true,
    featured: data.featured === true,
    contactForm: fileSlug === CONTACT_PAGE_SLUG,
    photo,
    photos,
    published: data.published !== false,
  };
}

/**
 * The main menu, in the order site.json lists it. Entries with a label are the site's fixed
 * sections; entries with only a url are Menu Pages, shown while that Page is published and in
 * the menu, under its title. Menu Pages site.json doesn't list go just before its last entry
 * (Contact us), in title order.
 */
export function buildMenu(menu, pages) {
  const menuPages = pages.filter((page) => page.published && page.inMenu);
  const byUrl = new Map(menuPages.map((page) => [page.url, page]));
  const listed = new Set(menu.map((item) => item.url));
  const unlisted = menuPages
    .filter((page) => !listed.has(page.url))
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((page) => ({ url: page.url }));
  return [...menu.slice(0, -1), ...unlisted, ...menu.slice(-1)].flatMap((item) => {
    if (item.label) return [{ label: item.label, url: item.url }];
    const page = byUrl.get(item.url);
    return page ? [{ label: page.title, url: page.url }] : [];
  });
}

/** Groups Service Recordings (newest first) by Series name, matched exactly. */
export function groupSeries(recordings) {
  const bySlug = new Map();
  for (const recording of recordings) {
    if (!recording.series) continue;
    const group = bySlug.get(recording.seriesSlug) ?? { name: recording.series, slug: recording.seriesSlug, recordings: [] };
    group.recordings.push(recording);
    bySlug.set(recording.seriesSlug, group);
  }
  return [...bySlug.values()];
}
