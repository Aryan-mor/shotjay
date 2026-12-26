/** The UI gets pictures and previews of the library under this scheme, and nothing else of the disk. */
export const MEDIA_SCHEME = "shotjay";
export const MEDIA_ORIGIN = `${MEDIA_SCHEME}://library`;

export const thumbnailUrl = (fileId: string, pictureSet: string, at: number): string =>
  `${MEDIA_ORIGIN}/thumbs/${fileId}/${pictureSet}/${at}.jpg`;

export const faceUrl = (fileId: string, faceId: string): string =>
  `${MEDIA_ORIGIN}/faces/${fileId}/${faceId}.jpg`;

/** The address changes with each draft, so that the player does not show the one before. */
export const draftUrl = (filmId: string, version: number): string =>
  `${MEDIA_ORIGIN}/films/${filmId}.mp4?v=${version}`;

export const previewUrl = (name: string): string => `${MEDIA_ORIGIN}/previews/${name}`;
