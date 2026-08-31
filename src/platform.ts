import {
  Capacitor,
  registerPlugin,
  type PluginListenerHandle,
} from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { Reminder } from "./domain";
export const native = Capacitor.getPlatform() === "android";
export const StepCounter = registerPlugin<{
  start(): Promise<{ available: boolean }>;
  stop(): Promise<void>;
  addListener(
    event: "steps",
    listener: (v: { steps: number; date: string }) => void,
  ): Promise<PluginListenerHandle>;
}>("StepCounter");
export async function scheduleReminder(reminder: Reminder) {
  if (!native) return;
  const permission = await LocalNotifications.requestPermissions();
  if (permission.display !== "granted")
    throw new Error("通知权限未开启。请到系统设置允许通知后重试。");
  await LocalNotifications.schedule({
    notifications: [
      {
        id: reminder.nativeId,
        isExactNotification: false,
        title: "悦己 · 日程提醒",
        body: "你有一条日程提醒，打开悦己查看。",
        schedule: { at: new Date(reminder.at) },
        extra: { reminderId: reminder.id },
      },
    ],
  });
}
export async function cancelReminder(id: number) {
  if (native) await LocalNotifications.cancel({ notifications: [{ id }] });
}
export async function preparePhoto(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size === 0 ||
    file.size > 8 * 1024 * 1024
  )
    throw new Error("请选择 8MB 以内的 JPG、PNG 或 WebP 图片。");
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法处理照片，请手动记录。");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    bitmap.close();
  }
}
export interface ApiConfig {
  endpoint: string;
  model: string;
  key: string;
}
export async function recognize(
  photo: string,
  config: ApiConfig,
  signal: AbortSignal,
) {
  let url: URL;
  try {
    url = new URL(config.endpoint);
  } catch {
    throw new Error("请输入完整 HTTPS 接口地址。");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("接口必须使用 HTTPS，且不能含凭据、查询参数或片段。");
  if (!config.key.trim() || !config.model.trim())
    throw new Error("请先在设置中填写模型和密钥。");
  const response = await fetch(url, {
    method: "POST",
    signal,
    credentials: "omit",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.key}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      max_tokens: 300,
      messages: [
        {
          role: "system",
          content:
            'Estimate food in the image. Return only JSON with name (Chinese, <=80 characters), grams (1-3000, estimated total portion), per100 (0-1000 kcal per 100g). No medical advice. If no food is visible return {"error":"not_food"}.',
        },
        {
          role: "user",
          content: [
            { type: "text", text: "估算图中食物名称、份量和每100克热量。" },
            { type: "image_url", image_url: { url: photo } },
          ],
        },
      ],
    }),
  });
  if (!response.ok)
    throw new Error(
      `识别服务返回 ${response.status}，请检查接口、额度和密钥。`,
    );
  const json = await response.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== "string")
    throw new Error("接口未返回可用结果，请手动记录或重试。");
  return content;
}
