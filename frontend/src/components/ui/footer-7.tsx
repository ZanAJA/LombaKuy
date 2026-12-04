import "./footer-7.css";
import { Instagram, Music2, Linkedin, Twitter, Facebook, Youtube, Github } from "lucide-react";
import { socialLinks, type SocialPlatform } from "../../lib/social-links";

const socialPlatforms = {
  instagram: { label: "Instagram", Icon: Instagram },
  tiktok: { label: "TikTok", Icon: Music2 },
  linkedin: { label: "LinkedIn", Icon: Linkedin },
  x: { label: "X", Icon: Twitter },
  facebook: { label: "Facebook", Icon: Facebook },
  youtube: { label: "YouTube", Icon: Youtube },
  github: { label: "GitHub", Icon: Github },
} satisfies Record<SocialPlatform, { label: string; Icon: typeof Instagram }>;

type FooterLink = { name: string; href: string };
type FooterSection = { title: string; links: FooterLink[] };

const sections: FooterSection[] = [
  { title: "Temukan", links: [{ name: "Jelajahi lomba", href: "#/explore" }, { name: "Cari tim", href: "#/teams" }] },
  { title: "Akun", links: [{ name: "Dashboard", href: "#/dashboard" }, { name: "Draf lomba", href: "#/drafts" }] },
  { title: "Kompekan", links: [{ name: "Beranda", href: "#/home" }, { name: "Cara kerja", href: "#how-it-works" }] },
];

export function Footer7({ onShowHowItWorks }: { onShowHowItWorks: () => void }) {
  return <footer className="footer-seven" aria-label="Footer Kompekan">
    <div className="footer-seven-main">
      <div className="footer-seven-brand">
        <a className="footer-seven-logo" href="#/home" aria-label="Kompekan, beranda">
          <img className="brand-logo brand-logo-light" src="/kompekan-wordmark.svg" alt="" aria-hidden="true"/>
          <img className="brand-logo brand-logo-dark" src="/kompekan-wordmark-dark.svg" alt="" aria-hidden="true"/>
        </a>
        <p>Temukan lombamu. Pahami aturannya. Bangun tim terbaikmu.</p>
        {socialLinks.length > 0 && <nav className="footer-seven-socials" aria-label="Media sosial Kompekan">
          {socialLinks.map(({ platform, href }) => {
            const { label, Icon } = socialPlatforms[platform];
            return <a key={platform} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Kompekan di ${label} (tab baru)`} title={label}><Icon size={21} strokeWidth={1.8} aria-hidden="true"/></a>;
          })}
        </nav>}
      </div>
      <nav className="footer-seven-sections" aria-label="Tautan footer">
        {sections.map(section => <div key={section.title}>
          <h2>{section.title}</h2>
          <ul>{section.links.map(link => <li key={link.name}><a href={link.href} onClick={link.href === "#how-it-works" ? event => { event.preventDefault(); onShowHowItWorks(); } : undefined}>{link.name}</a></li>)}</ul>
        </div>)}
      </nav>
    </div>
    <div className="footer-seven-bottom">
      <small>© {new Date().getFullYear()} Kompekan</small>
      <span>Peluang berikutnya dimulai dari kamu.</span>
    </div>
  </footer>;
}
