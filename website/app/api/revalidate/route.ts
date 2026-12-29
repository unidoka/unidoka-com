import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

/**
 * Tag-based cache invalidation for admin writes.
 *
 * Editors save on a different subdomain but are served by the same
 * Next.js process, so the request lands in the same ISR cache. Only
 * authenticated admins with the matching permission may flush a tag
 * family; a public caller could otherwise force repeated cache misses.
 */
const ALLOWED_PREFIXES = ["solutions", "solution:", "articles", "article:", "events", "event:"];

function permissionForTag(tag: string): string | null {
  if (tag === "articles" || tag.startsWith("article:")) return "admin.articles";
  if (tag === "solutions" || tag.startsWith("solution:")) return "admin.solutions";
  if (tag === "events" || tag.startsWith("event:")) return "admin.events";
  return null;
}

type AdminUser = { role?: string; permissions?: string[] };

async function loadAdminUser(): Promise<
  { user: AdminUser } | { response: NextResponse }
> {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "unauthorized" },
        { status: 401 },
      ),
    };
  }

  const baseUrl =
    process.env.API_BASE_URL_INTERNAL ||
    process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "no_base_url" },
        { status: 500 },
      ),
    };
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/v1/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "backend_unreachable" },
        { status: 502 },
      ),
    };
  }

  if (!res.ok) {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "unauthorized", status: res.status },
        { status: res.status === 401 ? 401 : 502 },
      ),
    };
  }

  let user: AdminUser | null = null;
  try {
    user = await res.json();
  } catch {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "invalid_backend_response" },
        { status: 502 },
      ),
    };
  }

  if (!user || (user.role !== "admin" && user.role !== "root")) {
    return {
      response: NextResponse.json(
        { revalidated: false, reason: "forbidden" },
        { status: 403 },
      ),
    };
  }
  return { user };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ revalidated: false, reason: "invalid_json" }, { status: 400 });
  }

  const raw = (body as { tags?: unknown })?.tags;
  const tags = Array.isArray(raw)
    ? raw.filter(
        (tag): tag is string =>
          typeof tag === "string" &&
          ALLOWED_PREFIXES.some((prefix) => tag === prefix || tag.startsWith(prefix)),
      )
    : [];

  if (tags.length === 0) {
    return NextResponse.json({ revalidated: false, reason: "no_valid_tags" }, { status: 400 });
  }

  const auth = await loadAdminUser();
  if ("response" in auth) return auth.response;

  if (auth.user.role !== "root") {
    const granted = new Set(auth.user.permissions ?? []);
    const required = new Set(
      tags.map(permissionForTag).filter((p): p is string => p !== null),
    );
    for (const permission of required) {
      if (!granted.has(permission)) {
        return NextResponse.json(
          { revalidated: false, reason: "forbidden", permission },
          { status: 403 },
        );
      }
    }
  }

  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  return NextResponse.json({ revalidated: true, tags });
}
