const YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube.com",
  "youtu.be",
  "youtube.com",
]);

/** An address of one video. Nothing else is ever given to the tool. */
export const youtubeLink = (address: string): string => {
  const url = URL.parse(address.trim());
  if (url?.protocol !== "https:" || !YOUTUBE_HOSTS.has(url.hostname)) {
    throw new Error("This is not an address of a YouTube video");
  }
  const id = url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v");
  if (!id || !/^[\w-]{11}$/.test(id)) {
    throw new Error("This is not an address of a YouTube video");
  }
  return `https://www.youtube.com/watch?v=${id}`;
};
