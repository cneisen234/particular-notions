"use client";

import { useEffect, useRef, useState } from "react";
import { CONTACT_TOPICS, contactProblems, type Contact } from "@/lib/details";
import { sendForm } from "@/lib/send";
import { Button } from "./Button";
import { ChoiceBox, Form, FormFoot, LongBox, TextBox, useForm } from "./form";
import RoundIcon from "./RoundIcon";
import Title from "./Title";
import { useKept } from "./use-kept";

const START: Contact = { name: "", email: "", phone: "", topic: CONTACT_TOPICS[0], message: "" };

export default function ContactForm() {
  const [contact, change] = useKept("megans-contact", START);
  const [company, setCompany] = useState("");
  const [sent, setSent] = useState(false);
  const sentRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) sentRef.current?.focus();
  }, [sent]);

  const form = useForm(contactProblems(contact), async () => {
    const answer = await sendForm("/api/contact", "contact", { ...contact, company });
    if (!answer.ok) return answer;
    change({ topic: START.topic, message: "" });
    setSent(true);
  });

  if (sent)
    return (
      <div className="py-10 text-center">
        <div className="mb-5 flex justify-center">
          <RoundIcon big name="check" />
        </div>
        <Title as="h3" look="underIcon" ref={sentRef} tabIndex={-1}>
          Message sent!
        </Title>
        <p className="text-lg text-muted">Thanks for reaching out — I&apos;ll get back to you as soon as I can.</p>
        <div className="mt-8">
          <Button look="gold" onClick={() => setSent(false)}>
            Send another
          </Button>
        </div>
      </div>
    );

  return (
    <Form form={form} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <TextBox label="Name" name="name" required autoComplete="name" placeholder="Jane Smith" value={contact.name} onChange={(name) => change({ name })} />
        <TextBox label="Email" name="email" kind="email" required placeholder="you@email.com" value={contact.email} onChange={(email) => change({ email })} />
        <TextBox label="Phone" name="phone" kind="phone" optional placeholder="(555) 123-4567" value={contact.phone} onChange={(phone) => change({ phone })} />
        <ChoiceBox label="What's it about?" name="topic" options={CONTACT_TOPICS.map((t) => ({ value: t, label: t }))} value={contact.topic} onChange={(topic) => change({ topic })} />
      </div>
      <LongBox label="Your message" name="message" required rows={5} placeholder="How can I help?" value={contact.message} onChange={(message) => change({ message })} />

      {/* Bots fill in every box; people never see this one. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <TextBox label="Company" name="company" tabIndex={-1} autoComplete="off" value={company} onChange={setCompany} />
      </div>

      <FormFoot form={form} sending="Sending…">
        Send message
      </FormFoot>
    </Form>
  );
}
