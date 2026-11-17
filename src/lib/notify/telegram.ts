import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { localDataEnabled } from "@/lib/local-db";
import { serviceSupabase } from "@/lib/supabase/service-client";

/**
 * Shop alerts on Telegram: the atelier's own bot (TELEGRAM_BOT_TOKEN, from @BotFather)
 * messages the chat linked in Admin → Njoftimet. TELEGRAM_CHAT_ID overrides the linked
 * chat. Nothing here ever throws: an alert must not break an order.
 */
type TelegramLink = { chatId: number; name: string; linkedAt: string };

const KEY = "telegram";
const LOCAL_FILE = path.join(process.cwd(), ".data", "telegram.json");
const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || null;
export const telegramConfigured = () => Boolean(token());

async function api<T>(method: string, body?: unknown): Promise<T | null> {
  const t = token();
  if (!t) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!json.ok) {
      console.error(`[telegram] ${method} failed: ${json.description ?? res.status}`);
      return null;
    }
    return json.result ?? null;
  } catch (err) {
    console.error(`[telegram] ${method} failed`, err);
    return null;
  }
}

export async function linkedChat(): Promise<TelegramLink | null> {
  const fromEnv = Number(process.env.TELEGRAM_CHAT_ID);
  if (fromEnv) return { chatId: fromEnv, name: "TELEGRAM_CHAT_ID", linkedAt: "" };
  try {
    const db = serviceSupabase();
    if (db) {
      const { data } = await db.from("private_settings").select("value").eq("key", KEY).maybeSingle();
      return (data?.value as TelegramLink | undefined) ?? null;
    }
    if (localDataEnabled()) return JSON.parse(await readFile(LOCAL_FILE, "utf8")) as TelegramLink;
  } catch {}
  return null;
}

async function saveLink(link: TelegramLink | null) {
  const db = serviceSupabase();
  if (db) {
    const { error } = link
      ? await db.from("private_settings").upsert({ key: KEY, value: link })
      : await db.from("private_settings").delete().eq("key", KEY);
    if (error) throw new Error(error.message);
    return;
  }
  if (!localDataEnabled()) throw new Error("No storage for the Telegram link");
  await mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await writeFile(LOCAL_FILE, JSON.stringify(link));
}

/** The bot's @username, to show "open the bot" in the admin. */
export async function botUsername(): Promise<string | null> {
  const me = await api<{ username?: string }>("getMe");
  return me?.username ?? null;
}

/** Sends a plain-text message to the linked chat. False when not set up or on failure. */
export async function sendTelegram(text: string): Promise<boolean> {
  const chat = await linkedChat();
  if (!chat || !token()) return false;
  const sent = await api("sendMessage", { chat_id: chat.chatId, text: text.slice(0, 4000), link_preview_options: { is_disabled: true } });
  return Boolean(sent);
}

type Update = { message?: { chat: { id: number; type: string; first_name?: string; last_name?: string; username?: string; title?: string } } };

/**
 * Links the chat that most recently wrote to the bot (after she presses Start) and sends
 * a confirmation there. Returns the chat's name, or null when nobody has written yet.
 */
export async function linkLatestChat(): Promise<{ ok: true; name: string } | { ok: false; reason: "token" | "noMessage" | "failure" }> {
  if (!token()) return { ok: false, reason: "token" };
  const updates = await api<Update[]>("getUpdates", { allowed_updates: ["message"] });
  if (!updates) return { ok: false, reason: "failure" };
  const chat = [...updates].reverse().find((u) => u.message)?.message?.chat;
  if (!chat) return { ok: false, reason: "noMessage" };
  const name = chat.title ?? ([chat.first_name, chat.last_name].filter(Boolean).join(" ") || chat.username || String(chat.id));
  try {
    await saveLink({ chatId: chat.id, name, linkedAt: new Date().toISOString() });
  } catch (err) {
    console.error("[telegram] link not saved", err);
    return { ok: false, reason: "failure" };
  }
  await api("sendMessage", { chat_id: chat.id, text: "Jela Fashion: njoftimet e porosive do të vijnë këtu." });
  return { ok: true, name };
}

export async function unlinkChat() {
  await saveLink(null);
}
