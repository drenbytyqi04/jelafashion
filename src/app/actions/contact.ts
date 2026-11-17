"use server";

import { getLocale } from "next-intl/server";
import { createTranslator } from "next-intl";
import type { Locale } from "@/lib/catalog/types";
import { getProduct } from "@/lib/catalog/repository";
import { pick } from "@/lib/catalog/types";
import { sendTelegram } from "@/lib/notify/telegram";
import { sendEmail, shopInbox } from "@/lib/email/send";
import { siteOrigin } from "@/lib/site-origin";
import { withinRateLimit } from "@/lib/security/rate-limit";
import { contactSchema } from "@/lib/validation/contact";
import { SimpleEmail } from "@/emails/simple-email";

export type ContactResult = { ok: true } | { ok: false; error: "invalid" | "failure" };

/**
 * Contact form: the atelier gets the message (reply-to the sender), the sender gets a
 * short receipt in her language (without the message). Limited per address. A filled honeypot is accepted silently and dropped.
 */
export async function sendContactMessage(input: unknown): Promise<ContactResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const v = parsed.data;
  if (v.website) return { ok: true };
  if (!(await withinRateLimit("contact"))) return { ok: false, error: "failure" };
  const to = shopInbox();
  if (!to) {
    console.error("[contact] no SHOP_NOTIFICATION_EMAIL or NEXT_PUBLIC_CONTACT_EMAIL configured");
    return { ok: false, error: "failure" };
  }

  const locale = (await getLocale()) as Locale;
  const origin = await siteOrigin();
  const sq = createTranslator({ locale: "sq", messages: (await import("../../../messages/sq.json")).default });
  const own = createTranslator({ locale, messages: (await import(`../../../messages/${locale}.json`)).default });
  const product = v.dress ? await getProduct(v.dress) : null;
  const topic = sq(`pages.contact.topics.${v.topic}`);

  const lines = [
    sq("emails.contact.shopIntro"),
    `${v.name} · ${v.email}${v.phone ? ` · ${v.phone}` : ""}`,
    ...(v.orderNumber ? [`${sq("pages.contact.orderNumber")}: ${v.orderNumber}`] : []),
    ...(product ? [sq("pages.contact.dressNote", { name: pick(product.name, "sq") })] : []),
    `${sq("pages.contact.message")}:`,
    v.message,
  ];
  const subject = sq("emails.contact.shopSubject", { name: v.name, topic });
  // Email and Telegram both try; the message counts as delivered if either arrives.
  const [byEmail, byTelegram] = await Promise.all([
    sendEmail({
      to,
      replyTo: v.email,
      subject,
      tag: "contact",
      react: SimpleEmail({ lang: "sq", preview: v.message.slice(0, 90), label: topic, heading: v.name, paragraphs: lines, footer: sq("emails.footer"), siteUrl: `${origin}/sq` }),
    }),
    sendTelegram([subject, ...lines].join("\n")),
  ]);
  if (!byEmail && !byTelegram) return { ok: false, error: "failure" };

  await sendEmail({
    to: v.email,
    replyTo: to,
    subject: own("emails.contact.receiptSubject"),
    tag: "contact-receipt",
    react: SimpleEmail({
      lang: locale,
      preview: own("emails.contact.receiptText"),
      heading: own("emails.contact.receiptHeading", { name: v.name.split(" ")[0] }),
      // The message is not echoed back: otherwise the form could relay any text to any address.
      paragraphs: [own("emails.contact.receiptText")],
      footer: own("emails.footer"),
      siteUrl: `${origin}/${locale}`,
    }),
  });
  return { ok: true };
}
