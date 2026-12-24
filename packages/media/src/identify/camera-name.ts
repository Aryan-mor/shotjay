const readable = (maker: string): string =>
  maker === maker.toUpperCase() ? maker.charAt(0) + maker.slice(1).toLowerCase() : maker;

/** "SONY" and "ILCE-7M4" become "Sony ILCE-7M4". A model that already names its maker stays as it is. */
export const cameraName = (maker = "", model = ""): null | string => {
  const [brand = ""] = maker.trim().split(" ");
  const cleanModel = model.trim();
  if (!cleanModel) {
    return brand ? readable(brand) : null;
  }
  const namesBrand = cleanModel.toLowerCase().startsWith(brand.toLowerCase());
  return namesBrand ? cleanModel : `${readable(brand)} ${cleanModel}`;
};
