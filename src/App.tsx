import { useEffect, useRef, useState } from "react";
import {
  Activity as ActivityIcon,
  Heart,
  Footprints,
  Flame,
  Utensils,
  Flower2,
  Bell,
  Settings,
  Plus,
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  Smartphone,
  Monitor,
  Camera,
  ArrowUpRight,
  Trash2,
  Pencil,
  Download,
  Check,
  Timer,
  Play,
  Square,
  Eye,
  EyeOff,
  WifiOff,
} from "lucide-react";
import {
  ACTIVITIES,
  addDays,
  calories,
  dateKey,
  demoData,
  distance,
  emptyData,
  mealCalories,
  parseFood,
  range,
  validDate,
  type Data,
  type Activity,
  type Meal,
  type Period,
  type Reminder,
  type ActivityKind,
} from "./domain";
import { readData, saveData, type Mode } from "./storage";
import {
  native,
  StepCounter,
  scheduleReminder,
  cancelReminder,
  preparePhoto,
  recognize,
  type ApiConfig,
} from "./platform";
import { Card, Field, Modal, Empty, Rings } from "./components";
type Page = "overview" | "activity" | "food" | "cycle" | "settings";
type Editor =
  | { type: "activity"; entry?: Activity }
  | { type: "meal"; entry?: Meal }
  | { type: "period"; entry?: Period }
  | { type: "reminder"; entry?: Reminder }
  | { type: "photo" }
  | {
      type: "confirm";
      title: string;
      body: string;
      action: () => Promise<void>;
    }
  | null;
const nav = [
  { id: "overview", name: "健康概览", icon: Heart },
  { id: "activity", name: "运动", icon: ActivityIcon },
  { id: "food", name: "饮食", icon: Utensils },
  { id: "cycle", name: "经期与日程", icon: Flower2 },
  { id: "settings", name: "设置", icon: Settings },
] as const;
const fmt = (n: number) => n.toLocaleString("zh-CN");
const uid = () => crypto.randomUUID();
const humanDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("zh-CN", {
    month: "long",
    day: "numeric",
  });
export default function App() {
  const [mode, setMode] = useState<Mode>("demo");
  const [data, setData] = useState<Data | null>(null);
  const [loadError, setLoadError] = useState("");
  const [page, setPage] = useState<Page>("overview");
  const [phone, setPhone] = useState(false);
  const [editor, setEditor] = useState<Editor>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [api, setApi] = useState<ApiConfig>({
    endpoint: "",
    model: "",
    key: "",
  });
  const [today, setToday] = useState(dateKey());
  const [online, setOnline] = useState(navigator.onLine);
  const [limit, setLimit] = useState(10);
  const [sensor, setSensor] = useState(false);
  const [sensorSteps, setSensorSteps] = useState(0);
  const [sensorDate, setSensorDate] = useState(dateKey());
  const [sensorStart, setSensorStart] = useState(0);
  const [reminderPopup, setReminderPopup] = useState<string | null>(null);
  const lock = useRef(false);
  const live = useRef(data);
  live.current = data;
  useEffect(() => {
    let active = true;
    setData(null);
    setLoadError("");
    readData(mode)
      .then((d) => {
        if (active) setData(d);
      })
      .catch(() => {
        if (active)
          setLoadError("无法读取本地数据。请勿清除浏览器数据；可刷新重试。");
      });
    return () => {
      active = false;
    };
  }, [mode]);
  useEffect(() => {
    const tick = setInterval(() => setToday(dateKey()), 15000);
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    return () => {
      clearInterval(tick);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
    };
  }, []);
  useEffect(() => {
    document.title = `${nav.find((n) => n.id === page)?.name} · 悦己`;
    setLimit(10);
    window.scrollTo({ top: 0 });
    document.querySelector("main")?.scrollTo({ top: 0 });
  }, [page]);
  useEffect(() => {
    if (!status) return;
    const t = setTimeout(() => setStatus(""), 5000);
    return () => clearTimeout(t);
  }, [status]);
  useEffect(() => {
    if (!sensor || mode !== "personal") return;
    let handle: Awaited<ReturnType<typeof StepCounter.addListener>> | undefined;
    let active = true;
    StepCounter.addListener("steps", (v) => {
      setSensorSteps(v.steps);
      setSensorDate(v.date);
    }).then((h) => {
      if (active) handle = h;
      else h.remove();
    });
    return () => {
      active = false;
      handle?.remove();
    };
  }, [sensor, mode]);
  async function commit(next: Data, message = "已保存到本机") {
    if (lock.current) throw new Error("正在保存，请稍候。");
    lock.current = true;
    setBusy(true);
    try {
      const saved = await saveData(mode, next, live.current!.revision);
      setData(saved);
      live.current = saved;
      setStatus(message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!data || (native && mode === "personal")) return;
    const timer = setInterval(() => {
      if (lock.current || reminderPopup) return;
      const current = live.current;
      if (!current) return;
      const due = current.reminders.find(
        (r) => !r.notified && new Date(r.at).getTime() <= Date.now(),
      );
      if (due) {
        void commit(
          {
            ...current,
            reminders: current.reminders.map((r) =>
              r.id === due.id ? { ...r, notified: true } : r,
            ),
          },
          "日程提醒已送达",
        )
          .then(() => setReminderPopup(due.title))
          .catch(() => setStatus("提醒状态保存失败，请刷新重试。"));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [data, mode, reminderPopup]);
  async function switchMode() {
    if (sensor) {
      setStatus("请先停止并保存计步，再切换模式。");
      return;
    }
    setMode(mode === "demo" ? "personal" : "demo");
    setEditor(null);
    setPage("overview");
  }
  if (!data)
    return (
      <div className="loading">
        <Heart size={40} />
        <h1>悦己</h1>
        <p role="status">{loadError || "正在读取本地健康记录…"}</p>
        {loadError && (
          <button onClick={() => location.reload()}>刷新重试</button>
        )}
      </div>
    );
  const todays = data.activities.filter((a) => a.date === today);
  const meals = data.meals.filter((m) => m.date === today);
  const steps = todays.reduce((s, a) => s + a.steps, 0);
  const kcal = todays.reduce(
    (s, a) => s + calories(a.kind, a.minutes, a.weight),
    0,
  );
  const minutes = todays.reduce((s, a) => s + a.minutes, 0);
  const km = todays.reduce((s, a) => s + distance(a.steps, a.stride), 0);
  const intake = meals.reduce((s, m) => s + mealCalories(m), 0);
  const latest = [...data.periods].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  const nextPeriod = latest ? addDays(latest.date, latest.cycle) : null;
  const remove = (
    type: "activities" | "meals" | "periods" | "reminders",
    id: string,
    name: string,
  ) =>
    setEditor({
      type: "confirm",
      title: `删除${name}？`,
      body: "这条记录将从当前模式的本机数据中删除，无法撤销。",
      action: async () => {
        if (type === "reminders" && mode === "personal") {
          const r = data.reminders.find((x) => x.id === id);
          if (r) await cancelReminder(r.nativeId);
        }
        await commit(
          { ...data, [type]: data[type].filter((x) => x.id !== id) },
          "记录已删除",
        );
      },
    });
  async function toggleSensor() {
    if (!data) return;
    try {
      if (!native) {
        setStatus("浏览器不支持真实计步。请手动记录或使用演示模式。");
        return;
      }
      if (mode === "demo") {
        setStatus("真实计步请先切换为个人模式。");
        return;
      }
      if (sensor) {
        await StepCounter.stop();
        if (sensorSteps > 0) {
          const elapsed =
            sensorDate === dateKey(new Date(sensorStart))
              ? Math.min(
                  1440,
                  Math.max(1, Math.round((Date.now() - sensorStart) / 60000)),
                )
              : Math.max(1, Math.round(sensorSteps / 100));
          await commit(
            {
              ...data,
              activities: [
                ...data.activities,
                {
                  id: uid(),
                  date: sensorDate,
                  kind: "walk",
                  minutes: elapsed,
                  steps: sensorSteps,
                  weight: data.profile.weight,
                  stride: data.profile.stride,
                  source: "sensor",
                },
              ],
            },
            "本次监测步数已保存",
          );
        }
        setSensor(false);
        return;
      }
      setSensorSteps(0);
      setSensorStart(Date.now());
      setSensorDate(today);
      await StepCounter.start();
      setSensor(true);
    } catch (e) {
      setStatus(
        e instanceof Error
          ? e.message
          : "计步启动失败，请检查传感器和运动权限。",
      );
    }
  }
  const countMore = (count: number) =>
    count > limit && (
      <button className="load-more" onClick={() => setLimit(limit + 10)}>
        加载更多记录
      </button>
    );
  return (
    <div className={`preview-root ${phone ? "phone-preview" : ""}`}>
      <div className="demo-toolbar">
        <span>
          <span className="live-dot" />
          悦己 · {mode === "demo" ? "交互演示" : "个人模式"}
          <span className="desktop-only">
            {" "}
            /{" "}
            {mode === "demo"
              ? "样例数据，不代表真实健康状况"
              : "记录仅保存在当前设备"}
          </span>
        </span>
        <div>
          {!native && (
            <button onClick={() => setPhone(!phone)} aria-pressed={phone}>
              {phone ? <Monitor size={15} /> : <Smartphone size={15} />}
              <span>{phone ? "桌面视图" : "手机预览"}</span>
            </button>
          )}
          <button onClick={() => void switchMode()}>
            {mode === "demo" ? "使用个人模式" : "返回演示"}
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      <div className="app-shell">
        <aside className="sidebar">
          <button className="brand" onClick={() => setPage("overview")}>
            <span className="brand-icon">
              <Heart fill="currentColor" />
            </span>
            <span>
              悦己<small>让健康，回到自己。</small>
            </span>
          </button>
          <p className="nav-label">我的健康</p>
          <nav aria-label="主导航">
            {nav.map((n) => (
              <button
                key={n.id}
                className={page === n.id ? "selected" : ""}
                aria-current={page === n.id ? "page" : undefined}
                onClick={() => setPage(n.id)}
              >
                <n.icon size={21} />
                <span>{n.name}</span>
                {page === n.id && <span className="nav-dot" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <ShieldCheck size={24} />
            <strong>你的健康，只属于你</strong>
            <p>
              记录与算法在本机运行
              <br />
              照片识别由你决定是否上传
            </p>
            <span>LOCAL FIRST</span>
          </div>
        </aside>
        <main>
          <header className="page-header">
            <div>
              <p className="eyebrow">
                {new Date(`${today}T12:00:00`).toLocaleDateString("zh-CN", {
                  month: "long",
                  day: "numeric",
                  weekday: "long",
                })}
              </p>
              <h1>{nav.find((n) => n.id === page)?.name}</h1>
              <p className="subtitle">
                {page === "overview"
                  ? "每一个小小的坚持，都值得被看见。"
                  : page === "activity"
                    ? "跟随自己的节奏，让身体动起来。"
                    : page === "food"
                      ? "认真吃饭，也认真照顾自己。"
                      : page === "cycle"
                        ? "了解身体的节律，留一点温柔给自己。"
                        : "让悦己更适合你。"}
              </p>
            </div>
            <button
              className="avatar"
              aria-label="打开个人设置"
              onClick={() => setPage("settings")}
            >
              悦
            </button>
          </header>
          {!online && (
            <div className="notice">
              <WifiOff size={16} />
              已离线 · 本地记录可用，照片在线识别暂不可用
            </div>
          )}
          {page === "overview" && (
            <>
              <div className="section-heading">
                <h2>今日摘要</h2>
                <span className="privacy-tag">
                  <ShieldCheck size={14} />
                  本地保存
                </span>
              </div>
              <div className="overview-grid">
                <Card className="activity-hero">
                  <div className="card-heading">
                    <h3>
                      <Flame size={19} />
                      活动圆环
                    </h3>
                    <button
                      className="icon-button"
                      aria-label="查看运动记录"
                      onClick={() => setPage("activity")}
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                  <div className="ring-layout">
                    <Rings
                      values={[
                        kcal / 400,
                        steps / data.profile.stepGoal,
                        minutes / 60,
                      ]}
                    />
                    <div className="ring-stats">
                      <p>
                        运动估算消耗
                        <strong className="pink">
                          {fmt(kcal)}
                          <small> / 400 大卡</small>
                        </strong>
                      </p>
                      <p>
                        步行进度
                        <strong className="green">
                          {fmt(steps)}
                          <small> / {fmt(data.profile.stepGoal)} 步</small>
                        </strong>
                      </p>
                      <p>
                        活动时间
                        <strong className="cyan">
                          {minutes}
                          <small> / 60 分钟</small>
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="card-foot">
                    <span>
                      {mode === "demo" ? "演示记录" : "根据已保存的运动记录"} ·
                      目标可作展示参考
                    </span>
                    <ArrowUpRight size={16} />
                  </div>
                </Card>
                <div className="mini-grid">
                  <Card>
                    <h3 className="orange">
                      <Footprints size={19} />
                      步数
                    </h3>
                    <div className="big-number">
                      {fmt(steps)}
                      <small>步</small>
                    </div>
                    <div className="spark-bars" aria-label="最近七天步数趋势">
                      {Array.from({ length: 7 }, (_, i) => {
                        const value = data.activities
                          .filter((a) => a.date === addDays(today, i - 6))
                          .reduce((s, a) => s + a.steps, 0);
                        return (
                          <span
                            key={i}
                            style={{
                              height: `${Math.max(4, Math.min(100, value / 120))}%`,
                            }}
                            title={`${addDays(today, i - 6)}：${value}步`}
                          />
                        );
                      })}
                    </div>
                    <p className="muted">
                      距离目标还差{" "}
                      {fmt(Math.max(0, data.profile.stepGoal - steps))} 步
                    </p>
                  </Card>
                  <Card>
                    <h3 className="blue">
                      <ActivityIcon size={19} />
                      步行与跑步距离
                    </h3>
                    <div className="big-number">
                      {km.toFixed(2)}
                      <small>公里</small>
                    </div>
                    <div className="distance-track">
                      <span
                        style={{
                          width: `${Math.min(100, (steps / data.profile.stepGoal) * 100)}%`,
                        }}
                      />
                    </div>
                    <p className="muted">按每条记录的步幅估算</p>
                  </Card>
                </div>
              </div>
              <div className="two-col">
                <Card>
                  <div className="card-heading">
                    <h3 className="orange">
                      <Utensils size={19} />
                      饮食记录
                    </h3>
                    <button
                      className="text-button"
                      onClick={() => setPage("food")}
                    >
                      查看全部
                      <ChevronRight size={16} />
                    </button>
                  </div>
                  <div className="big-number">
                    {fmt(intake)}
                    <small>大卡 · 今日已记录</small>
                  </div>
                  <div className="meal-chips">
                    {["早餐", "午餐", "晚餐", "加餐"].map((slot) => (
                      <span
                        key={slot}
                        className={
                          meals.some((m) => m.slot === slot) ? "filled" : ""
                        }
                      >
                        {meals.some((m) => m.slot === slot) && (
                          <Check size={13} />
                        )}{" "}
                        {slot}
                      </span>
                    ))}
                  </div>
                  <button
                    className="soft-button orange-soft"
                    onClick={() => setEditor({ type: "photo" })}
                  >
                    <Camera size={18} />
                    拍照记录这一餐
                  </button>
                </Card>
                <Card className="cycle-summary">
                  <div className="card-heading">
                    <h3 className="pink">
                      <Flower2 size={19} />
                      经期追踪
                    </h3>
                    <button
                      className="icon-button"
                      aria-label="查看经期日历"
                      onClick={() => setPage("cycle")}
                    >
                      <ChevronRight size={20} />
                    </button>
                  </div>
                  {nextPeriod ? (
                    <>
                      <p className="muted">下一次经期预计开始于</p>
                      <div className="big-number date-number">
                        {humanDate(nextPeriod)}
                      </div>
                      <p>预测仅供记录参考，实际日期可能变化。</p>
                    </>
                  ) : (
                    <Empty
                      text="从记录一次经期开始了解自己的节律"
                      action="添加经期"
                      onClick={() => setEditor({ type: "period" })}
                    />
                  )}
                  {latest && (
                    <div className="cycle-dots" aria-hidden="true">
                      {Array.from({ length: latest.cycle }, (_, i) => (
                        <span
                          key={i}
                          className={
                            i < latest.length
                              ? "period"
                              : addDays(latest.date, i) === today
                                ? "current"
                                : ""
                          }
                        />
                      ))}
                    </div>
                  )}
                </Card>
              </div>
              <Card className="week-card">
                <div className="card-heading">
                  <h3>这一周，步履不停</h3>
                  <span className="muted">最近 7 天</span>
                </div>
                <div className="week-chart">
                  {Array.from({ length: 7 }, (_, i) => {
                    const day = addDays(today, i - 6),
                      value = data.activities
                        .filter((a) => a.date === day)
                        .reduce((s, a) => s + a.steps, 0);
                    return (
                      <div key={day}>
                        <span>{fmt(value)}</span>
                        <div className="bar-track">
                          <div
                            style={{
                              height: `${Math.max(2, Math.min(100, value / 120))}%`,
                            }}
                            className={i === 6 ? "today" : ""}
                          />
                        </div>
                        <small>
                          {i === 6
                            ? "今天"
                            : new Date(`${day}T12:00:00`).toLocaleDateString(
                                "zh-CN",
                                { weekday: "short" },
                              )}
                        </small>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <div className="bottom-note">
                <Heart size={14} />
                健康是自己的节奏，无需和别人比较。
              </div>
            </>
          )}
          {page === "activity" && (
            <>
              <div className="two-col">
                <Card>
                  <h3 className="pink">
                    <Flame size={18} />
                    今日运动消耗
                  </h3>
                  <div className="big-number">
                    {fmt(kcal)}
                    <small>大卡（估算）</small>
                  </div>
                  <p className="muted">按活动类型、时长和体重在本机计算。</p>
                  <button
                    className="primary"
                    onClick={() => setEditor({ type: "activity" })}
                  >
                    <Plus size={18} />
                    添加运动
                  </button>
                </Card>
                <Card>
                  <h3 className="blue">
                    <Footprints size={18} />
                    手机计步
                  </h3>
                  <div className="big-number">
                    {sensor ? fmt(sensorSteps) : "—"}
                    <small>本次监测步数</small>
                  </div>
                  <p className="muted">
                    {native
                      ? "需开启运动权限；仅记录监测期间步数，不补算历史。"
                      : "浏览器无法读取手机传感器；可手动录入步数。"}
                  </p>
                  <button onClick={() => void toggleSensor()}>
                    {sensor ? <Square size={16} /> : <Play size={16} />}{" "}
                    {sensor ? "停止并保存" : "开始计步（Android）"}
                  </button>
                </Card>
              </div>
              <div className="section-heading">
                <h2>运动记录</h2>
                <span className="muted">{data.activities.length} 条</span>
              </div>
              <Card className="list-card">
                {data.activities.length === 0 ? (
                  <Empty
                    text="还没有运动记录，散步也是一个好开始。"
                    action="添加运动"
                    onClick={() => setEditor({ type: "activity" })}
                  />
                ) : (
                  data.activities
                    .slice()
                    .reverse()
                    .slice(0, limit)
                    .map((a) => (
                      <div className="record" key={a.id}>
                        <div
                          className={`record-icon ${a.kind === "rope" ? "pink-bg" : "blue-bg"}`}
                        >
                          <ActivityIcon size={22} />
                        </div>
                        <div className="record-main">
                          <strong>{ACTIVITIES[a.kind].name}</strong>
                          <p>
                            {humanDate(a.date)} · {a.minutes} 分钟
                            {a.steps > 0 ? ` · ${fmt(a.steps)} 步` : ""}
                          </p>
                          <small>
                            {a.source === "demo"
                              ? "演示样例"
                              : a.source === "sensor"
                                ? "设备监测"
                                : "手动记录"}
                          </small>
                        </div>
                        <strong className="record-value">
                          {calories(a.kind, a.minutes, a.weight)}
                          <small>大卡</small>
                        </strong>
                        <button
                          className="icon-button"
                          aria-label={`编辑${ACTIVITIES[a.kind].name}`}
                          onClick={() =>
                            setEditor({ type: "activity", entry: a })
                          }
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`删除${ACTIVITIES[a.kind].name}`}
                          onClick={() =>
                            remove("activities", a.id, ACTIVITIES[a.kind].name)
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                )}
                {countMore(data.activities.length)}
              </Card>
              <details className="explanation">
                <summary>热量和距离如何计算？</summary>
                <p>
                  总消耗 = MET × 3.5 × 体重(kg) ÷ 200 × 时长(分钟)。步行 3.8
                  MET、约 8km/h 跑步 8.5 MET、中速跳绳 11.8
                  MET。包含运动期间静息消耗，不等于每日热量缺口。距离 = 步数 ×
                  步幅。每条记录保存当时体重和步幅，更改设置不改写历史。
                </p>
                <p>
                  成人一般活动估算，个体差异较大；跳绳时长用于估算，不将跳绳次数计为步数。
                  <a
                    href="https://pacompendium.com/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    算法参考：2024 身体活动汇编
                  </a>
                </p>
              </details>
            </>
          )}
          {page === "food" && (
            <>
              <div className="food-summary">
                <div>
                  <p className="eyebrow orange">今日已记录摄入</p>
                  <div className="big-number">
                    {fmt(intake)}
                    <small>大卡</small>
                  </div>
                  <p className="muted">
                    份量与烹饪方式会影响估算，请核对后保存。
                  </p>
                </div>
                <div className="actions">
                  <button onClick={() => setEditor({ type: "meal" })}>
                    <Plus size={18} />
                    手动记录
                  </button>
                  <button
                    className="primary"
                    onClick={() => setEditor({ type: "photo" })}
                  >
                    <Camera size={18} />
                    拍照识别
                  </button>
                </div>
              </div>
              <Card>
                <h3 className="orange">
                  <Utensils size={19} />
                  吃得丰富一点
                </h3>
                <p>
                  记录可以帮助你回顾饮食。试着留意一餐中是否包含蔬菜、主食和蛋白质来源；无需用某一次热量估算评价自己。
                </p>
                <small className="muted">
                  一般生活提示，不构成个体营养处方或医疗建议。
                </small>
              </Card>
              <div className="section-heading">
                <h2>饮食日记</h2>
                <span className="muted">{data.meals.length} 条</span>
              </div>
              <Card className="list-card">
                {data.meals.length === 0 ? (
                  <Empty
                    text="今天吃了什么？记下你的第一餐。"
                    action="手动记录"
                    onClick={() => setEditor({ type: "meal" })}
                  />
                ) : (
                  data.meals
                    .slice()
                    .reverse()
                    .slice(0, limit)
                    .map((m) => (
                      <div className="record" key={m.id}>
                        <div className="record-icon orange-bg">
                          <Utensils size={22} />
                        </div>
                        <div className="record-main">
                          <strong>{m.name}</strong>
                          <p>
                            {humanDate(m.date)} · {m.slot} · {m.grams} 克
                          </p>
                          <small>
                            {m.source === "demo"
                              ? "演示样例"
                              : m.source === "ai"
                                ? "模型估算 · 已由用户确认"
                                : "手动记录"}
                          </small>
                        </div>
                        <strong className="record-value">
                          {mealCalories(m)}
                          <small>大卡</small>
                        </strong>
                        <button
                          className="icon-button"
                          aria-label={`编辑${m.name}`}
                          onClick={() => setEditor({ type: "meal", entry: m })}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`删除${m.name}`}
                          onClick={() => remove("meals", m.id, m.name)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                )}
                {countMore(data.meals.length)}
              </Card>
            </>
          )}
          {page === "cycle" && (
            <>
              <div className="two-col">
                <Calendar periods={data.periods} today={today} />
                <div className="stack">
                  <Card>
                    <h3 className="pink">
                      <Flower2 size={19} />
                      我的周期
                    </h3>
                    {latest ? (
                      <>
                        <p className="muted">
                          最近开始日 · {humanDate(latest.date)}
                        </p>
                        <div className="big-number">
                          {latest.cycle}
                          <small>天 · 设定周期</small>
                        </div>
                        <p>下次预测：{humanDate(nextPeriod!)}</p>
                      </>
                    ) : (
                      <p className="muted">添加一次记录后显示预测。</p>
                    )}
                    <button
                      className="soft-button pink-soft"
                      onClick={() => setEditor({ type: "period" })}
                    >
                      <Plus size={18} />
                      记录经期
                    </button>
                    <p className="fine-print">
                      预测不能用于避孕或判断安全期，也不用于诊断。
                    </p>
                  </Card>
                  <Card>
                    <h3 className="blue">
                      <Bell size={19} />
                      日程提醒
                    </h3>
                    <p className="muted">
                      {native && mode === "personal"
                        ? "本机系统通知，可能受省电设置影响。"
                        : "预览提醒仅在当前页面运行时触发。"}
                    </p>
                    <button
                      className="soft-button"
                      onClick={() => setEditor({ type: "reminder" })}
                    >
                      <Plus size={18} />
                      添加提醒
                    </button>
                    <button
                      className="text-button"
                      onClick={() =>
                        setReminderPopup("该休息一下了，起身走走吧。")
                      }
                    >
                      展示提醒弹窗
                      <ChevronRight size={16} />
                    </button>
                  </Card>
                </div>
              </div>
              <div className="section-heading">
                <h2>经期记录</h2>
              </div>
              <Card className="list-card">
                {data.periods.length === 0 ? (
                  <Empty text="暂无经期记录" />
                ) : (
                  data.periods
                    .slice()
                    .reverse()
                    .slice(0, limit)
                    .map((p) => (
                      <div className="record" key={p.id}>
                        <div className="record-icon pink-bg">
                          <Flower2 size={22} />
                        </div>
                        <div className="record-main">
                          <strong>{humanDate(p.date)} 开始</strong>
                          <p>
                            经期 {p.length} 天 · 周期 {p.cycle} 天
                          </p>
                        </div>
                        <button
                          className="icon-button"
                          aria-label="编辑经期"
                          onClick={() =>
                            setEditor({ type: "period", entry: p })
                          }
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          className="icon-button"
                          aria-label="删除经期"
                          onClick={() => remove("periods", p.id, "经期记录")}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                )}
                {countMore(data.periods.length)}
              </Card>
              <div className="section-heading">
                <h2>我的日程</h2>
              </div>
              <Card className="list-card">
                {data.reminders.length === 0 ? (
                  <Empty text="还没有日程，添加一个你关心的提醒。" />
                ) : (
                  data.reminders
                    .slice()
                    .sort((a, b) => a.at.localeCompare(b.at))
                    .slice(0, limit)
                    .map((r) => (
                      <div className="record" key={r.id}>
                        <Bell size={20} />
                        <div className="record-main">
                          <strong>{r.title}</strong>
                          <p>
                            {new Date(r.at).toLocaleString("zh-CN")} ·{" "}
                            {r.notified
                              ? "已提醒"
                              : new Date(r.at).getTime() < Date.now()
                                ? "时间已过"
                                : "待提醒"}
                          </p>
                        </div>
                        <button
                          className="icon-button"
                          aria-label={`删除提醒${r.title}`}
                          onClick={() => remove("reminders", r.id, "提醒")}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))
                )}
                {countMore(data.reminders.length)}
              </Card>
            </>
          )}
          {page === "settings" && (
            <SettingsPage
              data={data}
              commit={commit}
              api={api}
              setApi={setApi}
              mode={mode}
              busy={busy}
              confirm={(title, body, action) =>
                setEditor({ type: "confirm", title, body, action })
              }
            />
          )}
          <footer>
            悦己 ·{" "}
            {mode === "demo"
              ? "演示模式，所有数据为样例"
              : "个人模式，本地保存"}
            <span>健康信息仅供记录参考，不替代专业诊疗。</span>
          </footer>
        </main>
      </div>
      {editor && (
        <EditorView
          editor={editor}
          data={data}
          mode={mode}
          api={api}
          commit={commit}
          onClose={() => setEditor(null)}
          busy={busy}
        />
      )}
      {reminderPopup && (
        <Modal title="悦己 · 日程提醒" onClose={() => setReminderPopup(null)}>
          <div className="reminder-body">
            <span className="record-icon blue-bg">
              <Bell size={28} />
            </span>
            <h3>{reminderPopup}</h3>
            <p className="muted">
              {mode === "demo" ? "演示弹窗 · 未发送系统通知" : "页面内提醒"}
            </p>
            <button className="primary" onClick={() => setReminderPopup(null)}>
              知道了
            </button>
          </div>
        </Modal>
      )}
      <div
        className={`toast ${status ? "visible" : ""}`}
        role="status"
        aria-live="polite"
      >
        {status}
      </div>
    </div>
  );
}
function Calendar({ periods, today }: { periods: Period[]; today: string }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = new Date(`${month}-01T12:00:00`);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;
  const latest = periods
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const predicted = latest ? addDays(latest.date, latest.cycle) : "";
  function move(n: number) {
    const d = new Date(first);
    d.setMonth(d.getMonth() + n);
    setMonth(dateKey(d).slice(0, 7));
  }
  return (
    <Card className="calendar">
      <div className="card-heading">
        <h3>
          {first.toLocaleDateString("zh-CN", {
            year: "numeric",
            month: "long",
          })}
        </h3>
        <div className="actions">
          <button
            className="icon-button"
            aria-label="上个月"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="icon-button"
            aria-label="下个月"
            onClick={() => move(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const day = `${month}-${String(i + 1).padStart(2, "0")}`;
          const actual = periods.some(
            (p) => day >= p.date && day < addDays(p.date, p.length),
          );
          const forecast =
            !actual &&
            !!latest &&
            day >= predicted &&
            day < addDays(predicted, latest.length);
          return (
            <span
              key={day}
              className={`calendar-day ${actual ? "actual" : ""} ${forecast ? "forecast" : ""} ${day === today ? "today" : ""}`}
              aria-label={`${day}${actual ? " 已记录经期" : forecast ? " 预测经期" : ""}${day === today ? " 今天" : ""}`}
            >
              {i + 1}
            </span>
          );
        })}
      </div>
      <div className="legend">
        <span>
          <i className="actual" />
          已记录
        </span>
        <span>
          <i className="forecast" />
          预测
        </span>
        <button
          className="text-button"
          onClick={() => setMonth(today.slice(0, 7))}
        >
          回到本月
        </button>
      </div>
      <p className="fine-print">
        只显示下一次预测窗口，不将预测自动保存为实际经期。
      </p>
    </Card>
  );
}
function SettingsPage({
  data,
  commit,
  api,
  setApi,
  mode,
  busy,
  confirm,
}: {
  data: Data;
  commit: (d: Data, m?: string) => Promise<void>;
  api: ApiConfig;
  setApi: (a: ApiConfig) => void;
  mode: Mode;
  busy: boolean;
  confirm: (title: string, body: string, action: () => Promise<void>) => void;
}) {
  const [weight, setWeight] = useState(String(data.profile.weight));
  const [stride, setStride] = useState(String(data.profile.stride));
  const [goal, setGoal] = useState(String(data.profile.stepGoal));
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="settings-grid">
      <Card>
        <h3>
          <ActivityIcon size={19} />
          运动参数
        </h3>
        <form
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              !range(+weight, 20, 300) ||
              !range(+stride, 0.2, 1.5) ||
              !range(+goal, 1000, 50000)
            ) {
              setError("体重需为20–300kg，步幅0.2–1.5m，目标1000–50000步。");
              return;
            }
            try {
              await commit({
                ...data,
                profile: {
                  weight: +weight,
                  stride: +stride,
                  stepGoal: Math.round(+goal),
                },
              });
              setError("");
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <Field label="体重（kg）">
            <input
              type="number"
              min="20"
              max="300"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </Field>
          <Field label="步幅（米 / 步）">
            <input
              type="number"
              min="0.2"
              max="1.5"
              step="0.01"
              value={stride}
              onChange={(e) => setStride(e.target.value)}
            />
          </Field>
          <Field label="每日步数目标">
            <input
              type="number"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </Field>
          <p className="fine-print">
            默认 60kg、0.7m，仅为初始参数，请按自身情况修改。
          </p>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            保存运动参数
          </button>
        </form>
      </Card>
      <Card>
        <h3>
          <Camera size={19} />
          照片识别接口
        </h3>
        <p className="muted">
          可选功能。填写你自己的 OpenAI 兼容视觉服务，不需要自建服务器。
        </p>
        <Field
          label="完整 HTTPS 接口地址"
          hint="例如服务商文档中的 /v1/chat/completions 地址"
        >
          <input
            type="url"
            value={api.endpoint}
            placeholder="https://你的服务商/v1/chat/completions"
            onChange={(e) => setApi({ ...api, endpoint: e.target.value })}
          />
        </Field>
        <Field label="视觉模型名称">
          <input
            value={api.model}
            placeholder="填写服务商提供的模型名"
            onChange={(e) => setApi({ ...api, model: e.target.value })}
          />
        </Field>
        <Field label="API 密钥（仅本次打开有效）">
          <span className="secret-field">
            <input
              type={show ? "text" : "password"}
              autoComplete="off"
              value={api.key}
              onChange={(e) => setApi({ ...api, key: e.target.value })}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={show ? "隐藏密钥" : "显示密钥"}
              aria-pressed={show}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </Field>
        <p className="fine-print">
          配置即时生效但不落盘。刷新或关闭后清除。服务商可能收费并保留上传内容；浏览器访问需要接口允许
          CORS。
        </p>
        <button onClick={() => setApi({ endpoint: "", model: "", key: "" })}>
          清除接口配置
        </button>
      </Card>
      <Card>
        <h3>
          <ShieldCheck size={19} />
          数据与隐私
        </h3>
        <p className="muted">
          无账号、无分析追踪。记录保存在当前设备，演示与个人数据互相独立。浏览器存储未单独加密，请勿在公用电脑记录真实隐私。
        </p>
        <div className="settings-actions">
          <button
            onClick={() =>
              confirm(
                "导出当前记录？",
                "导出文件包含运动、饮食和经期等隐私。请自行保管，不要上传到 GitHub。",
                async () => {
                  const blob = new Blob([JSON.stringify(data, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `悦己-${mode}-${dateKey()}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                },
              )
            }
          >
            <Download size={18} />
            导出当前记录
          </button>
          <button
            className="danger"
            onClick={() =>
              confirm(
                mode === "demo" ? "重置演示数据？" : "清空个人数据？",
                mode === "demo"
                  ? "当前演示记录将替换为初始样例，个人数据不受影响。"
                  : "将永久删除本机个人记录并取消已安排的提醒，无法撤销。",
                async () => {
                  if (mode === "personal")
                    for (const r of data.reminders)
                      await cancelReminder(r.nativeId);
                  await commit(
                    mode === "demo" ? demoData() : emptyData(),
                    "当前模式数据已重置",
                  );
                },
              )
            }
          >
            <Trash2 size={18} />
            {mode === "demo" ? "重置演示数据" : "清空个人数据"}
          </button>
        </div>
      </Card>
      <Card>
        <h3>
          <Smartphone size={19} />
          关于悦己
        </h3>
        <p>本地健康生活助手 · 1.0.0</p>
        <p className="muted">
          Android App
          与浏览器共用界面。计步、系统通知需真机权限；演示模式不读取传感器，也不会自动发送照片。
        </p>
        <a
          className="text-button"
          href="https://github.com/liuyun-654/sirenzhuli"
          target="_blank"
          rel="noreferrer"
        >
          查看项目源代码
          <ArrowUpRight size={16} />
        </a>
      </Card>
    </div>
  );
}
function EditorView({
  editor,
  data,
  mode,
  api,
  commit,
  onClose,
  busy: parentBusy,
}: {
  editor: NonNullable<Editor>;
  data: Data;
  mode: Mode;
  api: ApiConfig;
  commit: (d: Data, m?: string) => Promise<void>;
  onClose: () => void;
  busy: boolean;
}) {
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const busy = parentBusy || submitting;
  const closeRequest = useRef<(() => void) | null>(null);
  const entry = "entry" in editor ? editor.entry : undefined;
  const [date, setDate] = useState(
    entry && "date" in entry ? entry.date : dateKey(),
  );
  const [kind, setKind] = useState<ActivityKind>(
    editor.type === "activity" && editor.entry ? editor.entry.kind : "walk",
  );
  const [minutes, setMinutes] = useState(
    String(
      editor.type === "activity" && editor.entry ? editor.entry.minutes : 30,
    ),
  );
  const [steps, setSteps] = useState(
    String(
      editor.type === "activity" && editor.entry ? editor.entry.steps : 3000,
    ),
  );
  const [name, setName] = useState(
    editor.type === "meal" && editor.entry ? editor.entry.name : "",
  );
  const [grams, setGrams] = useState(
    String(editor.type === "meal" && editor.entry ? editor.entry.grams : 200),
  );
  const [per100, setPer100] = useState(
    String(editor.type === "meal" && editor.entry ? editor.entry.per100 : 100),
  );
  const [slot, setSlot] = useState(
    editor.type === "meal" && editor.entry ? editor.entry.slot : "午餐",
  );
  const [length, setLength] = useState(
    String(editor.type === "period" && editor.entry ? editor.entry.length : 5),
  );
  const [cycle, setCycle] = useState(
    String(editor.type === "period" && editor.entry ? editor.entry.cycle : 28),
  );
  const [title, setTitle] = useState("");
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 3600000);
    return `${dateKey(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  });
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [photo, setPhoto] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const fail = (message: string) => {
    setError(message);
    setTimeout(() => {
      form.current?.querySelector<HTMLInputElement>("input")?.focus();
    }, 0);
  };
  async function submit() {
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setError("");
    try {
      if (editor.type === "photo" && !result) {
        return fail("请先完成识别并核对结果，或取消后改用手动记录。");
      }
      if (editor.type === "confirm") {
        await editor.action();
        onClose();
        return;
      }
      if (editor.type === "activity") {
        if (
          !validDate(date) ||
          date > dateKey() ||
          !range(+minutes, 1, 1440) ||
          !range(+steps, 0, 100000) ||
          !Number.isInteger(+steps)
        )
          return fail(
            "请选择今天或更早的日期，时长1–1440分钟，步数为0–100000的整数。",
          );
        const a: Activity = {
          id: entry?.id || uid(),
          date,
          kind,
          minutes: +minutes,
          steps: kind === "rope" ? 0 : +steps,
          weight: editor.entry?.weight ?? data.profile.weight,
          stride: editor.entry?.stride ?? data.profile.stride,
          source: mode === "demo" ? "demo" : "manual",
        };
        await commit({
          ...data,
          activities: entry
            ? data.activities.map((x) => (x.id === entry.id ? a : x))
            : [...data.activities, a],
        });
      }
      if (editor.type === "meal" || editor.type === "photo") {
        if (
          !validDate(date) ||
          date > dateKey() ||
          !name.trim() ||
          name.length > 80 ||
          !range(+grams, 1, 3000) ||
          !per100.trim() ||
          !range(+per100, 0, 1000)
        )
          return fail(
            "填写食物名称（80字以内）、1–3000克份量、0–1000大卡/100克，以及今天或更早的日期。",
          );
        const m: Meal = {
          id: entry?.id || uid(),
          date,
          name: name.trim(),
          grams: +grams,
          per100: +per100,
          slot,
          source:
            mode === "demo"
              ? "demo"
              : editor.type === "photo"
                ? "ai"
                : "manual",
        };
        await commit({
          ...data,
          meals: entry
            ? data.meals.map((x) => (x.id === entry.id ? m : x))
            : [...data.meals, m],
        });
      }
      if (editor.type === "period") {
        if (
          !validDate(date) ||
          date > dateKey() ||
          !Number.isInteger(+cycle) ||
          !Number.isInteger(+length) ||
          !range(+length, 1, 15) ||
          !range(+cycle, 15, 60)
        )
          return fail(
            "开始日不能晚于今天，经期1–15天，周期15–60天，均为整数。",
          );
        if (
          data.periods.some(
            (p) =>
              p.id !== entry?.id &&
              date < addDays(p.date, p.length) &&
              addDays(date, +length) > p.date,
          )
        )
          return fail("这段日期与已有经期重叠，请编辑已有记录。");
        const p: Period = {
          id: entry?.id || uid(),
          date,
          length: +length,
          cycle: +cycle,
        };
        await commit({
          ...data,
          periods: entry
            ? data.periods.map((x) => (x.id === entry.id ? p : x))
            : [...data.periods, p],
        });
      }
      if (editor.type === "reminder") {
        if (
          !title.trim() ||
          title.length > 80 ||
          !Number.isFinite(new Date(at).getTime()) ||
          new Date(at).getTime() <= Date.now()
        )
          return fail("请输入80字以内的标题，并选择未来的提醒时间。");
        let nativeId =
          (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1;
        while (data.reminders.some((r) => r.nativeId === nativeId))
          nativeId = (nativeId % 2147483646) + 1;
        const r: Reminder = {
          id: uid(),
          title: title.trim(),
          at: new Date(at).toISOString(),
          notified: false,
          nativeId,
        };
        if (mode === "personal") await scheduleReminder(r);
        try {
          await commit(
            { ...data, reminders: [...data.reminders, r] },
            native && mode === "personal"
              ? "提醒已安排，请保持系统通知开启"
              : "已保存，页面打开时会提醒",
          );
        } catch (e) {
          if (mode === "personal") await cancelReminder(nativeId);
          throw e;
        }
      }
      onClose();
    } catch (e) {
      fail(e instanceof Error ? e.message : "保存失败，请重试。");
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }
  async function identify() {
    if (mode === "demo") {
      setName("鸡胸肉蔬菜饭");
      setGrams("420");
      setPer100("135");
      setResult(true);
      setDirty(true);
      return;
    }
    if (!photo || !consent) return fail("请先选择照片并同意本次上传。");
    setLoading(true);
    setError("");
    const control = new AbortController();
    abort.current = control;
    const timer = setTimeout(() => control.abort(), 30000);
    try {
      const food = parseFood(await recognize(photo, api, control.signal));
      setName(food.name);
      setGrams(String(food.grams));
      setPer100(String(food.per100));
      setResult(true);
      setDirty(true);
    } catch (e) {
      setError(
        control.signal.aborted
          ? "识别已取消或超时，可重试。"
          : e instanceof TypeError
            ? "连接失败。请检查网络和服务商 CORS 设置，或改用手动记录。"
            : (e as Error).message,
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }
  const names = {
    activity: entry ? "编辑运动" : "添加运动",
    meal: entry ? "编辑饮食" : "手动记录饮食",
    period: entry ? "编辑经期" : "记录经期",
    reminder: "添加日程提醒",
    photo: "拍照记录",
    confirm: editor.type === "confirm" ? editor.title : "",
  };
  return (
    <Modal
      closeRequest={closeRequest}
      title={names[editor.type]}
      dirty={dirty && !busy && !loading}
      onClose={() => {
        if (!busy && !loading) onClose();
      }}
    >
      <form
        ref={form}
        noValidate
        onChange={() => setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !loading) void submit();
        }}
      >
        {editor.type === "confirm" && <p>{editor.body}</p>}
        {editor.type === "activity" && (
          <>
            <Field label="活动类型">
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ActivityKind)}
              >
                {Object.entries(ACTIVITIES).map(([k, a]) => (
                  <option value={k} key={k}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="活动时长（分钟）">
              <input
                type="number"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              />
            </Field>
            {kind !== "rope" && (
              <Field label="步数">
                <input
                  type="number"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                />
              </Field>
            )}
            <div className="estimate">
              估算消耗{" "}
              <strong>
                {range(+minutes, 1, 1440)
                  ? calories(
                      kind,
                      +minutes,
                      editor.entry?.weight ?? data.profile.weight,
                    )
                  : "—"}
              </strong>{" "}
              大卡
            </div>
          </>
        )}
        {editor.type === "photo" && (
          <>
            <div className="photo-zone">
              {photo ? (
                <img src={photo} alt="本次待识别食物照片" />
              ) : (
                <Camera size={40} />
              )}
              <Field label="选择照片 / 手机拍照">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  disabled={loading}
                  onChange={async (e) => {
                    setResult(false);
                    setConsent(false);
                    setPhoto("");
                    setError("");
                    const f = e.target.files?.[0];
                    if (f)
                      try {
                        setPhoto(await preparePhoto(f));
                      } catch (err) {
                        setError((err as Error).message);
                      }
                  }}
                />
              </Field>
              <small>JPG / PNG / WebP · 最大 8MB · 照片不保存到日志</small>
            </div>
            {mode === "demo" ? (
              <div className="notice">
                演示使用固定“鸡胸肉蔬菜饭”样例，不分析照片，也不上传。
              </div>
            ) : (
              <>
                <p className="fine-print">
                  发送到：{api.endpoint || "尚未配置，请先到设置填写接口"}
                  。可能产生服务商费用，照片识别无法准确判断份量和油量。
                </p>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  同意将此照片发送至上述服务商，仅用于本次识别
                </label>
              </>
            )}
            <div className="actions">
              <button
                type="button"
                disabled={
                  loading || (mode === "personal" && (!photo || !consent))
                }
                onClick={() => void identify()}
              >
                {loading
                  ? "正在识别…"
                  : mode === "demo"
                    ? "展示模拟识别结果"
                    : "上传并识别"}
              </button>
              {loading && (
                <button type="button" onClick={() => abort.current?.abort()}>
                  取消识别
                </button>
              )}
            </div>
            {result && (
              <p className="notice">
                {mode === "demo" ? "模拟结果" : "模型估算"} ·
                请核对食物名称和份量，再确认保存。
              </p>
            )}
          </>
        )}
        {(editor.type === "meal" || (editor.type === "photo" && result)) && (
          <>
            <Field label="食物名称">
              <input
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <div className="form-row">
              <Field label="份量（克）">
                <input
                  type="number"
                  value={grams}
                  onChange={(e) => setGrams(e.target.value)}
                />
              </Field>
              <Field label="每100克热量（大卡）">
                <input
                  type="number"
                  value={per100}
                  onChange={(e) => setPer100(e.target.value)}
                />
              </Field>
            </div>
            <Field label="餐次">
              <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                {["早餐", "午餐", "晚餐", "加餐"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <div className="estimate">
              本次记录{" "}
              <strong>
                {range(+grams, 1, 3000) && range(+per100, 0, 1000)
                  ? mealCalories({ grams: +grams, per100: +per100 })
                  : "—"}
              </strong>{" "}
              大卡
            </div>
          </>
        )}
        {editor.type === "period" && (
          <>
            <Field label="经期天数">
              <input
                type="number"
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
            </Field>
            <Field label="通常周期（天）">
              <input
                type="number"
                value={cycle}
                onChange={(e) => setCycle(e.target.value)}
              />
            </Field>
            <p className="fine-print">
              结束日按开始日和经期天数记录。预测仅供日历参考，不标记安全期。
            </p>
          </>
        )}
        {["activity", "meal", "period"].includes(editor.type) ||
        (editor.type === "photo" && result) ? (
          <Field label={editor.type === "period" ? "开始日期" : "记录日期"}>
            <input
              type="date"
              max={dateKey()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        ) : null}
        {editor.type === "reminder" && (
          <>
            <Field label="提醒标题">
              <input
                maxLength={80}
                placeholder="例如：晚饭后散步"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </Field>
            <Field label="提醒时间">
              <input
                type="datetime-local"
                value={at}
                onChange={(e) => setAt(e.target.value)}
              />
            </Field>
            <p className="fine-print">
              {native && mode === "personal"
                ? "系统通知只显示通用文案，保护锁屏隐私；实际送达可能受省电影响。"
                : "浏览器需保持页面打开；关闭后不会产生系统提醒。"}
            </p>
          </>
        )}
        {error && (
          <p className="error" id="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions modal-actions">
          <button
            type="button"
            autoFocus={editor.type === "confirm"}
            disabled={busy || loading}
            onClick={() => closeRequest.current?.()}
          >
            取消
          </button>
          {(editor.type !== "photo" || result) && (
            <button
              className={editor.type === "confirm" ? "danger" : "primary"}
              disabled={busy || loading}
              aria-describedby={error ? "form-error" : undefined}
            >
              {busy
                ? "正在保存…"
                : editor.type === "confirm"
                  ? editor.title.startsWith("删除")
                    ? "删除记录"
                    : editor.title.startsWith("导出")
                      ? "导出记录"
                      : editor.title.startsWith("清空")
                        ? "清空个人数据"
                        : "重置演示数据"
                  : editor.type === "photo"
                    ? "确认份量并保存"
                    : "保存记录"}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
