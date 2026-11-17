"use server";

import { revalidatePath } from "next/cache";
import { adminOrNull } from "@/lib/auth/viewer";
import { linkLatestChat, sendTelegram, unlinkChat } from "@/lib/notify/telegram";

export type NotifyResult = { ok: true; message: string } | { ok: false; error: string };

/** Links the chat that just pressed Start in the atelier's bot. */
export async function linkTelegram(): Promise<NotifyResult> {
  if (!(await adminOrNull())) return { ok: false, error: "Nuk ke qasje." };
  const res = await linkLatestChat();
  revalidatePath("/admin/notifications");
  if (res.ok) return { ok: true, message: `U lidh me ${res.name}. Shiko mesazhin në Telegram.` };
  return {
    ok: false,
    error:
      res.reason === "token"
        ? "Mungon TELEGRAM_BOT_TOKEN në Vercel."
        : res.reason === "noMessage"
          ? "Hap botin në Telegram, shtyp Start ose shkruaj një mesazh, pastaj provo sërish."
          : "Lidhja nuk u ruajt. Provo sërish.",
  };
}

export async function testTelegram(): Promise<NotifyResult> {
  if (!(await adminOrNull())) return { ok: false, error: "Nuk ke qasje." };
  const ok = await sendTelegram("Jela Fashion: ky është një mesazh provë. Njoftimet e porosive vijnë këtu.");
  return ok ? { ok: true, message: "Mesazhi provë u dërgua." } : { ok: false, error: "Mesazhi nuk u dërgua. Kontrollo lidhjen." };
}

export async function unlinkTelegram(): Promise<NotifyResult> {
  if (!(await adminOrNull())) return { ok: false, error: "Nuk ke qasje." };
  try {
    await unlinkChat();
  } catch {
    return { ok: false, error: "Nuk u shkëput. Provo sërish." };
  }
  revalidatePath("/admin/notifications");
  return { ok: true, message: "Telegram-i u shkëput." };
}
