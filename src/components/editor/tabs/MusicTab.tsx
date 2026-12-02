"use client";
import type { MusicSource } from "@/lib/types";
import { parseYouTubeId } from "@/components/invite/music";
import { Field } from "../shared";
import type { EditorCtx } from "../shared";

export default function MusicTab({ config, patch, invite, busy, onMusic, library, ytInput, setYtInput, url }: EditorCtx) {
  return (
    <>
      <Field label="Source">
        <div className="grid gap-2">
          {(
            [
              ["synth", "Built-in ambient score", "A soft generated piece. No file needed."],
              ["upload", "My own track", "MP3 or M4A up to 20 MB. Your own recording, a track you own, or one from the library below."],
              ["youtube", "YouTube", "Paste any YouTube link. Plays inside the invite after the envelope opens."],
              ["none", "No music", ""],
            ] as [MusicSource, string, string][]
          ).map(([k, label, hint]) => (
            <label key={k} className="card flex cursor-pointer items-start gap-3 p-3" style={{ borderColor: config.music.source === k ? "var(--brand)" : "var(--line)" }}>
              <input type="radio" name="music" checked={config.music.source === k} onChange={() => patch((c) => ({ ...c, music: { ...c.music, source: k } }))} className="mt-1" />
              <span>
                <span className="block text-sm font-medium">{label}</span>
                {hint && (
                  <span className="block text-xs" style={{ color: "var(--ink-2)" }}>
                    {hint}
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
      </Field>
      {config.music.source === "upload" && (
        <>
          <Field label="Upload a track">
            <input type="file" accept="audio/*" onChange={(e) => onMusic(e.target.files)} disabled={busy === "music"} />
            {busy === "music" && <span className="text-xs">Uploading</span>}
            {config.music.url && <audio controls src={config.music.url} className="mt-2 w-full" />}
          </Field>
          <Field label="Or pick from the library" hint="Royalty-free tracks added by the site owner">
            {library === null ? (
              <span className="text-xs">Loading</span>
            ) : library.length === 0 ? (
              <span className="text-xs" style={{ color: "var(--ink-2)" }}>
                No library tracks yet.
              </span>
            ) : (
              <ul className="grid gap-1">
                {library.map((t) => (
                  <li key={t.url}>
                    <button type="button" className="w-full rounded border px-3 py-2 text-left text-sm" style={{ borderColor: config.music.url === t.url ? "var(--brand)" : "var(--line)" }} onClick={() => patch((c) => ({ ...c, music: { ...c.music, source: "upload", url: t.url, credit: t.name } }))}>
                      {t.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        </>
      )}
      {config.music.source === "youtube" && (
        <Field label="YouTube link" hint={config.music.youtubeId ? `Video id: ${config.music.youtubeId}` : "Paste the full link"}>
          <input
            value={ytInput}
            onChange={(e) => {
              setYtInput(e.target.value);
              const id = parseYouTubeId(e.target.value);
              if (id) patch((c) => ({ ...c, music: { ...c.music, youtubeId: id } }));
            }}
            placeholder="https://www.youtube.com/watch?v=..."
          />
        </Field>
      )}
      {config.music.source === "youtube" && (
        <Field label="Start at" hint="Minutes and seconds, like 1:25, to skip the intro. If YouTube will not play the video inside a page, the built-in score plays instead.">
          <input
            defaultValue={config.music.youtubeStart ? `${Math.floor(config.music.youtubeStart / 60)}:${String(config.music.youtubeStart % 60).padStart(2, "0")}` : ""}
            onChange={(e) => {
              const m = e.target.value.trim().match(/^(?:(\d+):)?(\d{1,2})$/);
              const secs = m ? Number(m[1] || 0) * 60 + Number(m[2]) : 0;
              patch((c) => ({ ...c, music: { ...c.music, youtubeStart: secs } }));
            }}
            placeholder="0:00"
          />
        </Field>
      )}
      <Field label="Credit line" hint="Shown in the footer, e.g. the song and artist">
        <input value={config.music.credit} onChange={(e) => patch((c) => ({ ...c, music: { ...c.music, credit: e.target.value } }))} />
      </Field>
    </>
  );
}
