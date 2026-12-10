import { cn } from "@/components/ui";
import { initials } from "@/lib/profil/schema";

const SIZE = {
  sm: "size-9 text-sm",
  md: "size-12 text-base",
  xl: "size-28 text-3xl",
} as const;

/** Round profile photo, or the person's initials when there is no photo. */
export function UserAvatar({
  nama,
  url,
  size = "md",
  className,
}: {
  nama: string;
  url?: string | null;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-primary/15 font-semibold text-primary",
        SIZE[size],
        className,
      )}
    >
      {url ? (
        // Signed/data URLs from storage; next/image optimisation does not apply.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={`Foto profil ${nama}`} className="size-full object-cover" />
      ) : (
        <span aria-hidden="true">{initials(nama)}</span>
      )}
    </span>
  );
}
