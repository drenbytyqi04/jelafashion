import { requireAdmin } from "@/lib/auth/viewer";
import { botUsername, linkedChat, telegramConfigured } from "@/lib/notify/telegram";
import { shopInbox } from "@/lib/email/send";
import { TelegramPanel } from "@/components/admin/telegram-panel";
import { PageHeader, Panel } from "@/components/admin/ui";

export const metadata = { title: "Njoftimet" };

export default async function AdminNotifications() {
  await requireAdmin();
  const configured = telegramConfigured();
  const [bot, linked] = configured ? await Promise.all([botUsername(), linkedChat()]) : [null, null];
  return (
    <>
      <PageHeader title="Njoftimet" description="Ku vijnë njoftimet për porositë e reja dhe mesazhet e klienteve." />
      <div className="flex max-w-2xl flex-col gap-6">
        <TelegramPanel configured={configured} bot={bot} linked={linked && { name: linked.name, linkedAt: linked.linkedAt }} />
        <Panel title="Email">
          <p className="text-[0.875rem]">
            Njoftimet shkojnë edhe te <strong>{shopInbox()}</strong>
            {process.env.RESEND_API_KEY ? "." : ", por vetëm pasi të vendoset RESEND_API_KEY në Vercel."}
          </p>
        </Panel>
      </div>
    </>
  );
}
