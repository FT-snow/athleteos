"use client"

import { useState } from "react"
import { useQuery } from "convex/react"
import { api } from "@convex/api"
import { useConvexAuth } from "@convex-dev/auth/react"
import { PageHeader } from "@/components/AppShell"
import { SleepStats } from "./sleep-stats"
import { SleepLogForm } from "./sleep-log-form"
import { SleepHistory } from "./sleep-history"

export function SleepView() {
  const [refreshKey, setRefreshKey] = useState(0)
  const { isAuthenticated, isLoading } = useConvexAuth()
  const user = useQuery(api.users.getUser)
  const isAuthed = isAuthenticated && !isLoading && user !== undefined
  const convexUserId = isAuthed ? (user as any)?._id : undefined

  const handleChange = () => setRefreshKey((k) => k + 1)

  return (
    <>
      <PageHeader title="Sleep" description="Aim for 8 hours a night." />
      <SleepStats refreshKey={refreshKey} userId={convexUserId} />
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <SleepLogForm onLogged={handleChange} userId={convexUserId} />
        <SleepHistory refreshKey={refreshKey} onDeleted={handleChange} userId={convexUserId} />
      </div>
    </>
  )
}
