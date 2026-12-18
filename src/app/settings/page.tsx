import { TopBar, btn, card, formatDate } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { ReminderToggle } from "@/components/ReminderToggle";
import { SetupNeeded } from "@/components/SetupNeeded";
import { getRules } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  let rules;
  try {
    rules = await getRules();
  } catch (e) {
    return (
      <main>
        <TopBar back="/" title="הגדרות" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  return (
    <main>
      <TopBar back="/" title="הגדרות" />
      <section className={`${card} p-4`}>
        <div className="text-lg font-bold text-accent">כללי הסיכום (STUDY_RULES.md)</div>
        <p className="mt-1 text-[14px] text-muted">
          {rules ? `גרסה ${rules.version} · עודכנו ${formatDate(rules.updated_at)}` : "אין כללים במסד הנתונים"}
        </p>
        <p className="mt-2 text-[15px]">Claude קורא אותם לבד. ל-Gemini: להדביק אותם בהוראות של ה-Gem בשם Study Notes, ולהעתיק שוב כשהגרסה משתנה.</p>
        <CopyButton label="העתק כללים" url="/api/rules" className={`${btn.soft} mt-3 w-full`} />
      </section>

      <section className={`${card} mt-4 p-4`}>
        <div className="text-lg font-bold text-accent">תזכורת ערב</div>
        <p className="mt-1 mb-3 text-[15px]">כל ערב בסביבות 19:00-20:00, תגיע תזכורת אחת אם נשארו קורסים בחזרה היומית. בכל קורס עד 7 שאלות. כשמפעילים, נשלחת התראת ניסיון.</p>
        <ReminderToggle />
      </section>

      <section className={`${card} mt-4 p-4`}>
        <div className="text-lg font-bold text-accent">גיבוי שבועי</div>
        <p className="mt-1 text-[15px]">
          {process.env.BACKUP_TOKEN ? "מוגדר. כל יום שישי נשמר עותק בתיקייה Study Notes backup ב-Google Drive." : "עוד לא מוגדר. ההוראות בקובץ backup/README.md בריפו."}
        </p>
      </section>
    </main>
  );
}
