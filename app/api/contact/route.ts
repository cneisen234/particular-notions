import { CONTACT_TOPICS, contactProblems, typed } from "@/lib/details";
import { notifyContactMessage } from "@/lib/notifications";
import { notifyChange } from "@/lib/pilot-light";
import { isHuman, NOT_HUMAN } from "@/lib/recaptcha";
import { refuse } from "@/lib/refuse";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return refuse(400, { message: "Something went wrong. Please try again." });
  // Only a bot fills in the box people can't see: it's thanked, and nothing is sent.
  if (typed(body.company)) return Response.json({ ok: true });
  if (!(await isHuman(request, body.token, "contact"))) return refuse(400, { message: NOT_HUMAN, refresh: true });

  const topic = CONTACT_TOPICS.find((t) => t === body.topic) ?? "Something else";
  const contact = { name: typed(body.name), email: typed(body.email), phone: typed(body.phone), topic, message: typed(body.message) };
  const problems = contactProblems(contact);
  if (Object.keys(problems).length) return refuse(400, { message: "Some boxes need attention.", problems });

  // Two ways, so one that fails loses nothing: Pilot Light, and an email the shop can answer.
  const [recorded, emailed] = await Promise.all([
    notifyChange({ type: "contact.submitted", payload: { ...contact, phone: contact.phone || undefined } }).then(
      (r) => r.recorded,
      (err) => {
        console.error("[contact] Pilot Light couldn't be updated about a message:", err);
        return false;
      },
    ),
    notifyContactMessage(contact),
  ]);
  if (!recorded && !emailed) return refuse(502, { message: "Your message couldn’t be sent right now. Please try again, or email me directly." });
  return Response.json({ ok: true });
}
