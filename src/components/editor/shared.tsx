// Pieces every editor tab uses, kept apart from Editor.tsx so each tab can load on its own.
import type { Dispatch, SetStateAction } from "react";
import type { Invite, InviteConfig, ScheduleItem } from "@/lib/types";
import type { Labels } from "@/lib/i18n";
import type { Tradition } from "@/lib/traditions";
import { FONT_PAIRS } from "@/lib/themes";
import type { LibraryTrack } from "./upload";

// What the editor hands each tab: the draft, the way to change it, and shared upload state.
export type EditorCtx = {
  config: InviteConfig;
  patch: (fn: (c: InviteConfig) => InviteConfig) => void;
  invite: Invite;
  busy: string;
  setBusy: Dispatch<SetStateAction<string>>;
  onPhotos: (files: FileList | null) => Promise<void>;
  onHero: (files: FileList | null) => Promise<void>;
  onArtwork: (files: FileList | null) => Promise<void>;
  onCustomBackground: (files: FileList | null) => Promise<void>;
  onMusic: (files: FileList | null) => Promise<void>;
  library: LibraryTrack[] | null;
  ytInput: string;
  setYtInput: Dispatch<SetStateAction<string>>;
  traditions: Tradition[];
  tz: string;
  two: boolean;
  setSchedule: (i: number, k: keyof ScheduleItem, v: string) => void;
  slug: string;
  slugDraft: string;
  setSlugDraft: Dispatch<SetStateAction<string>>;
  slugMsg: string;
  changeSlug: () => Promise<void>;
  url: string;
};

// Ceremony types offered when adding an event, with a line on what each is.
export const CEREMONIES: { key: string; title: string; desc: string; kids?: "welcome" | "adults" }[] = [
  { key: "wedding", title: "Wedding ceremony", desc: "The main ceremony", kids: "welcome" },
  { key: "reception", title: "Reception", desc: "Meal, toasts and dancing after", kids: "welcome" },
  { key: "engagement", title: "Engagement", desc: "The ring, the families, one evening", kids: "welcome" },
  { key: "nikah", title: "Nikah", desc: "The religious ceremony", kids: "welcome" },
  { key: "walima", title: "Walima", desc: "Reception and feast", kids: "welcome" },
  { key: "mehendi", title: "Mehendi", desc: "Night before, often ladies-only" },
  { key: "haldi", title: "Haldi", desc: "Morning of, turmeric and family" },
  { key: "sangeet", title: "Sangeet", desc: "Music and dance evening", kids: "welcome" },
  { key: "muhurtham", title: "Muhurtham", desc: "The auspicious moment of the ritual", kids: "welcome" },
  { key: "sadya", title: "Sadya", desc: "The feast on banana leaf", kids: "welcome" },
  { key: "rehearsal", title: "Rehearsal dinner", desc: "Night before, close family", kids: "adults" },
  { key: "farewell", title: "Send-off", desc: "The bride's farewell, family", kids: "welcome" },
  { key: "other", title: "New event", desc: "Any other event, named by you" },
];
export const ALL_FONTS_HREF = `https://fonts.googleapis.com/css2?${Object.values(FONT_PAIRS).map((f) => f.google).filter(Boolean).join("&")}&display=swap`;

export const LABEL_NAMES: Partial<Record<keyof Labels, string>> = {
  invited: "Envelope: 'You are invited'",
  forGuest: "Envelope: personal line ({name})",
  openHint: "Envelope: hint with music",
  soundHint: "Envelope: hint without music",
  musicOn: "Music button: on",
  musicOff: "Music button: off",
  days: "Countdown: days",
  hours: "Countdown: hours",
  minutes: "Countdown: minutes",
  seconds: "Countdown: seconds",
  today: "Countdown: on the day",
  scheduleMany: "Schedule heading (several events)",
  scheduleOne: "Schedule heading (one event)",
  timesNote: "Timezone note ({tz})",
  when: "When",
  where: "Where",
  wear: "Wear",
  onwards: "'onwards'",
  to: "'to' (between times)",
  addToCalendar: "Add to calendar",
  venue: "Venue heading",
  openMaps: "Open in Maps",
  gettingThere: "Getting there",
  stayingOver: "Staying over",
  moments: "Photos heading",
  rsvp: "RSVP eyebrow",
  rsvpTitle: "RSVP title",
  rsvpTicketTitle: "RSVP title (tickets)",
  rsvpNote: "RSVP note",
  rsvpTicketNote: "RSVP note (tickets)",
  yourName: "Your name",
  willYouJoin: "Will you join us?",
  accept: "Accept",
  decline: "Decline",
  company: "Company",
  email: "Email",
  howMany: "How many",
  whichDays: "Which days",
  anythingElse: "Anything we should know",
  anythingElsePlaceholder: "Note placeholder",
  sendReply: "Send button",
  confirmTicket: "Send button (tickets)",
  sending: "Sending",
  sendWhatsApp: "WhatsApp button",
  orWhatsApp: "'or reply on WhatsApp'",
  orEmail: "'or send by email'",
  replyBy: "Reply-by line ({date})",
  thanksYes: "Thanks (attending)",
  thanksNo: "Thanks (not attending)",
  admitOne: "Ticket: Admit one",
  showAtDoor: "Ticket: show at the door",
  checkedIn: "Ticket: checked in",
  backToInvite: "Ticket: back link",
  stay: "Where to stay: heading",
  stayHeading: "Where to stay: title",
  travel: "Travel: heading",
  travelHeading: "Travel: title",
  faq: "Q & A: heading",
  faqHeading: "Q & A: title",
  party: "Wedding party: heading",
  partyHeading: "Wedding party: title",
  viewHotel: "Hotel link text",
  lostCall: "Contacts heading",
  payUpi: "UPI button",
  deleteReply: "Guest: delete my reply",
  replyDeleted: "Guest: reply deleted",
  deleting: "Guest: deleting",
  deleteConfirm: "Guest: delete confirmation",
};

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="label">{label}</span>
      {children}
      {hint && (
        <span className="text-xs" style={{ color: "var(--ink-2)" }}>
          {hint}
        </span>
      )}
    </div>
  );
}
