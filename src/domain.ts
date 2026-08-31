export type ActivityKind = "walk" | "run" | "rope";
export const ACTIVITIES = {
  walk: { name: "步行", met: 3.8 },
  run: { name: "跑步", met: 8.5 },
  rope: { name: "跳绳", met: 11.8 },
};
export interface Activity {
  id: string;
  date: string;
  kind: ActivityKind;
  minutes: number;
  steps: number;
  weight: number;
  stride: number;
  source: "manual" | "sensor" | "demo";
}
export interface Meal {
  id: string;
  date: string;
  name: string;
  grams: number;
  per100: number;
  slot: string;
  source: "manual" | "ai" | "demo";
}
export interface Period {
  id: string;
  date: string;
  length: number;
  cycle: number;
}
export interface Reminder {
  id: string;
  title: string;
  at: string;
  notified: boolean;
  nativeId: number;
}
export interface Data {
  version: 1;
  revision: number;
  profile: { weight: number; stride: number; stepGoal: number };
  activities: Activity[];
  meals: Meal[];
  periods: Period[];
  reminders: Reminder[];
}
export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
export function validDate(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(new Date(`${value}T12:00:00`).getTime()) &&
    dateKey(new Date(`${value}T12:00:00`)) === value
  );
}
export function range(
  value: unknown,
  min: number,
  max: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max
  );
}
export function calories(kind: ActivityKind, minutes: number, weight: number) {
  if (!ACTIVITIES[kind] || !range(minutes, 0, 1440) || !range(weight, 20, 300))
    throw new Error("运动参数超出范围");
  return Math.round(((ACTIVITIES[kind].met * 3.5 * weight) / 200) * minutes);
}
export function distance(steps: number, stride: number) {
  return (steps * stride) / 1000;
}
export function mealCalories(meal: Pick<Meal, "grams" | "per100">) {
  return Math.round((meal.grams * meal.per100) / 100);
}
export function emptyData(): Data {
  return {
    version: 1,
    revision: 0,
    profile: { weight: 60, stride: 0.7, stepGoal: 8000 },
    activities: [],
    meals: [],
    periods: [],
    reminders: [],
  };
}
export function demoData(): Data {
  const d = emptyData();
  const today = dateKey();
  d.activities = [6400, 8200, 5600, 9100, 7300, 10200, 6824].map(
    (steps, i) => ({
      id: `demo-${i}`,
      date: addDays(today, i - 6),
      kind: "walk",
      minutes: Math.round(steps / 110),
      steps,
      weight: 60,
      stride: 0.7,
      source: "demo",
    }),
  );
  d.activities.push({
    id: "rope-demo",
    date: today,
    kind: "rope",
    minutes: 12,
    steps: 0,
    weight: 60,
    stride: 0.7,
    source: "demo",
  });
  d.meals = [
    {
      id: "meal-1",
      date: today,
      name: "鸡蛋牛油果全麦吐司",
      grams: 220,
      per100: 185,
      slot: "早餐",
      source: "demo",
    },
    {
      id: "meal-2",
      date: today,
      name: "鸡胸肉蔬菜饭",
      grams: 420,
      per100: 135,
      slot: "午餐",
      source: "demo",
    },
  ];
  d.periods = [
    { id: "period-demo", date: addDays(today, -19), cycle: 28, length: 5 },
  ];
  return d;
}
export function parseFood(content: string) {
  const cleaned = content
    .replace(/^```(?:json)?\s*/, "")
    .replace(/\s*```$/, "");
  const f = JSON.parse(cleaned);
  if (
    !f ||
    typeof f !== "object" ||
    typeof f.name !== "string" ||
    !f.name.trim() ||
    f.name.length > 80 ||
    !range(f.grams, 1, 3000) ||
    !range(f.per100, 0, 1000)
  )
    throw new Error("识别结果格式不正确，请重试或手动记录。");
  return {
    name: f.name.trim(),
    grams: Math.round(f.grams),
    per100: Math.round(f.per100),
  };
}
export function validateData(d: unknown): asserts d is Data {
  const v = d as Data;
  if (
    !v ||
    v.version !== 1 ||
    !Number.isInteger(v.revision) ||
    !v.profile ||
    !range(v.profile.weight, 20, 300) ||
    !range(v.profile.stride, 0.2, 1.5) ||
    !range(v.profile.stepGoal, 1000, 50000) ||
    !["activities", "meals", "periods", "reminders"].every((k) =>
      Array.isArray(v[k as keyof Data]),
    )
  )
    throw new Error(
      "本地数据格式异常。请保留浏览器数据并联系维护者，避免覆盖原记录。",
    );
  if (
    v.activities.some(
      (a) =>
        !a.id ||
        !validDate(a.date) ||
        !ACTIVITIES[a.kind] ||
        !range(a.minutes, 0, 1440) ||
        !range(a.steps, 0, 100000) ||
        !range(a.weight, 20, 300) ||
        !range(a.stride, 0.2, 1.5),
    ) ||
    v.meals.some(
      (m) =>
        !m.id ||
        !validDate(m.date) ||
        typeof m.name !== "string" ||
        !range(m.grams, 1, 3000) ||
        !range(m.per100, 0, 1000),
    ) ||
    v.periods.some(
      (p) =>
        !p.id ||
        !validDate(p.date) ||
        !range(p.cycle, 15, 60) ||
        !range(p.length, 1, 15),
    ) ||
    v.reminders.some(
      (r) =>
        !r.id ||
        typeof r.title !== "string" ||
        !Number.isFinite(new Date(r.at).getTime()) ||
        !Number.isInteger(r.nativeId),
    )
  )
    throw new Error("本地记录内容异常，请勿清除浏览器数据。");
}
