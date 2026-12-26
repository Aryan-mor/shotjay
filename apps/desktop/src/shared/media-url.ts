/** The UI gets pictures and previews of the library under this scheme, and nothing else of the disk. */
export const MEDIA_SCHEME = "shotjay";
export const MEDIA_ORIGIN = `${MEDIA_SCHEME}://library`;

export const thumbnailUrl = (fileId: string, pictureSet: string, at: number): string =>
  `${MEDIA_ORIGIN}/thumbs/${fileId}/${pictureSet}/${at}.jpg`;

export const faceUrl = (fileId: string, faceId: string): string =>
  `${MEDIA_ORIGIN}/faces/${fileId}/${faceId}.jpg`;

export const previewUrl = (name: string): string => `${MEDIA_ORIGIN}/previews/${name}`;
