"use client"

import { useState } from "react"
import { Plus, Search, Trash2 } from "lucide-react"
import { PageHeader } from "@/components/AppShell"
import { Modal } from "@/components/ui/modal"
import { useDailyNutrition } from "@/hooks/useDailyNutrition"
import { NUTRIENT_DEFS, MACRO_CALORIES, formatNutrient, isOverLimit } from "@/lib/nutrient-data"
import { formatDay } from "@/lib/readiness"
import type { Cuisine, NutrientDef, NutrientMap } from "@/lib/nutrient-data"
import { cn } from "@/lib/utils"

const byKey = (key: string) => NUTRIENT_DEFS.find((d) => d.key === key)!
const CALORIES = byKey("calories")
const MACROS = ["protein_g", "carbs_g", "fats_g"].map(byKey)
const VITAMINS = NUTRIENT_DEFS.filter((d) => d.subcategory === "vitamin")
const MINERALS = NUTRIENT_DEFS.filter((d) => d.subcategory === "mineral")

function NutrientBar({ def, current }: { def: NutrientDef; current: number }) {
  const { value, target, unit } = formatNutrient(def, current)
  const over = isOverLimit(def, current)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span>{def.label}</span>
        <span className="num text-muted">
          <span className={over ? "text-danger" : "text-fg"}>{value}</span> / {target} {unit}{over && ", over limit"}
        </span>
      </div>
      <div className="bar mt-1.5" aria-hidden>
        <span style={{ width: `${Math.min(current / def.target, 1) * 100}%`, ...(over && { background: "var(--danger)" }) }} />
      </div>
    </div>
  )
}

function MacroPanel({ def, totals }: { def: NutrientDef; totals: NutrientMap }) {
  const current = totals[def.key] || 0
  const { value, target, unit } = formatNutrient(def, current)
  const children = NUTRIENT_DEFS.filter((d) => d.parent === def.key)
  return (
    <section className="bg-surface p-5">
      <h3 className="text-muted">{def.label}</h3>
      <p className="figure mt-1">
        {value} <span className="text-sm text-muted">of {target} {unit}</span>
      </p>
      <div className="bar mt-3" aria-hidden><span style={{ width: `${Math.min(current / def.target, 1) * 100}%` }} /></div>
      <p className="meta num mt-2">{Math.round(current * MACRO_CALORIES[def.key]).toLocaleString("en-US")} kcal</p>
      {children.length > 0 && (
        <div className="mt-4 space-y-3">
          {children.map((d) => <NutrientBar key={d.key} def={d} current={totals[d.key] || 0} />)}
        </div>
      )}
    </section>
  )
}

function MicroPanel({ title, defs, totals }: { title: string; defs: NutrientDef[]; totals: NutrientMap }) {
  return (
    <section className="panel">
      <h2 className="section-title">{title}</h2>
      <div className="mt-4 space-y-4">
        {defs.map((d) => <NutrientBar key={d.key} def={d} current={totals[d.key] || 0} />)}
      </div>
    </section>
  )
}

export function NutriSyncView() {
  const {
    date,
    meals,
    totals,
    search,
    setSearch,
    addFood,
    removeMeal,
    filteredFoods,
    cuisineFilter,
    setCuisineFilter,
  } = useDailyNutrition()

  const [showFoodPicker, setShowFoodPicker] = useState(false)
  const [servings, setServings] = useState<Record<string, number>>({})

  const CUISINES: { key: Cuisine | 'all'; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'north-american', label: 'North American' },
    { key: 'indian', label: 'Indian' },
    { key: 'east-asian', label: 'East Asian' },
    { key: 'southeast-asian', label: 'Southeast Asian' },
  ]

  const MEALTYPE_LABELS: Record<string, string> = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
  }

  const groupedMeals = meals.reduce<Record<string, typeof meals>>((acc, m) => {
    const key = m.mealType || 'snack'
    if (!acc[key]) acc[key] = []
    acc[key].push(m)
    return acc
  }, {})

  const calories = totals.calories || 0
  const remaining = CALORIES.target - calories

  const SERVING_OPTIONS = [0.5, 1, 1.5, 2]

  const handleFoodClick = (food: typeof filteredFoods[0]) => {
    const s = servings[food.id] || 1
    addFood(food, s)
    setSearch('')
    setServings({})
    setShowFoodPicker(false)
  }

  const closePicker = () => {
    setShowFoodPicker(false)
    setSearch('')
  }

  return (
    <>
      <PageHeader
        title="NutriSync"
        description={formatDay(date, { weekday: "long", month: "long", day: "numeric" })}
        action={
          <button onClick={() => setShowFoodPicker(true)} className="btn btn-primary">
            <Plus className="size-4" strokeWidth={2} aria-hidden />
            Log food
          </button>
        }
      />

      <section className="panel">
        <h2 className="section-title">Energy</h2>
        <p className="num mt-2 text-4xl font-medium">
          {formatNutrient(CALORIES, calories).value}
          <span className="ml-2 text-lg text-muted">of {formatNutrient(CALORIES, calories).target} kcal</span>
        </p>
        <div className="bar mt-4 h-2.5" aria-hidden><span style={{ width: `${Math.min(calories / CALORIES.target, 1) * 100}%` }} /></div>
        <p className="num mt-2 text-muted">
          {Math.round(Math.abs(remaining)).toLocaleString("en-US")} kcal {remaining >= 0 ? "left today" : "over today's target"}
        </p>
      </section>

      <div className="mt-4 grid gap-px overflow-hidden rounded-2xl bg-rule md:grid-cols-3">
        {MACROS.map((d) => <MacroPanel key={d.key} def={d} totals={totals} />)}
      </div>

      <section className="panel mt-4">
        <h2 className="section-title">Today&apos;s log</h2>
        {meals.length === 0 ? (
          <div className="empty mt-4 flex flex-wrap items-center justify-between gap-3">
            <p>Nothing logged yet today.</p>
            <button onClick={() => setShowFoodPicker(true)} className="btn">Log your first food</button>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {Object.entries(MEALTYPE_LABELS).filter(([key]) => groupedMeals[key]).map(([mealType, label]) => (
              <div key={mealType}>
                <h3 className="meta">{label}</h3>
                <ul className="rows">
                  {groupedMeals[mealType].map((m) => (
                    <li key={m.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{m.name}</p>
                        <p className="meta">{m.serving}</p>
                      </div>
                      <span className="num whitespace-nowrap">{Math.round(m.nutrients.calories || 0).toLocaleString("en-US")} kcal</span>
                      <button onClick={() => removeMeal(m.id)} className="icon-btn hover:text-danger" aria-label={`Remove ${m.name}`}>
                        <Trash2 className="size-4" strokeWidth={1.5} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
        <MicroPanel title="Vitamins" defs={VITAMINS} totals={totals} />
        <MicroPanel title="Minerals" defs={MINERALS} totals={totals} />
      </div>

      <Modal open={showFoodPicker} onClose={closePicker} title="Log food" className="h-[92dvh] sm:h-[80dvh]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.5} aria-hidden />
          <input
            autoFocus
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search foods"
            aria-label="Search foods"
            className="field pl-10"
          />
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto p-0.5" role="group" aria-label="Cuisine">
          {CUISINES.map((c) => (
            <button
              key={c.key}
              onClick={() => setCuisineFilter(c.key)}
              aria-pressed={cuisineFilter === c.key}
              className={cn("btn min-h-9 flex-none px-3", cuisineFilter === c.key ? "border-fg bg-active" : "text-muted")}
            >
              {c.label}
            </button>
          ))}
        </div>

        {filteredFoods.length === 0 ? (
          <p className="empty mt-4">
            No food matches{search.trim() && ` “${search.trim()}”`}. Try another word{cuisineFilter !== "all" && " or choose All"}.
          </p>
        ) : (
          <ul className="rows mt-2">
            {filteredFoods.map((food) => {
              const amount = servings[food.id] || 1
              return (
                <li key={food.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{food.name}</p>
                    <p className="meta num">{food.serving}, {Math.round(food.nutrients.calories * amount)} kcal</p>
                  </div>
                  <select
                    value={amount}
                    onChange={(e) => setServings((prev) => ({ ...prev, [food.id]: Number(e.target.value) }))}
                    aria-label={`Servings of ${food.name}`}
                    className="field w-20 flex-none"
                  >
                    {SERVING_OPTIONS.map((s) => <option key={s} value={s}>{s}×</option>)}
                  </select>
                  <button onClick={() => handleFoodClick(food)} className="btn flex-none" aria-label={`Add ${food.name}`}>Add</button>
                </li>
              )
            })}
          </ul>
        )}
      </Modal>
    </>
  )
}
