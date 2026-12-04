import { OAuthSignIn } from "./oauth-sign-in";
import { SignInPortal } from "./pro-sign-in-animation";
import { Emblem } from "../Brand";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, Mail, UserRound, X } from "lucide-react";
import "../../auth.css";

type Props = {
  register: boolean; name: string; email: string; password: string;
  busy: boolean; error: string;
  onName: (value: string) => void; onEmail: (value: string) => void; onPassword: (value: string) => void;
  onSubmit: (event: FormEvent) => void; onSwitch: () => void; onClose: () => void;
};
// Staggered entrance: each block rises 60ms after the one before it.
const rise = (step: number) => ({ "--rise-delay": `${step * 60}ms` }) as CSSProperties;

type Field = "name" | "email" | "password";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 12;

function validate(register: boolean, name: string, email: string, password: string) {
  const errors: Partial<Record<Field, string>> = {};
  const trimmedName = name.trim();
  if (register) {
    if (!trimmedName) errors.name = "Nama wajib diisi.";
    else if (trimmedName.length < 2) errors.name = "Nama minimal 2 karakter.";
  }
  const trimmedEmail = email.trim();
  if (!trimmedEmail) errors.email = "Email wajib diisi.";
  else if (!EMAIL.test(trimmedEmail)) errors.email = "Format email belum benar. Contoh: nama@kampus.ac.id";
  if (!password) errors.password = "Kata sandi wajib diisi.";
  else if (register && password.length < MIN_PASSWORD) errors.password = `Kata sandi minimal ${MIN_PASSWORD} karakter, kurang ${MIN_PASSWORD - password.length} lagi.`;
  else if (password.length > 72) errors.password = "Kata sandi maksimal 72 karakter.";
  return errors;
}

function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return <p id={id} className="auth-field-error" role="alert"><CircleAlert size={15} aria-hidden="true" />{children}</p>;
}

export function LoginSignup(props: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [shake, setShake] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = validate(props.register, props.name, props.email, props.password);
  const visible = (field: Field) => (submitted || touched[field]) ? errors[field] : undefined;
  const blur = (field: Field) => () => setTouched(value => value[field] ? value : { ...value, [field]: true });
  const switchMode = () => { setShowPassword(false); setTouched({}); setSubmitted(false); props.onSwitch(); };
  useEffect(() => { if (props.error) setShake(value => value + 1); }, [props.error]);
  const submit = (event: FormEvent) => {
    setSubmitted(true);
    const order: Field[] = ["name", "email", "password"];
    const first = order.find(field => errors[field]);
    if (first) {
      event.preventDefault();
      setShake(value => value + 1);
      formRef.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
      return;
    }
    props.onSubmit(event);
  };
  const invalid = (field: Field) => visible(field) ? { "aria-invalid": true, "aria-describedby": `auth-${field}-error` } : {};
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
      <form ref={formRef} noValidate onSubmit={submit} className="auth-form" aria-busy={props.busy} data-shake={shake % 2 ? "a" : shake ? "b" : undefined}>
        <fieldset disabled={props.busy}>
          {props.register && <div className="auth-field floo-rise" style={rise(step++)}><label className="auth-input" data-invalid={visible("name") ? "" : undefined}><UserRound size={20} aria-hidden="true" /><span className="sr-only">Nama lengkap</span>
            <input name="name" required minLength={2} maxLength={80} autoComplete="name" value={props.name} onChange={event => props.onName(event.target.value)} onBlur={blur("name")} placeholder="Nama lengkap" {...invalid("name")} /></label>
            <FieldError id="auth-name-error">{visible("name")}</FieldError></div>}
          <div className="auth-field floo-rise" style={rise(step++)}><label className="auth-input" data-invalid={visible("email") ? "" : undefined}><Mail size={20} aria-hidden="true" /><span className="sr-only">Email</span>
            <input id="auth-email" name="email" type="email" required autoComplete="email" value={props.email} onChange={event => props.onEmail(event.target.value)} onBlur={blur("email")} placeholder="Alamat email" {...invalid("email")} /></label>
            <FieldError id="auth-email-error">{visible("email")}</FieldError></div>
          <div className="auth-field floo-rise" style={rise(step++)}><label className="auth-input" data-invalid={visible("password") ? "" : undefined}><LockKeyhole size={20} aria-hidden="true" /><span className="sr-only">Kata sandi</span>
            <input id="auth-password" name="password" type={showPassword ? "text" : "password"} required minLength={props.register ? 12 : 1} maxLength={72} autoComplete={props.register ? "new-password" : "current-password"} aria-describedby={props.register ? "auth-password-hint" : undefined} value={props.password} onChange={event => props.onPassword(event.target.value)} onBlur={blur("password")} placeholder={props.register ? "Kata sandi (min. 12 karakter)" : "Kata sandi"} {...invalid("password")} />
            <button type="button" className="auth-eye" aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={20} /> : <Eye size={20} />}</button></label>
            <FieldError id="auth-password-error">{visible("password")}</FieldError></div>
          {props.register && <small id="auth-password-hint" className="auth-hint">Gunakan minimal 12 karakter.</small>}
          {props.error && <p role="alert" className="auth-error auth-error-banner"><CircleAlert size={18} aria-hidden="true" /><span>{props.error}</span></p>}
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
