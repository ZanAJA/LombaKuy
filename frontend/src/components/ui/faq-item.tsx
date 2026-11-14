import { useId, useState } from "react";
import "./faq-item.css";

export function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return <div className="faq-item" data-open={open}>
    <h3 className="faq-item-heading">
      <button type="button" id={`${id}-question`} aria-expanded={open}
        aria-controls={`${id}-answer`} onClick={() => setOpen(value => !value)}>
        {question}
        <span className="faq-item-icon" aria-hidden="true" />
      </button>
    </h3>
    <div id={`${id}-answer`} className="faq-item-answer" aria-labelledby={`${id}-question`}
      aria-hidden={!open} inert={!open}>
      <div className="faq-item-answer-inner"><p>{answer}</p></div>
    </div>
  </div>;
}
