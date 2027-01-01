import { writeFileSync } from "node:fs"
import { resolve } from "node:path"

import { generateSignalsBotToken, hashSignalsBotToken } from "../src/signals-bot"

const target = process.argv[2]
if (!target) {
  console.error("Usage: bun apps/api/scripts/signals-bot-token.ts <new-token-file>")
  process.exit(1)
}

const token = generateSignalsBotToken()
writeFileSync(resolve(target), token, { mode: 0o600, flag: "wx" })
console.log(hashSignalsBotToken(token))
