/**
 * Live preview & still-image processing pipeline for the E87/L8 badge.
 *
 * Provides:
 *  - canvasToBadgeJpeg: JPEG encode that uses jpeg-js's standard Huffman
 *    tables (the badge SoC mis-renders Chromium's optimised tables).
 *  - imageFile/video → 512×512 ImageBitmap helpers used to populate the
 *    live preview canvas without re-decoding source files on each frame.
 *  - previewBitmap{,s}ToJpeg/Avi: encode cached preview bitmaps into the
 *    final 368×368 JPEG / MJPEG AVI uploaded to the badge.
 *  - fitJpegFramesToBudget: bracket JPEG quality across all frames to land
 *    a multi-frame AVI under MAX_UPLOAD_BYTES.
 */

import { encode as jpegJsEncode } from 'jpeg-js'
import { buildMjpgAvi, sanitizeJpegForBadge } from '../avi-builder'
import { formatBytes } from './utils'

/**
 * Encode a canvas to JPEG using jpeg-js's standard Huffman tables - the
 * Jieli SoC's MJPEG decoder mis-renders Chromium's image-optimized tables
 * (only the first ~3 pixel rows decode). Use this everywhere we'd
 * otherwise call `canvas.convertToBlob({type:'image/jpeg'})`.
 */
export function canvasToBadgeJpeg(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  quality = 0.88,
): Uint8Array {
  const ctx = (canvas as OffscreenCanvas).getContext('2d') as
    | OffscreenCanvasRenderingContext2D
    | CanvasRenderingContext2D
    | null
  if (!ctx) throw new Error('canvasToBadgeJpeg: no 2D context')
  const w = canvas.width
  const h = canvas.height
  const img = ctx.getImageData(0, 0, w, h)
  const enc = jpegJsEncode(
    { width: w, height: h, data: img.data as unknown as Buffer },
    Math.max(1, Math.min(100, Math.round(quality * 100))),
  )
  return new Uint8Array(enc.data.buffer, enc.data.byteOffset, enc.data.byteLength)
}

export const E87_IMAGE_WIDTH = 368
export const E87_IMAGE_HEIGHT = 368
// Upload cap. The badge's flash has ~970 KB available. Each send uses a
// new filename, so this cap only keeps one clip small enough to fit.
// 900 KB leaves headroom for protocol/AVI overhead.
export const MAX_UPLOAD_BYTES = 900_000
export const LIVE_PREVIEW_SIZE = 512

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

/**
 * Seek a video element, resolving immediately when the playhead is already
 * there. A seek to the current time (often 0 right after loadedmetadata,
 * or exactly `duration` on the last frame) can be a no-op, and `seeked`
 * never fires.
 */
export function seekVideoFrame(
  video: HTMLVideoElement,
  time: number,
  timeoutMs = 5000,
): Promise<void> {
  const duration = Number.isFinite(video.duration) ? video.duration : time
  const latest = Math.max(0, duration - 1e-3)
  const t = Math.min(Math.max(0, time), latest)
  if (video.readyState >= 2 && Math.abs(video.currentTime - t) < 1e-3) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error(`Video seek timed out at t=${t.toFixed(2)}s`))
    }, timeoutMs)
    const onSeeked = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('Video seek error'))
    }
    const cleanup = () => {
      clearTimeout(timer)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
    }
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onError)
    video.currentTime = t
  })
}

export interface TransformSettings {
  scale: number
  panX: number
  panY: number
  backdropColor?: string
}

export interface OutputFrameSize {
  width: number
  height: number
}

const DEFAULT_TRANSFORM: TransformSettings = {
  scale: 1,
  panX: 0,
  panY: 0,
}

function cropToSquare(bitmap: ImageBitmap): { sx: number, sy: number, sw: number, sh: number } {
  const srcRatio = bitmap.width / bitmap.height
  const targetRatio = 1
  let sx = 0
  let sy = 0
  let sw = bitmap.width
  let sh = bitmap.height
  if (srcRatio > targetRatio) {
    sw = Math.round(bitmap.height * targetRatio)
    sx = Math.floor((bitmap.width - sw) / 2)
  } else {
    sh = Math.round(bitmap.width / targetRatio)
    sy = Math.floor((bitmap.height - sh) / 2)
  }
  return { sx, sy, sw, sh }
}

function renderTransformedFrame(
  ctx: OffscreenCanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  transform: TransformSettings,
): void {
  const { scale, panX, panY } = transform
  const drawW = width * scale
  const drawH = height * scale
  const dx = (width - drawW) / 2 + panX * (width / 2)
  const dy = (height - drawH) / 2 + panY * (height / 2)

  ctx.fillStyle = transform.backdropColor ?? 'black'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(source, dx, dy, drawW, drawH)
}

async function squareBitmapToJpeg(
  bitmap: ImageBitmap,
  transform: TransformSettings,
  quality = 0.88,
  outputSize: OutputFrameSize = { width: E87_IMAGE_WIDTH, height: E87_IMAGE_HEIGHT },
): Promise<Uint8Array> {
  const width = Math.max(1, Math.round(outputSize.width))
  const height = Math.max(1, Math.round(outputSize.height))
  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create 2D canvas context.')

  renderTransformedFrame(ctx, bitmap, width, height, transform)
  return canvasToBadgeJpeg(canvas, quality)
}

/**
 * Re-encode a list of JPEG frames at progressively lower quality until
 * the resulting AVI would fit under `maxBytes` (default `MAX_UPLOAD_BYTES`).
 *
 * AVI overhead = ~6 KB header + 24 bytes per frame (chunk header + idx1 entry).
 * Returns the smallest-quality batch that fits, or the lowest-quality batch
 * we attempted if even q=0.25 is too big (caller should warn the user).
 */
function jpegPixelSize(jpeg: Uint8Array): { width: number; height: number } | null {
  if (jpeg.length < 4 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) return null
  let index = 2
  while (index + 8 < jpeg.length) {
    if (jpeg[index] !== 0xff) {
      index += 1
      continue
    }
    const marker = jpeg[index + 1]
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      index += 2
      continue
    }
    if (index + 4 > jpeg.length) return null
    const segment = (jpeg[index + 2] << 8) | jpeg[index + 3]
    if (segment < 2) return null
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && index + 9 <= jpeg.length) {
      return {
        height: (jpeg[index + 5] << 8) | jpeg[index + 6],
        width: (jpeg[index + 7] << 8) | jpeg[index + 8],
      }
    }
    index += 2 + segment
  }
  return null
}

export async function fitJpegFramesToBudget(
  frames: Uint8Array[],
  width: number,
  height: number,
  maxBytes: number = MAX_UPLOAD_BYTES,
  log?: (msg: string) => void,
): Promise<{ frames: Uint8Array[], quality: number, totalBytes: number, fits: boolean }> {
  const aviOverhead = 6000 + frames.length * 24
  const budget = Math.max(0, maxBytes - aviOverhead)
  const currentTotal = frames.reduce((s, f) => s + f.length, 0)
  // A frame that already fits the byte budget can still be the wrong
  // pixel size. BG02 refuses a 368 header, and a 240 header full of 368
  // JPEGs is not the file the phone sent. Re-encode those.
  const pixel = frames.length > 0 ? jpegPixelSize(frames[0]) : null
  const sizeMatches = pixel !== null && pixel.width === width && pixel.height === height
  if (sizeMatches && currentTotal <= budget) {
    return { frames, quality: 1, totalBytes: currentTotal, fits: true }
  }

  // Decode once into bitmaps so we can re-encode at multiple qualities cheaply.
  const bitmaps: ImageBitmap[] = []
  try {
    for (const jpeg of frames) {
      // No need to wrap in a fresh Uint8Array - Blob copies the bytes itself.
      const blob = new Blob([jpeg as BlobPart], { type: 'image/jpeg' })
      bitmaps.push(await createImageBitmap(blob))
    }

    const qualitySteps = [0.85, 0.75, 0.65, 0.55, 0.45, 0.35, 0.25]
    // Reuse one canvas + context for the entire quality search instead of
    // allocating ~7 × N canvases. For a 120-frame video that's 840 fewer
    // allocations.
    const canvas = new OffscreenCanvas(width, height)
    const ctx = canvas.getContext('2d')!
    let best: { frames: Uint8Array[], quality: number, totalBytes: number } | null = null

    for (const q of qualitySteps) {
      const out: Uint8Array[] = []
      let total = 0
      for (const bm of bitmaps) {
        ctx.fillStyle = 'black'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(bm, 0, 0, width, height)
        const bytes = canvasToBadgeJpeg(canvas, q)
        out.push(bytes)
        total += bytes.length
        // jpeg-js is synchronous. Yield so a long clip can still paint and
        // accept a cancel instead of freezing the tab for the whole search.
        await yieldToUi()
      }
      best = { frames: out, quality: q, totalBytes: total }
      log?.(`  Re-encoded at quality ${q.toFixed(2)} → ${formatBytes(total)} (budget ${formatBytes(budget)})`)
      if (total <= budget) {
        return { ...best, fits: true }
      }
    }

    return { ...best!, fits: false }
  } finally {
    for (const bm of bitmaps) bm.close()
  }
}

/**
 * Convert a single image file to a 512×512 (or `size`) ImageBitmap suitable
 * for the live preview canvas. Center-cropped to a square.
 */
export async function imageFileToPreviewBitmap(file: File, size = LIVE_PREVIEW_SIZE): Promise<ImageBitmap> {
  const bitmap = await createImageBitmap(file)
  const { sx, sy, sw, sh } = cropToSquare(bitmap)
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not create 2D canvas context.')
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, size, size)
  bitmap.close()
  return createImageBitmap(canvas)
}

export async function imagesToPreviewBitmaps(files: File[], size = LIVE_PREVIEW_SIZE): Promise<ImageBitmap[]> {
  const out: ImageBitmap[] = []
  for (const file of files) {
    out.push(await imageFileToPreviewBitmap(file, size))
  }
  return out
}

export async function previewBitmapToJpeg(
  bitmap: ImageBitmap,
  transform: TransformSettings = DEFAULT_TRANSFORM,
  outputSize: OutputFrameSize = { width: E87_IMAGE_WIDTH, height: E87_IMAGE_HEIGHT },
): Promise<Uint8Array> {
  return squareBitmapToJpeg(bitmap, transform, 0.88, outputSize)
}

export async function previewBitmapsToAvi(
  bitmaps: ImageBitmap[],
  fps: number,
  transform: TransformSettings = DEFAULT_TRANSFORM,
  log?: (msg: string) => void,
  outputSize: OutputFrameSize = { width: E87_IMAGE_WIDTH, height: E87_IMAGE_HEIGHT },
): Promise<Uint8Array> {
  if (bitmaps.length === 0) throw new Error('No frames to encode.')
  log?.(`Encoding ${bitmaps.length} cached frames to AVI...`)
  const frames: Uint8Array[] = []
  for (let i = 0; i < bitmaps.length; i++) {
    frames.push(await squareBitmapToJpeg(bitmaps[i], transform, 0.88, outputSize))
    await yieldToUi()
    if ((i + 1) % 25 === 0) log?.(`  Encoded ${i + 1}/${bitmaps.length} frames...`)
  }
  const avi = buildMjpgAvi(frames, { fps, width: outputSize.width, height: outputSize.height })
  log?.(`AVI built from cache: ${formatBytes(avi.length)}`)
  return avi
}

export interface VideoToPreviewFramesOptions {
  fps: number
  trimStart: number
  trimEnd: number
  maxFrames?: number
  previewSize?: number
}

export async function videoToPreviewBitmaps(
  file: File,
  opts: VideoToPreviewFramesOptions,
  log?: (msg: string) => void,
): Promise<ImageBitmap[]> {
  const {
    fps,
    trimStart,
    trimEnd,
    maxFrames,
    previewSize = LIVE_PREVIEW_SIZE,
  } = opts

  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error('Failed to load video'))
      video.src = url
    })

    const start = Math.max(0, trimStart)
    const end = Math.max(start, trimEnd)
    const duration = Math.max(0, end - start)
    const requestedFps = Math.max(1, fps)
    const expectedFrames = Math.ceil(duration * requestedFps)
    const targetFrames = Math.max(1, maxFrames ? Math.min(expectedFrames, maxFrames) : expectedFrames)
    const step = targetFrames <= 1 ? 0 : duration / (targetFrames - 1)
    log?.(`Extracting ${targetFrames} cached preview frames at ${requestedFps}fps...`)

    const canvas = new OffscreenCanvas(previewSize, previewSize)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not create 2D canvas context.')

    const srcFullW = video.videoWidth
    const srcFullH = video.videoHeight
    const minDim = Math.min(srcFullW, srcFullH)
    const cropX = (srcFullW - minDim) / 2
    const cropY = (srcFullH - minDim) / 2

    const frames: ImageBitmap[] = []
    const progressStep = Math.max(1, Math.floor(targetFrames / 20))
    try {
      for (let i = 0; i < targetFrames; i++) {
        const t = Math.min(end, start + i * step)
        await seekVideoFrame(video, t)

        ctx.fillStyle = 'black'
        ctx.fillRect(0, 0, previewSize, previewSize)
        ctx.drawImage(video, cropX, cropY, minDim, minDim, 0, 0, previewSize, previewSize)
        frames.push(await createImageBitmap(canvas))

        if ((i + 1) % progressStep === 0 || i + 1 === targetFrames) {
          const percent = Math.round(((i + 1) / targetFrames) * 100)
          log?.(`  Cached ${i + 1}/${targetFrames} frames (${percent}%)...`)
        }
      }
    } catch (err) {
      // Close any partially-extracted bitmaps to prevent memory leaks
      for (const bmp of frames) bmp.close()
      throw err
    }

    return frames
  } finally {
    URL.revokeObjectURL(url)
  }
}
