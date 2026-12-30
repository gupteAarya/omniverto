import { ArrowUpRight, Coffee } from "lucide-react";

export function SupportLink({ iconOnly = false }: { iconOnly?: boolean }) {
  return (
    <a
      className={iconOnly ? "coffee-shortcut glass" : "support-link"}
      title={iconOnly ? "Support Omniverto" : undefined}
      aria-label={iconOnly ? "Support Omniverto on Buy Me a Coffee" : undefined}
      href="https://buymeacoffee.com/gupteaarya"
      target="_blank"
      rel="noopener noreferrer"
    >
      {iconOnly ? (
        <Coffee size={19} aria-hidden="true" />
      ) : (
        <>
          Support Omniverto <ArrowUpRight size={16} aria-hidden="true" />
        </>
      )}
    </a>
  );
}
