import { canManage } from "@/lib/event-policy";
import { getCurrentUser } from "@/server/auth";
import { policyView } from "@/server/events";
import { findImageOwner } from "@/server/queries";
import { isStorageKey, storage } from "@/server/storage";

/** Images are as private as their event: public only while it is published. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/media/[key]">,
) {
  const { key } = await params;
  const missing = () => new Response("Not found", { status: 404 });
  if (!isStorageKey(key)) return missing();

  const event = await findImageOwner(key);
  if (!event) return missing();
  const isPublic = event.status === "published";
  if (!isPublic && !canManage(await getCurrentUser(), policyView(event))) {
    return missing();
  }

  const data = await storage.read(key);
  if (!data) return missing();
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": isPublic ? "public, max-age=3600" : "private, no-store",
    },
  });
}
