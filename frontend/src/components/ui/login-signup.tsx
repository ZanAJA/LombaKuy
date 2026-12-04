import { OAuthSignIn } from "./oauth-sign-in";
import { SignInPortal } from "./pro-sign-in-animation";
import { Emblem } from "../Brand";
import { useState, type CSSProperties, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from "lucide-react";
import "../../auth.css";

type Props = {
  register: boolean; name: string; email: string; password: string;
  busy: boolean; error: string;
  onName: (value: string) => void; onEmail: (value: string) => void; onPassword: (value: string) => void;
  onSubmit: (event: FormEvent) => void; onSwitch: () => void; onClose: () => void;
};
// Staggered entrance: each block rises 60ms after the one before it.
const rise = (step: number) => ({ "--rise-delay": `${step * 60}ms` }) as CSSProperties;

export function LoginSignup(props: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [hovering, setHovering] = useState(false);
  const switchMode = () => { setShowPassword(false); props.onSwitch(); };
  let step = 0;
  return <SignInPortal hovering={hovering} className="auth-portal">
    <header className="auth-top">
      <span className="auth-top-brand">
        <img className="brand-logo brand-logo-light" src="/kompekan-wordmark.svg" alt="Kompekan" />
        <img className="brand-logo brand-logo-dark" src="/kompekan-wordmark-dark.svg" alt="" aria-hidden="true" />
      </span>
      <div className="auth-top-actions">
        <span className="auth-join">{props.register ? "Sudah punya akun?" : "Baru di Kompekan?"}
          <button type="button" disabled={props.busy} onClick={switchMode}>{props.register ? "Masuk" : "Buat akun"}<ArrowRight size={16} aria-hidden="true" /></button>
        </span>
        <button type="button" className="auth-close" aria-label="Tutup" onClick={props.onClose}><X size={20} /></button>
      </div>
    </header>

    <main className="auth-col" key={props.register ? "register" : "login"}>
      <Emblem className="auth-mark floo-rise" style={rise(step++)} />
      <h2 id="auth-heading" className="floo-rise" style={rise(step++)}>{props.register ? "Buat akunmu." : "Selamat datang kembali."}</h2>
      <p className="auth-sub floo-rise" style={rise(step++)}>{props.register ? "Temukan lomba dan bangun tim pertamamu." : "Lomba dan timmu sudah menunggu."}</p>
      <form onSubmit={props.onSubmit} className="auth-form" aria-busy={props.busy}>
        <fieldset disabled={props.busy}>
          {props.register && <label className="auth-input floo-rise" style={rise(step++)}><UserRound size={20} aria-hidden="true" /><span className="sr-only">Nama lengkap</span>
            <input name="name" required minLength={2} maxLength={80} autoComplete="name" value={props.name} onChange={event => props.onName(event.target.value)} placeholder="Nama lengkap" /></label>}
          <label className="auth-input floo-rise" style={rise(step++)}><Mail size={20} aria-hidden="true" /><span className="sr-only">Email</span>
            <input id="auth-email" name="email" type="email" required autoComplete="email" value={props.email} onChange={event => props.onEmail(event.target.value)} placeholder="Alamat email" /></label>
          <label className="auth-input floo-rise" style={rise(step++)}><LockKeyhole size={20} aria-hidden="true" /><span className="sr-only">Kata sandi</span>
            <input id="auth-password" name="password" type={showPassword ? "text" : "password"} required minLength={props.register ? 12 : 1} maxLength={72} autoComplete={props.register ? "new-password" : "current-password"} aria-describedby={props.register ? "auth-password-hint" : undefined} value={props.password} onChange={event => props.onPassword(event.target.value)} placeholder={props.register ? "Kata sandi (min. 12 karakter)" : "Kata sandi"} />
            <button type="button" className="auth-eye" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button></label>
          {props.register && <small id="auth-password-hint" className="auth-hint">Gunakan minimal 12 karakter.</small>}
          {props.error && <p role="alert" className="auth-error">{props.error}</p>}
          <button type="submit" className="auth-submit floo-rise" style={rise(step++)} onPointerEnter={() => setHovering(true)} onPointerLeave={() => setHovering(false)}>
            {props.busy ? "Memproses…" : props.register ? "Buat akun" : "Masuk"}<ArrowRight size={18} aria-hidden="true" />
          </button>
        </fieldset>
      </form>
      <div className="floo-rise" style={rise(step++)}><OAuthSignIn busy={props.busy} /></div>
    </main>

    <footer className="auth-foot"><span>Peluang berikutnya dimulai dari kamu.</span></footer>
  </SignInPortal>;
}
