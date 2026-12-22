"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CameraOff, X } from "lucide-react";
import { buzz, toJpeg } from "@/lib/client";
import { judge, loadFaceDetector, measure, type Hint } from "@/lib/face";
import { useApp, useBack } from "./ui";

const HOLD_MS = 900;

/**
 * Live camera only. There is deliberately no file input here, so a gallery picture cannot be chosen.
 * With `face`, the front camera is used and the photo takes itself once the face is centred, lit and sharp.
 */
export function Camera({ title, face = false, onShot, onClose }: { title: string; face?: boolean; onShot: (b: Blob) => void; onClose: () => void }) {
  const { t } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"opening" | "live" | "denied" | "none">("opening");
  const [shot, setShot] = useState<{ blob: Blob; url: string }>();
  const [attempt, setAttempt] = useState(0);
  const [hint, setHint] = useState<Hint | "opening">("opening");
  // The detector may fail on an old phone; then the person presses the shutter instead of being stuck.
  const [manual, setManual] = useState(!face);
  useBack(onClose);

  useEffect(() => {
    let stream: MediaStream | undefined, dead = false;
    setState("opening");
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: face ? "user" : "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        if (dead) return s.getTracks().forEach((x) => x.stop());
        stream = s;
        video.current!.srcObject = s;
        await video.current!.play();
        if (!dead) setState("live");
      } catch (e) { if (!dead) setState((e as Error).name === "NotAllowedError" ? "denied" : "none"); }
    })();
    return () => { dead = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [attempt, face]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  const take = useCallback(async () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const blob = await toJpeg(v, v.videoWidth, v.videoHeight, 1600);
    buzz(face ? "ok" : "tap");
    setShot({ blob, url: URL.createObjectURL(blob) });
  }, [face]);

  useEffect(() => {
    if (!face || manual || state !== "live" || shot) return;
    let dead = false, timer: ReturnType<typeof setTimeout>, since = 0;
    setHint("opening");
    const g = Object.assign(document.createElement("canvas"), { width: 128, height: 128 }).getContext("2d", { willReadFrequently: true })!;
    loadFaceDetector().then((det) => {
      const look = () => {
        if (dead) return;
        const v = video.current!;
        try {
          const now = performance.now();
          const boxes = det.detectForVideo(v, now).detections.flatMap((d) => d.boundingBox ?? []);
          const r = judge(boxes, v.videoWidth, v.videoHeight, (b) => measure(v, b, g));
          setHint(r.hint);
          since = r.hint === "fHold" ? since || now : 0;
          if (since && now - since > HOLD_MS) { dead = true; take().catch(() => setManual(true)); return; }
        } catch { setManual(true); return; }
        timer = setTimeout(look, 110);
      };
      look();
    }, () => { if (!dead) setManual(true); });
    return () => { dead = true; clearTimeout(timer); };
  }, [face, manual, state, shot, take]);

  const error = state === "denied" || state === "none";
  const flip = face ? { transform: "scaleX(-1)" } : undefined;
  const live = state === "opening" ? t.opening : manual ? (face ? t.fManual : t.fit) : hint === "opening" ? t.opening : t[hint];
  return (
    <div className="cam" role="dialog" aria-modal="true" aria-label={title}>
      <div className="row between" style={{ padding: "0 16px 12px" }}>
        <span className="b">{title}</span>
        <button className="icon" style={{ background: "#fff2" }} onClick={onClose} aria-label={t.close}><X size={21} /></button>
      </div>
      <div className="view">
        <video ref={video} playsInline muted style={{ visibility: shot || error ? "hidden" : "visible", ...flip }} />
        {shot ? <img src={shot.url} alt={title} style={{ position: "relative", ...flip }} />
          : error ? <div className="empty"><CameraOff size={44} /><h2>{state === "denied" ? t.camDenied : t.camNone}</h2><p className="sm">{state === "denied" ? t.camDeniedHint : t.camNoneHint}</p></div>
          : <div className={face ? `oval${hint === "fHold" && !manual ? " ok" : ""}` : "frame"} />}
      </div>
      <div className="stack" style={{ padding: "16px 16px 0", justifyItems: "center", minHeight: 128, alignContent: "center" }}>
        {shot ? <>
          <span className="sm">{face ? t.faceClear : t.readable}</span>
          <div className="two" style={{ width: "100%" }}>
            <button className="btn alt" onClick={() => setShot(undefined)}>{t.retake}</button>
            <button className="btn" onClick={() => { buzz("ok"); onShot(shot.blob); }}>{t.use}</button>
          </div>
        </> : error ? <button className="btn" onClick={() => setAttempt((n) => n + 1)}>{t.retry}</button>
          : <><span className={manual ? "sm" : "b"} role="status" style={{ fontSize: manual ? undefined : 18 }}>{live}</span>
            {manual && <button className="shut" disabled={state !== "live"} onClick={() => take()} aria-label={t.shoot} />}</>}
      </div>
    </div>
  );
}
