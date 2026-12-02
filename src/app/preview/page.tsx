"use client";
import { useEffect, useState } from "react";
import { Invitation } from "@/components/invite/Invitation";
import { artworkSrc } from "@/lib/mandapam-artwork";
import { normalizeConfig } from "@/lib/invite-config";
import type { InviteConfig } from "@/lib/types";

// Lives inside the editor's iframe. The editor posts every draft change here, so the
// preview is the real template rendering the real config, with nothing saved.
export default function PreviewPage() {
  const [display, setDisplay] = useState(false);
  const [config, setConfig] = useState<InviteConfig | null>(null);
  const [slug, setSlug] = useState("preview");
  const [guest, setGuest] = useState<{ name: string; token: string; events?: string[] }>();

  useEffect(() => {
    setDisplay(new URLSearchParams(location.search).has("display"));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") window.parent.postMessage({ type: "preview-escape" }, location.origin);
    };
    document.addEventListener("keydown", onKey);
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const d = e.data;
      if (d && d.type === "invite-config" && d.config) {
        setConfig(normalizeConfig(d.config, d.config.event?.type));
        if (d.slug) setSlug(d.slug);
        setGuest(d.guest);
      }
    };
    // Tap-to-edit: tell the editor which text was tapped, so it can open that field.
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-edit]");
      if (el && window.parent !== window) window.parent.postMessage({ type: "edit-field", field: el.dataset.edit }, window.location.origin);
    };
    window.addEventListener("message", onMsg);
    document.addEventListener("click", onClick);
    window.parent?.postMessage({ type: "preview-ready" }, window.location.origin);
    return () => {
      window.removeEventListener("message", onMsg);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  const hasConfig = config !== null;
  const previewArtwork = display && config ? artworkSrc(config.theme) : "";
  useEffect(() => {
    if (!hasConfig) return;
    const announce = () => window.parent.postMessage({ type: "preview-rendered" }, location.origin);
    if (!previewArtwork) {
      announce();
      return;
    }
    let current = true;
    const image = new Image();
    image.src = previewArtwork;
    void image.decode().catch(() => {}).then(() => { if (current) announce(); });
    return () => { current = false; };
  }, [hasConfig, previewArtwork]);

  if (!config) {
    return <div style={{ minHeight: "100vh", background: "#0e2521" }} />;
  }
  return (
    <>
      {/* In the editor, text that can be tapped to edit shows a dashed outline on hover. */}
      {display && <style>{`html, [data-invitation-opening]{scrollbar-width:none}html::-webkit-scrollbar,[data-invitation-opening]::-webkit-scrollbar{display:none}`}</style>}
      {!display && <style>{`[data-edit]{cursor:text}[data-edit]:hover{outline:1px dashed color-mix(in srgb, var(--inv-accent) 80%, transparent);outline-offset:4px;border-radius:2px}`}</style>}
      <Invitation key={`${config.theme.layout}:${config.theme.opening}`} config={config} slug={slug} guest={guest} preview
        onPreviewRsvp={reply => window.parent.postMessage({ type: "preview-rsvp", reply }, location.origin)} />
    </>
  );
}
