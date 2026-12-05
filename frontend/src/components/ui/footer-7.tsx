import "./footer-7.css";
import type { MouseEvent } from "react";
import { Instagram, Linkedin, Mail, Music2, Twitter } from "lucide-react";
import { socialLinks, type SocialPlatform } from "../../lib/social-links";

const socialPlatforms = {
  instagram: { label: "Instagram", Icon: Instagram },
  tiktok: { label: "TikTok", Icon: Music2 },
  x: { label: "X", Icon: Twitter },
  linkedin: { label: "LinkedIn", Icon: Linkedin },
  email: { label: "Email", Icon: Mail },
} satisfies Record<SocialPlatform, { label: string; Icon: typeof Instagram }>;

type FooterLink = { name: string; href: string; onClick?: (event: MouseEvent<HTMLAnchorElement>) => void };
type FooterSection = { title: string; links: FooterLink[] };

interface FooterProps {
  signedIn: boolean;
  onShowSection: (id: string) => void;
  onOpenUpload: () => void;
  onOpenAuth: () => void;
}

export function Footer7({ signedIn, onShowSection, onOpenUpload, onOpenAuth }: FooterProps) {
  const run = (action: () => void) => (event: MouseEvent<HTMLAnchorElement>) => { event.preventDefault(); action(); };
  const sections: FooterSection[] = [
    { title: "Jelajahi", links: [
      { name: "Jelajahi lomba", href: "#/explore" },
      { name: "Cari tim", href: "#/teams" },
      { name: "Unggah poster", href: "#/home", onClick: run(onOpenUpload) },
    ] },
    { title: "Akun", links: signedIn
      ? [{ name: "Dashboard", href: "#/dashboard" }, { name: "Draf lomba", href: "#/drafts" }, { name: "Kalender", href: "#/calendar" }]
      : [{ name: "Masuk", href: "#/home", onClick: run(onOpenAuth) }, { name: "Dashboard", href: "#/dashboard" }, { name: "Draf lomba", href: "#/drafts" }] },
    { title: "Bantuan", links: [
      { name: "Cara kerja", href: "#how-it-works", onClick: run(() => onShowSection("how-it-works")) },
      { name: "FAQ", href: "#faq", onClick: run(() => onShowSection("faq")) },
    ] },
  ];

  return <footer className="footer-seven" aria-label="Footer Kompekan">
    <div className="footer-seven-main">
      <div className="footer-seven-brand">
        <a className="footer-seven-logo" href="#/home" aria-label="Kompekan, beranda">
          <img className="brand-logo brand-logo-light" src="/kompekan-wordmark.svg" alt="" aria-hidden="true"/>
          <img className="brand-logo brand-logo-dark" src="/kompekan-wordmark-dark.svg" alt="" aria-hidden="true"/>
        </a>
        <p>Temukan lomba antarkampus, pahami aturannya, dan bangun tim terbaikmu.</p>
        <div className="footer-seven-follow">
          <h2>Ikuti kami</h2>
          <ul className="footer-seven-socials" aria-label="Media sosial Kompekan">
            {socialLinks.map(({ platform, href }) => {
              const { label, Icon } = socialPlatforms[platform];
              const icon = <Icon size={19} strokeWidth={1.8} aria-hidden="true"/>;
              return <li key={platform}>{href
                ? <a href={href} target={platform === "email" ? undefined : "_blank"} rel="noopener noreferrer" aria-label={platform === "email" ? "Kirim email ke Kompekan" : `Kompekan di ${label} (tab baru)`} title={label}>{icon}</a>
                : <span aria-disabled="true" role="img" aria-label={`${label} Kompekan, belum tersedia`} title={`${label}: segera hadir`}>{icon}</span>}</li>;
            })}
          </ul>
        </div>
      </div>
      <nav className="footer-seven-sections" aria-label="Tautan footer">
        {sections.map(section => <div key={section.title}>
          <h2>{section.title}</h2>
          <ul>{section.links.map(link => <li key={link.name}><a href={link.href} onClick={link.onClick}>{link.name}</a></li>)}</ul>
        </div>)}
      </nav>
    </div>
    <div className="footer-seven-bottom">
      <small>© {new Date().getFullYear()} Kompekan. Dibuat untuk mahasiswa Indonesia.</small>
      <span>Peluang berikutnya dimulai dari kamu.</span>
    </div>
  </footer>;
}
