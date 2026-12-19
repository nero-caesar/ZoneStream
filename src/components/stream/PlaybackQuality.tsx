"use client";

import { useEffect, useState } from "react";
import { VideoQuality, type RemoteTrack, type Room } from "livekit-client";
import "./playback-quality.css";

type Quality = "auto" | "180" | "360" | "source";

export default function PlaybackQuality({ room, track }: { room: Room | null; track: RemoteTrack | null }) {
  const [quality, setQuality] = useState<Quality>("auto");
  const [received, setReceived] = useState("");
  const publication = room && track
    ? [...room.remoteParticipants.values()].flatMap((participant) => [...participant.videoTrackPublications.values()]).find((item) => item.trackSid === track.sid)
    : undefined;
  const dimensions = publication?.dimensions;
  const sourceHeight = dimensions ? Math.min(dimensions.width, dimensions.height) : 0;
  // The publisher sends 180p, 360p and its original camera resolution.
  const choices = publication?.simulcasted && sourceHeight > 0
    ? [180, 360].filter((height) => height < sourceHeight)
    : [];
  const effectiveQuality = quality === "auto" || quality === "source" || choices.includes(Number(quality)) ? quality : "auto";

  useEffect(() => {
    if (!publication?.isSubscribed) return;
    if (effectiveQuality === "auto") {
      // Clears a previous dimension request; adaptiveStream remains enabled.
      publication.setVideoQuality(VideoQuality.HIGH);
    } else if (dimensions) {
      const height = effectiveQuality === "source" ? sourceHeight : Number(effectiveQuality);
      const scale = height / sourceHeight;
      publication.setVideoDimensions({ width: Math.round(dimensions.width * scale), height: Math.round(dimensions.height * scale) });
    }
  }, [publication, effectiveQuality, dimensions, sourceHeight]);

  useEffect(() => {
    const update = () => {
      const settings = track?.mediaStreamTrack.getSettings();
      setReceived(settings?.width && settings.height ? `${settings.width} × ${settings.height}` : "");
    };
    const initial = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 2000);
    return () => { window.clearTimeout(initial); window.clearInterval(interval); };
  }, [track]);

  return (
    <div className="playback-quality">
      <label>
        <span>Video quality</span>
        <select value={effectiveQuality} onChange={(event) => setQuality(event.target.value as Quality)} disabled={!publication?.isSubscribed}>
          <option value="auto">Auto (recommended)</option>
          {choices.map((height) => <option key={height} value={String(height)}>{height}p</option>)}
          {sourceHeight > 0 ? <option value="source">{sourceHeight}p (source)</option> : null}
        </select>
      </label>
      <small aria-live="polite">{!track ? "Available when live video is playing." : `${effectiveQuality === "auto" ? "Auto adjusts to your connection and screen." : "Preferred maximum; actual quality depends on the source and connection."}${received ? ` Receiving ${received}.` : ""}`}</small>
    </div>
  );
}
