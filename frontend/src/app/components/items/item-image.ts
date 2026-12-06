/** Reads an image file and returns a compressed JPEG data URL when canvas processing is available. */
export async function fileToCompressedDataUrl(file: File, maxDimension = 1280) {
  const originalDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.readAsDataURL(file);
  });

  return dataUrlToCompressedImage(originalDataUrl, maxDimension);
}

/** Resizes browser and native photo data before uploading it. */
export async function dataUrlToCompressedImage(originalDataUrl: string, maxDimension = 1280) {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const nextImage = new Image();
    nextImage.onload = () => resolve(nextImage);
    nextImage.onerror = () => reject(new Error("Unable to process image."));
    nextImage.src = originalDataUrl;
  });

  const scale = Math.min(maxDimension / image.width, maxDimension / image.height, 1);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    // Browsers without a 2D canvas context still return the original readable file data.
    return originalDataUrl;
  }

  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", 0.82);
}
