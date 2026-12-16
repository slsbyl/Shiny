import { Link } from "react-router-dom";
import logo from "@/assets/brand/shiny-logo.webp";
import { cn } from "@/lib/utils";

/** The Shiny wordmark (leopard-tail "S" with the paw over the i). */
const Logo = ({ className, linked = true }: { className?: string; linked?: boolean }) => {
  const image = (
    <img
      src={logo}
      alt="Shiny"
      width={640}
      height={419}
      className={cn("h-auto w-[8.25rem] select-none", className)}
      draggable={false}
    />
  );
  return linked ? (
    <Link to="/" aria-label="Shiny home" className="inline-block shrink-0 transition-transform duration-300 hover:-rotate-1 hover:scale-[1.02]">
      {image}
    </Link>
  ) : (
    image
  );
};

export default Logo;
