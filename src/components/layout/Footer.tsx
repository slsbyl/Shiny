import { Link } from "react-router-dom";
import Logo from "@/components/brand/Logo";
import Paw from "@/components/brand/Paw";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/brand/SocialIcons";
import { SOCIAL_LINKS } from "@/lib/constants";

const LINKS = [
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
  { label: "Shipping", to: "/shipping" },
  { label: "Returns", to: "/returns" },
  { label: "FAQ", to: "/faq" },
];

const SOCIALS = [
  { label: "Instagram", href: SOCIAL_LINKS.instagram, Icon: InstagramIcon },
  { label: "Facebook", href: SOCIAL_LINKS.facebook, Icon: FacebookIcon },
  { label: "TikTok", href: SOCIAL_LINKS.tiktok, Icon: TikTokIcon },
];

const socialClass =
  "grid h-11 w-11 place-items-center rounded-full text-ink transition-all duration-300 hover:-translate-y-0.5 hover:bg-blush hover:text-ink md:h-[min(2.5vw,2.25rem)] md:w-[min(2.5vw,2.25rem)]";

/** Phones: stacked and centred with comfortable tap targets. From tablets up: one row, as in the mockup. */
const Footer = () => (
  <footer className="bg-paper">
    <div className="mx-auto max-w-[1120px] px-5 pb-6 pt-8 md:px-[min(3vw,2.5rem)] md:pb-[min(2.2vw,2rem)] md:pt-[min(2.8vw,2.5rem)]">
      <div className="flex flex-col items-center gap-5 md:flex-row md:gap-0">
        <Logo className="w-[96px] md:w-[min(8.2vw,7.4rem)]" />

        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-1 md:ml-auto md:flex-nowrap md:gap-x-[min(2.2vw,2.5rem)]">
          {LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex min-h-[44px] items-center whitespace-nowrap font-display text-[0.72rem] uppercase tracking-[0.14em] text-ink/90 transition-colors hover:text-rose md:min-h-0 md:text-[min(0.85vw,0.72rem)] md:tracking-[0.12em]"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <span aria-hidden className="mx-[min(2.2vw,2rem)] hidden h-[min(2.5vw,2.25rem)] w-px bg-ink/20 md:block" />

        <ul className="flex items-center gap-2 md:gap-[min(1.1vw,1rem)]">
          {SOCIALS.map(({ label, href, Icon }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Shiny on ${label}`} className={socialClass}>
                <Icon className="h-5 w-5 md:h-[min(1.5vw,1.375rem)] md:w-[min(1.5vw,1.375rem)]" />
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col-reverse items-center gap-2 border-t border-ink/10 pt-5 text-center font-serif text-[0.82rem] text-ink/80 md:mt-[min(2.5vw,2.25rem)] md:flex-row md:justify-between md:border-0 md:pt-0 md:text-[min(0.9vw,0.8rem)]">
        <p>© {new Date().getFullYear()} Shiny. All rights reserved.</p>
        <p className="eyebrow flex items-center gap-[0.5em] text-[0.62rem] tracking-[0.18em] text-ink/80 md:text-[min(0.7vw,0.6rem)]">
          Fashion looks better on you <Paw className="h-[1.6em] w-[1.6em] text-rose" />
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
