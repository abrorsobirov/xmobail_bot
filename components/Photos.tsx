"use client";
import { useState } from "react";
import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { api, toJpeg } from "@/lib/client";
import { useApp } from "./ui";

const MAX = 6;
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  return toJpeg(img, img.width, img.height, 1200);
}

/** Product pictures: uploads each one as it is picked and keeps the list of their ids. */
export function Photos({ label, images, onChange, onBusy }: { label: string; images: number[]; onChange: (f: (x: number[]) => number[]) => void; onBusy: (v: boolean) => void }) {
  const { toast } = useApp();
  const [up, setUp] = useState(false);
  const add = async (files: File[]) => {
    setUp(true); onBusy(true);
    for (const f of files.slice(0, MAX - images.length))
      try {
        const r = await api<{ id: number }>("/api/admin/images", { method: "POST", body: await shrink(f), headers: { "content-type": "image/jpeg" } });
        onChange((x) => [...x, r.id]);
      } catch { toast("Rasm yuklanmadi. JPG yoki PNG rasm tanlang"); }
    setUp(false); onBusy(false);
  };
  return (
    <div className="field"><span>{label}</span><div className="thumbs">
      {images.map((id) => <div key={id}><img src={`/api/img/${id}`} alt="" /><button className="x" aria-label="Rasmni olib tashlash" onClick={() => onChange((l) => l.filter((x) => x !== id))}><X /></button></div>)}
      {images.length < MAX && <label>{up ? <LoaderCircle className="spin" /> : <ImagePlus />}<input className="vh" type="file" accept="image/*" multiple disabled={up} aria-label="Rasm qo'shish" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} /></label>}
    </div></div>
  );
}
