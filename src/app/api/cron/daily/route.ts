// Once a day in the evening (Vercel Cron, vercel.json): remind to do a review test for remaining courses.
// Protected by CRON_SECRET when it is set in Vercel (Vercel sends it as a Bearer token).
import { dbConfigured } from "@/lib/server/db";
import { notifyAll } from "@/lib/server/push";
import { dailyPlan } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!dbConfigured()) return Response.json({ ok: false, error: "not configured" }, { status: 503 });
  try {
    const left = (await dailyPlan()).filter(c=>c.score===null);
    const due = left.length > 0;
    const body = left.length === 1 ? `נשארו ${left[0].ids.length} שאלות בקורס ${left[0].name_he}. נסיים את היום?`
      : `נשארו ${left.length} קורסים לחזרה. בחר מאיפה להתחיל · עד 7 שאלות לקורס`;
    const sent = due ? await notifyAll({ title: "סיכומים", body, url: left.length===1 ? `/c/${left[0].slug}/test?daily=1` : "/", tag: "study-daily" }) : 0;
    return Response.json({ ok: true, due, sent, at: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
