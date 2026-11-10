import { useEffect, useRef, useState } from "react";
import type { UserProfile } from "../types";
import { workspaceRequest } from "../lib/workspace";
import { LoginSignup } from "./ui/login-signup";

interface AuthModalProps {
  isOpen: boolean;
  initialError?: string;
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
}
export function AuthModal({ isOpen, onClose, onLoginSuccess, initialError = "" }: AuthModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [register, setRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (isOpen) { dialog.current?.showModal(); setError(initialError); }
    else { dialog.current?.close(); setPassword(""); }
  }, [isOpen, initialError]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const profile = await workspaceRequest<UserProfile>(register ? "/auth/register" : "/auth/login", "POST", { name, email, password });
      onLoginSuccess(profile); onClose();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Sign in failed"); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="auth-dialog" aria-labelledby="auth-heading" onCancel={onClose}>
    <LoginSignup key={isOpen ? "open" : "closed"} register={register} name={name} email={email} password={password} busy={busy} error={error}
      onName={setName} onEmail={setEmail} onPassword={setPassword} onSubmit={submit} onClose={onClose}
      onSwitch={() => { setRegister(value => !value); setError(""); setPassword(""); }} />
  </dialog>;
}
