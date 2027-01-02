"use client"

import { useUser } from "@clerk/nextjs"

import { pickLaunchesEmail } from "@/lib/launches-email"

/** The verified email of the signed-in member, or null. Static pages stay static: this runs in the browser. */
export function useLaunchesPrefill(): string | null {
  const { isLoaded, user } = useUser()
  if (!isLoaded || !user) return null
  return pickLaunchesEmail(user)
}
