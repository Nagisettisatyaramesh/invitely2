"use client";
import { useState } from "react";
import type { Photo } from "@/lib/types";

export function PhotoSlider({ photos, label }: { photos: Photo[]; label: string }) {
  const [selected, setSelected] = useState(0);
  const count = photos.length;
  const index = Math.min(selected, count - 1);
  if (!count) return null;
  return (
    <div className="classic-slider" role="region" aria-roledescription="carousel" aria-label={label}>
      <div className="classic-slider-frame">
        {photos.map((p, i) => (
          <figure key={p.url + i} className="classic-slide" data-active={i === index} aria-hidden={i !== index}>
            <img src={p.url} alt="" aria-hidden="true" className="classic-slide-backdrop" />
            <img src={p.url} alt={p.caption || ""} className="classic-slide-photo" loading={i === 0 ? "eager" : "lazy"} />
          </figure>
        ))}
      </div>
      {count > 1 && (
        <div className="classic-slider-dots">
          {photos.map((_, i) => (
            <button key={i} type="button" aria-label={`Photo ${i + 1} of ${count}`} aria-current={i === index} onClick={() => setSelected(i)}>
              <span />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
