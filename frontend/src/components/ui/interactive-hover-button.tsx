import { forwardRef, type ButtonHTMLAttributes } from "react";
import { ArrowRight } from "lucide-react";
import "./interactive-hover-button.css";

interface InteractiveHoverButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  text?: string;
}

export const InteractiveHoverButton = forwardRef<HTMLButtonElement, InteractiveHoverButtonProps>(
  ({ text = "Button", className = "", type = "button", ...props }, ref) => <button
    ref={ref} type={type} className={`interactive-hover-button ${className}`.trim()} {...props}>
    <span className="interactive-hover-button-label">{text}</span>
    <span className="interactive-hover-button-reveal" aria-hidden="true"><span>{text}</span><ArrowRight size={17} strokeWidth={2}/></span>
    <span className="interactive-hover-button-fill" aria-hidden="true"/>
  </button>
);
InteractiveHoverButton.displayName = "InteractiveHoverButton";
