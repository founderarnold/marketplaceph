"use client";

import { useState } from "react";

/** A publisher's own share picture. If it can't be loaded it goes away and the card's plain background shows. */
export function NewsPicture({ src }: { src: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover"
      onError={() => setBad(true)}
      ref={(el) => { if (el?.complete && el.naturalWidth === 0) setBad(true); }} // it failed before this script ran
    />
  );
}
