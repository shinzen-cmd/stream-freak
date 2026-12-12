import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/fcmServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REF_PREFIX = "__sf_ref:";

function sanitizeCode(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 16);
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}

/**
 * GET /api/referral?code=XXXXXX
 * Checks whether at least one friend has opened the user's shared invite link.
 */
export async function GET(req: NextRequest) {
  const code = sanitizeCode(req.nextUrl.searchParams.get("code"));
  if (code.length < 5) {
    return NextResponse.json({ verified: false, clicks: 0 });
  }

  const supa = getSupabaseAdmin();
  if (!supa) {
    return NextResponse.json({ verified: false, clicks: 0 });
  }

  const { data } = await supa
    .from("notifications")
    .select("message")
    .eq("badge", `${REF_PREFIX}${code}`)
    .limit(1)
    .maybeSingle();

  if (!data?.message) {
    return NextResponse.json({ verified: false, clicks: 0 });
  }

  try {
    const parsed = JSON.parse(String(data.message)) as { clicks?: number };
    const clicks = Number(parsed.clicks || 0);
    return NextResponse.json({ verified: clicks >= 1, clicks });
  } catch {
    return NextResponse.json({ verified: true, clicks: 1 });
  }
}

/**
 * POST /api/referral { code: "XXXXXX" }
 * Records a verified friend visit when someone opens a shared ?ref=XXXXXX link.
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const code = sanitizeCode(body.code);
  if (code.length < 5) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const supa = getSupabaseAdmin();
  if (!supa) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const badge = `${REF_PREFIX}${code}`;
  const { data: existing } = await supa
    .from("notifications")
    .select("id,message")
    .eq("badge", badge)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    let clicks = 1;
    try {
      const parsed = JSON.parse(String(existing.message || "{}")) as { clicks?: number };
      clicks = Number(parsed.clicks || 0) + 1;
    } catch {
      clicks = 2;
    }
    await supa
      .from("notifications")
      .update({
        message: JSON.stringify({ clicks, lastVisitAt: new Date().toISOString() }),
      })
      .eq("id", existing.id);

    return NextResponse.json({ ok: true, clicks });
  }

  await supa.from("notifications").insert({
    title: `Referral ${code}`,
    message: JSON.stringify({ clicks: 1, lastVisitAt: new Date().toISOString() }),
    tone: "info",
    badge,
    image_url: null,
    cta_label: null,
    cta_url: null,
    dismissible: true,
    show_once: false,
    active: false,
    expires_at: null,
  });

  return NextResponse.json({ ok: true, clicks: 1 });
}
