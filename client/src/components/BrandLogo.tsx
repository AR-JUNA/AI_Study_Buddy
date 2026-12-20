import { cn } from "@/lib/utils";
import { USER_UPLOADED_LOGO_DATA_URI } from "@/lib/embeddedBrandAssets";
import { useState } from "react";

type BrandLogoProps = {
  className?: string;
  title?: string;
};

const USER_UPLOADED_LOGO_SRC = USER_UPLOADED_LOGO_DATA_URI;

/**
 * Displays the user's approved AI Study Buddy logo. An inline mark is kept as
 * a visual fallback in the rare event that an external browser cannot load the
 * managed asset route.
 */
export function BrandLogo({
  className,
  title = "AI Study Buddy logo",
}: BrandLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  if (!imageFailed) {
    return (
      <img
        src={USER_UPLOADED_LOGO_SRC}
        alt={title}
        className={cn("shrink-0 object-contain", className)}
        onError={() => setImageFailed(true)}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 64 64"
      role="img"
      aria-label={title}
      className={cn("shrink-0", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="64" height="64" rx="18" fill="#F7FBFA" />
      <path
        d="M12 22.5C17.3 20.1 23 20.3 28.5 23.1v23.5C23 43.8 17.3 43.6 12 46V22.5Z"
        fill="#D8EEE8"
        stroke="#24756B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M52 22.5C46.7 20.1 41 20.3 35.5 23.1v23.5C41 43.8 46.7 43.6 52 46V22.5Z"
        fill="#C7E3DD"
        stroke="#24756B"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M28.5 23.1h7" stroke="#24756B" strokeWidth="2.5" />
      <path
        d="M25 31.8c0-3.9 3.1-7 7-7s7 3.1 7 7v4.9c0 3.9-3.1 7-7 7s-7-3.1-7-7v-4.9Z"
        fill="#FFFFFF"
        stroke="#183B46"
        strokeWidth="2.2"
      />
      <circle cx="29.4" cy="34" r="1.3" fill="#183B46" />
      <circle cx="34.6" cy="34" r="1.3" fill="#183B46" />
      <path
        d="M28.9 38c1.8 1.5 4.4 1.5 6.2 0"
        fill="none"
        stroke="#24756B"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M32 12v4M22.5 15.9l2.8 2.8M41.5 15.9l-2.8 2.8"
        stroke="#D49A43"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
