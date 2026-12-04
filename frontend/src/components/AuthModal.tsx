import { useEffect, useRef, useState } from "react";
import type { UserProfile } from "../types";
import { workspaceRequest, WorkspaceRequestError } from "../lib/workspace";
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
    } catch (failure) { setError(authErrorMessage(failure, register)); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="auth-dialog" aria-labelledby="auth-heading" onCancel={onClose}>
    <LoginSignup key={isOpen ? "open" : "closed"} register={register} name={name} email={email} password={password} busy={busy} error={error}
      onName={setName} onEmail={setEmail} onPassword={setPassword} onSubmit={submit} onClose={onClose}
      onSwitch={() => { setRegister(value => !value); setError(""); setPassword(""); }} />
  </dialog>;
}

// Turns API and network failures into short, actionable Indonesian messages.
function authErrorMessage(failure: unknown, register: boolean): string {
  if (!(failure instanceof WorkspaceRequestError)) {
    return "Tidak bisa terhubung ke server. Periksa koneksi internetmu, lalu coba lagi.";
  }
  switch (failure.status) {
    case 401: return "Email atau kata sandi salah. Periksa lagi, ya.";
    case 409: return "Email ini sudah terdaftar. Coba masuk dengan email tersebut.";
    case 429: return "Terlalu banyak percobaan. Tunggu sekitar satu menit, lalu coba lagi.";
    case 400: return register
      ? "Data belum valid. Pastikan nama 2–80 karakter, email benar, dan kata sandi 12–72 karakter."
      : "Email atau kata sandi belum valid.";
    case 404: case 502: case 503: case 504:
      return "Server sedang tidak tersedia. Coba lagi beberapa saat lagi.";
    default:
      return failure.status >= 500
        ? "Terjadi gangguan di server. Coba lagi beberapa saat lagi."
        : "Permintaan gagal. Silakan coba lagi.";
  }
}
