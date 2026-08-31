import { Preferences } from "@capacitor/preferences";
import { demoData, emptyData, validateData, type Data } from "./domain";
export type Mode = "demo" | "personal";
const key = (mode: Mode) => `yueji-v1-${mode}`;
export async function readData(mode: Mode): Promise<Data> {
  const { value } = await Preferences.get({ key: key(mode) });
  if (!value) return mode === "demo" ? demoData() : emptyData();
  const data: unknown = JSON.parse(value);
  validateData(data);
  return data;
}
export async function saveData(mode: Mode, data: Data, revision: number) {
  const write = async () => {
    const current = await Preferences.get({ key: key(mode) });
    if (current.value && JSON.parse(current.value).revision !== revision)
      throw new Error("数据已在另一窗口修改，请刷新后重试。");
    const next = { ...data, revision: revision + 1 };
    validateData(next);
    await Preferences.set({ key: key(mode), value: JSON.stringify(next) });
    return next;
  };
  return navigator.locks ? navigator.locks.request(key(mode), write) : write();
}
