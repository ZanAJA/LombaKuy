import { OAuthSignIn } from "./oauth-sign-in";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, X } from "lucide-react";
import { Emblem } from "../Brand";
import "../../auth.css";

type Props = {
  register: boolean; name: string; email: string; password: string;
  busy: boolean; error: string;
  onName: (value: string) => void; onEmail: (value: string) => void; onPassword: (value: string) => void;
  onSubmit: (event: FormEvent) => void; onSwitch: () => void; onClose: () => void;
};
export function LoginSignup(props: Props) {
  const [showPassword, setShowPassword] = useState(false);
  return <div className="auth-card">
    <button type="button" className="auth-close" aria-label="Tutup" onClick={props.onClose}><X size={20} /></button>
    <header className="auth-header">
      <div className="auth-brand"><Emblem /><span>LombaKuy</span></div>
      <h2 id="auth-heading">{props.register ? "Buat akunmu." : "Selamat datang kembali."}</h2>
      {props.register && <p>Temukan lomba dan bangun tim pertamamu.</p>}
    </header>
    <OAuthSignIn busy={props.busy} />
    <form onSubmit={props.onSubmit} className="auth-form" aria-busy={props.busy}>
      <fieldset disabled={props.busy}>
        {props.register && <div className="auth-field"><label htmlFor="auth-name">Nama lengkap</label><input id="auth-name" name="name" required minLength={2} maxLength={80} autoComplete="name" value={props.name} onChange={event => props.onName(event.target.value)} placeholder="Nama kamu" /></div>}
        <div className="auth-field"><label htmlFor="auth-email">Email</label><input id="auth-email" name="email" type="email" required autoComplete="email" value={props.email} onChange={event => props.onEmail(event.target.value)} placeholder="nama@email.com" /></div>
        <div className="auth-field"><label htmlFor="auth-password">Kata sandi</label><div className="auth-password"><input id="auth-password" name="password" type={showPassword ? "text" : "password"} required minLength={props.register ? 12 : 1} maxLength={72} autoComplete={props.register ? "new-password" : "current-password"} aria-describedby={props.register ? "auth-password-hint" : undefined} value={props.password} onChange={event => props.onPassword(event.target.value)} placeholder={props.register ? "Minimal 12 karakter" : "Masukkan kata sandi"} /><button type="button" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>{props.register && <small id="auth-password-hint">Gunakan minimal 12 karakter.</small>}</div>
        {props.error && <p role="alert" className="auth-error">{props.error}</p>}
        <button type="submit" className="auth-submit">{props.busy ? "Memprosesâ€¦" : props.register ? "Buat akun" : "Masuk"}</button>
      </fieldset>
    </form>
    <footer className="auth-footer"><span>{props.register ? "Sudah punya akun?" : "Belum punya akun?"}</span><button disabled={props.busy} type="button" onClick={() => { setShowPassword(false); props.onSwitch(); }}>{props.register ? "Masuk" : "Daftar sekarang"}</button></footer>
  </div>;
}
