import { NextResponse, type NextRequest } from "next/server";

const ROOT = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000").toLowerCase();
const RESERVED = new Set(["www", "app", "api", "admin", "mail"]);

// Turns meera-arjun.ourdomain.com into a slug. Works for meera-arjun.localhost:3000 in dev too.
function slugFromHost(host: string): string | null {
  const h = host.toLowerCase();
  if (h === ROOT || h === `www.${ROOT}`) return null;
  if (!h.endsWith(`.${ROOT}`)) return null;
  const sub = h.slice(0, -(ROOT.length + 1));
  if (!sub || sub.includes(".") || RESERVED.has(sub)) return null;
  return sub;
}

export async function middleware(req: NextRequest) {
  const host = req.headers.get("host") || "";
  const slug = slugFromHost(host);
  const { pathname, search } = req.nextUrl;

  // A couple's subdomain: serve their invite. Static assets pass through.
  if (slug && !pathname.startsWith("/_next") && !pathname.startsWith("/api")) {
    const url = req.nextUrl.clone();
    url.pathname = `/s/${slug}${pathname === "/" ? "" : pathname}`;
    url.search = search;
    return NextResponse.rewrite(url);
  }

  // The dashboard needs a session. Without the cookie, go straight to sign-in; with one, the
  // backend checks it on every request and the dashboard sends stale sessions to /login.
  // Customizing a template needs an account too, so every Customize / Use this design button
  // (wherever it is on the site) goes through sign-in first and then returns to the studio.
  const customizing = /^\/templates\/[^/]+\/customize\/?$/.test(pathname);
  if ((pathname.startsWith("/dashboard") || customizing) && !req.cookies.get("session")?.value) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|ico)$).*)"],
};
