import { useEffect, useState } from "react";
import { db, type Player } from "./data";

export function Avatar({ player }: { player: Player }) {
  const [signed, setSigned] = useState("");
  const photo = player.photo || "";
  useEffect(() => {
    setSigned("");
    const client = db;
    if (!client || !photo.startsWith("storage:")) return;
    let live = true;
    async function renew() {
      const response = await client!.storage
        .from("player-photos")
        .createSignedUrl(photo.slice(8), 3600);
      if (live) setSigned(response.data?.signedUrl || "");
    }
    void renew();
    const timer = setInterval(renew, 3300000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [photo]);
  const src = photo.startsWith("https://") ? photo : signed;
  return src ? (
    <img className="avatar" referrerPolicy="no-referrer" src={src} alt="" />
  ) : (
    <div className="avatar">{player.number ?? player.name[0]}</div>
  );
}
