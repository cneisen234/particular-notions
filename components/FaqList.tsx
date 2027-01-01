"use client";

import { useState } from "react";
import { Card } from "./Card";
import Icon from "./Icon";
import Title from "./Title";

export type Faq = { question: string; answer: string };

export default function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="space-y-4">
      {faqs.map((faq, i) => (
        <Question key={faq.question} id={`faq-answer-${i}`} {...faq} />
      ))}
    </div>
  );
}

function Question({ id, question, answer }: Faq & { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card look="cream">
      <Title as="h2" look="question">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} className="flex w-full items-center justify-between gap-8 px-6 py-5 text-left">
          {question}
          <span className={`shrink-0 text-sage-deep transition-transform duration-300 ${open ? "rotate-180" : ""}`}>
            <Icon name="down" size={24} />
          </span>
        </button>
      </Title>
      <div id={id} inert={!open} className={`grid transition-[grid-template-rows] duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <p className="px-6 pb-5 leading-relaxed whitespace-pre-line text-muted">{answer}</p>
        </div>
      </div>
    </Card>
  );
}
