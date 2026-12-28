import { access, readdir, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { generateDepthMap } from "img-auto-parallax-build"
import sharp from "sharp"

const ROOT = resolve(import.meta.dirname, "../public/events")
const FORCE = process.argv.includes("--force")

async function findRecapPhotos(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true })
  const results: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...(await findRecapPhotos(full)))
    } else if (
      dir.endsWith("/recap") &&
      entry.name.endsWith(".webp") &&
      !entry.name.endsWith("-sm.webp")
    ) {
      results.push(full)
    }
  }
  return results.sort()
}

async function exists(path: string) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function main() {
  const photos = await findRecapPhotos(ROOT)
  let generated = 0
  let skipped = 0

  for (const [index, photo] of photos.entries()) {
    const output = photo.replace(/\.webp$/, ".depth.png")
    if (!FORCE && (await exists(output))) {
      skipped += 1
      continue
    }
    const png = await sharp(photo).png().toBuffer()
    const map = await generateDepthMap(new Uint8Array(png), {
      model: "depth-anything",
      resolution: 518,
    })
    await writeFile(output, map.png)
    generated += 1
    console.log(
      `[${index + 1}/${photos.length}] ${output.replace(`${ROOT}/`, "")} (${map.width}x${map.height}, ${Math.round(map.png.byteLength / 1024)} KB)`,
    )
  }

  console.log(`Done: ${generated} generated, ${skipped} skipped.`)
}

void main()
