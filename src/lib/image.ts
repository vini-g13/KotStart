export const MAX_PHOTO_SIDE = 1600

export function scaledSize(width: number, height: number, max = MAX_PHOTO_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

/** Downscales a photo to at most 1600 px and re-encodes it as JPEG (quality 0.8), as a data URL. */
export async function resizeImage(file: Blob): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = objectUrl
    await img.decode()
    const { width, height } = scaledSize(img.naturalWidth, img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas niet beschikbaar')
    context.fillStyle = '#fff' // transparent PNG would turn black in JPEG
    context.fillRect(0, 0, width, height)
    context.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.8)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
