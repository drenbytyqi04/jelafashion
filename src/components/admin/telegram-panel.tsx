"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { linkTelegram, testTelegram, unlinkTelegram, type NotifyResult } from "@/app/actions/admin-notify";
import { toast } from "@/stores/toast";
import { Btn, Panel } from "./ui";

/** Admin → Njoftimet: connect the atelier's Telegram to the shop alerts. */
export function TelegramPanel({
  configured,
  bot,
  linked,
}: {
  configured: boolean;
  bot: string | null;
  linked: { name: string; linkedAt: string } | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<NotifyResult>) =>
    start(async () => {
      const res = await action();
      toast({ title: res.ok ? res.message : res.error });
      router.refresh();
    });

  return (
    <Panel title="Telegram">
      <div className="flex flex-col gap-5 text-[0.875rem]">
        <p>
          Çdo porosi e re, dëshmi pagese, pagesë me kartë dhe mesazh nga kontakti vjen si mesazh në Telegram, me lidhjen
          për ta hapur porosinë këtu.
        </p>

        {!configured ? (
          <ol className="list-decimal space-y-2 pl-5 text-stone">
            <li>
              Në Telegram hap <strong className="text-ink">@BotFather</strong>, shkruaj <code>/newbot</code> dhe jepi një emër,
              p.sh. “Jela Fashion Porosi”. BotFather të jep një token.
            </li>
            <li>
              Në Vercel → Settings → Environment Variables shto <code>TELEGRAM_BOT_TOKEN</code> me atë token, pastaj bëj
              Redeploy.
            </li>
            <li>Kthehu këtu për ta lidhur.</li>
          </ol>
        ) : linked ? (
          <>
            <p className="rounded-admin border border-hairline bg-ivory px-4 py-3">
              E lidhur me <strong>{linked.name}</strong>
              {linked.linkedAt && <span className="text-stone"> · që nga {new Date(linked.linkedAt).toLocaleDateString("sq-AL")}</span>}
            </p>
            <div className="flex flex-wrap gap-3">
              <Btn variant="primary" loading={pending} onClick={() => run(testTelegram)}>
                Dërgo një mesazh provë
              </Btn>
              <Btn variant="ghost" disabled={pending} onClick={() => run(linkTelegram)}>
                Lidh një chat tjetër
              </Btn>
              <Btn variant="danger" disabled={pending} onClick={() => run(unlinkTelegram)}>
                Shkëput
              </Btn>
            </div>
          </>
        ) : (
          <>
            <ol className="list-decimal space-y-2 pl-5 text-stone">
              <li>
                Hap botin në Telegram
                {bot && (
                  <>
                    {": "}
                    <a href={`https://t.me/${bot}`} target="_blank" rel="noopener" className="text-ink underline underline-offset-4">
                      @{bot}
                    </a>
                  </>
                )}
                , dhe shtyp <strong className="text-ink">Start</strong>.
              </li>
              <li>Pastaj shtyp butonin më poshtë.</li>
            </ol>
            <div>
              <Btn variant="primary" loading={pending} onClick={() => run(linkTelegram)}>
                Lidh Telegram-in
              </Btn>
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}
