import { IMAGE_RULES, type ImageKind } from "@/lib/validation";

/**
 * A plain <img>: uploads are already resized to these exact dimensions, and
 * the next/image optimizer fetches without cookies, so it could not load the
 * images of unpublished events.
 */
export function EventImage({
  kind,
  imageKey,
  alt = "",
  priority = false,
  className,
}: {
  kind: ImageKind;
  imageKey: string;
  alt?: string;
  priority?: boolean;
  className?: string;
}) {
  const { width, height } = IMAGE_RULES[kind];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/media/${imageKey}`}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      className={className}
    />
  );
}
