"use client";
import { useState } from "react";
import { db } from "../cloud";

export default function ConnectionCheck() {
  const [message, setMessage] = useState("");
  return (
    <main>
      <h1>IBA UNITED connection check</h1>
      <p>{db ? "Supabase" : "Local mode"}</p>
      <button
        disabled={!db}
        onClick={async () => {
          if (!db) return;
          try {
            const { data } = await db.auth.getSession();
            if (!data.session) return setMessage("Sign in to IBA UNITED first.");
            const response = await fetch("/api/state", {
              cache: "no-store",
              headers: { Authorization: "Bearer " + data.session.access_token },
            });
            if (!response.ok) throw new Error();
            const state = await response.json();
            setMessage("Connected ? " + state.user.status);
          } catch {
            setMessage("Check the cloud API and sign in again.");
          }
        }}
      >
        Check connection
      </button>
      <p role="status">{message}</p>
    </main>
  );
}
