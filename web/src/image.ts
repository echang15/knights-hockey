/** Downscale to a JPEG in the browser so uploads stay small and fast. Returns base64 (no data: prefix). */
export async function toJpeg(file: File, maxSide: number, quality: number): Promise<string> {
  const bmp = await createImageBitmap(file); // honors EXIF orientation in modern browsers
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', quality).split(',')[1];
}

/** Crop the chosen image to a square profile photo (upper-middle, where faces sit) and return base64 JPEG. */
export async function toSquareJpeg(file: File, side = 480): Promise<string> {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas'); c.width = c.height = side;
  const m = Math.min(bmp.width, bmp.height);
  // Crop from the upper-middle: headshots usually have the face in the top half.
  c.getContext('2d')!.drawImage(bmp, (bmp.width - m) / 2, (bmp.height - m) * 0.25, m, m, 0, 0, side, side);
  return c.toDataURL('image/jpeg', 0.85).split(',')[1];
}
