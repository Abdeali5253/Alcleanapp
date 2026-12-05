import { Link } from "react-router-dom";
import alcleanLogo from "../assets/logo.png";
import { brand, isAlbizco } from "../config/brand";

interface LogoProps {
  className?: string;
  linkTo?: string;
  size?: "sm" | "md" | "lg";
}

export function Logo({ className = "", linkTo = "/", size = "md" }: LogoProps) {
  const sizeClasses = {
    sm: "h-8 w-auto",
    md: "h-10 w-auto",
    lg: "h-14 w-auto",
  };

  const logoContent = (
    <img
      src={isAlbizco ? brand.logo : alcleanLogo}
      alt={brand.name}
      className={`${sizeClasses[size]} object-contain ${className}`}
    />
  );

  // Don't wrap in Link if linkTo is empty or if we're outside Router context
  if (linkTo && linkTo.trim() !== "") {
    return (
      <Link to={linkTo} className="inline-block">
        {logoContent}
      </Link>
    );
  }

  return logoContent;
}
