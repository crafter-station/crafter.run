import { describe, expect, test } from "bun:test"

import { ossRepoNames } from "@/lib/oss"

import { GET } from "./route"

describe("OSS repository catalog", () => {
  test("exposes the same unique repositories rendered by the OSS page", async () => {
    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({
      schemaVersion: 1,
      source: "crafter.run/oss",
      repos: ossRepoNames,
    })
    expect(new Set(body.repos).size).toBe(body.repos.length)
    expect(body.repos).toContain("crafter-research/sismo-abierto")
    expect(body.repos).toContain("crafter-station/spaceship-cli")
    expect(body.repos).toContain("crafter-station/Muelle")
    expect(body.repos).toContain("crafter-station/GIZA")
    expect(body.repos).not.toContain("Railly/vcut")
    expect(body.repos).toContain("crafter-lab/circuitkit")
    expect(body.repos).toContain("crafter-games/dotframe")
    expect(body.repos).not.toContain("crafter-station/build4latam")
    expect(body.repos).not.toContain("cuevaio/normal")
  })
})
