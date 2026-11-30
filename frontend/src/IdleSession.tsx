import { Clock3 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const activityKey = "invoicezen:lastActivity";
const signOutKey = "invoicezen:signedOut";
const minute = 60_000;
const warningTime = 3 * minute;
const events = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];

export function startIdleSession() {
  localStorage.setItem(activityKey, String(Date.now()));
}

export function endIdleSession() {
  localStorage.setItem(signOutKey, String(Date.now()));
  localStorage.removeItem(activityKey);
}

export default function IdleSession({ onSignOut, onOtherTabSignOut }: {
  onSignOut: () => void;
  onOtherTabSignOut: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const staySignedIn = useRef<() => void>(() => {});
  const dialog = useRef<HTMLDialogElement>(null);
  const warning = secondsLeft !== null;

  useEffect(() => {
    const controller = new AbortController();
    let timeoutMinutes: number | undefined;
    let lastActivity = Number(localStorage.getItem(activityKey)) || Date.now();
    let timer: number | undefined;
    let ended = false;

    function remaining(now: number) {
      lastActivity = Math.max(lastActivity, Number(localStorage.getItem(activityKey)) || 0);
      return lastActivity + (timeoutMinutes ?? 10) * minute - now;
    }

    function check() {
      window.clearTimeout(timer);
      if (ended || timeoutMinutes === undefined) return;

      const timeLeft = remaining(Date.now());
      if (timeLeft <= 0) {
        ended = true;
        onSignOut();
        return;
      }
      if (timeoutMinutes > 5 && timeLeft <= warningTime) {
        setSecondsLeft(Math.ceil(timeLeft / 1000));
        timer = window.setTimeout(check, Math.min(timeLeft, 1000));
      } else {
        setSecondsLeft(null);
        const delay = timeoutMinutes > 5 ? timeLeft - warningTime : timeLeft;
        timer = window.setTimeout(check, Math.min(delay, 2_147_483_647));
      }
    }

    function recordActivity(confirmed = false) {
      if (ended || timeoutMinutes === undefined) return;
      const now = Date.now();
      const timeLeft = remaining(now);
      if (timeLeft <= 0 || (!confirmed && timeoutMinutes > 5 && timeLeft <= warningTime)) {
        check();
        return;
      }
      if (confirmed || now - lastActivity >= 1000) {
        lastActivity = now;
        localStorage.setItem(activityKey, String(now));
        check();
      }
    }

    const onActivity = () => recordActivity();
    const onStorage = (event: StorageEvent) => {
      if (event.key === signOutKey) {
        ended = true;
        window.clearTimeout(timer);
        onOtherTabSignOut();
      } else if (event.key === activityKey) {
        check();
      }
    };
    staySignedIn.current = () => recordActivity(true);
    if (!localStorage.getItem(activityKey)) {
      localStorage.setItem(activityKey, String(lastActivity));
    }
    events.forEach(event => window.addEventListener(event, onActivity, { capture: true, passive: true }));
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);

    async function loadSettings() {
      let configuredTimeout = 10;
      try {
        const response = await fetch("/api/auth/session-settings", { signal: controller.signal, cache: "no-store" });
        if (response.ok) {
          const settings = await response.json();
          if (Number.isInteger(settings.inactivityTimeoutMinutes) && settings.inactivityTimeoutMinutes > 0) {
            configuredTimeout = settings.inactivityTimeoutMinutes;
          }
        }
      } catch {
        // Use the default when settings are temporarily unavailable.
      }
      if (!controller.signal.aborted) {
        timeoutMinutes = configuredTimeout;
        check();
      }
    }
    void loadSettings();

    return () => {
      controller.abort();
      window.clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event, onActivity, true));
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [onSignOut, onOtherTabSignOut]);

  useEffect(() => {
    if (warning) dialog.current?.showModal();
  }, [warning]);

  if (secondsLeft === null) return null;
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;
  return (
    <dialog ref={dialog} className="sheet confirm-sheet idle-session-dialog" role="alertdialog"
      aria-labelledby="idle-session-title" aria-describedby="idle-session-description"
      onCancel={event => event.preventDefault()}>
      <Clock3 className="idle-session-icon" aria-hidden="true" />
      <h2 id="idle-session-title">Still there?</h2>
      <p id="idle-session-description">You’ll be signed out due to inactivity unless you choose to stay signed in.</p>
      <p className="idle-session-countdown" role="timer" aria-label="Time until sign-out">{countdown}</p>
      <div className="sheet-actions">
        <button type="button" className="secondary" onClick={onSignOut}>Sign out</button>
        <button type="button" className="primary" autoFocus onClick={() => staySignedIn.current()}>Stay signed in</button>
      </div>
    </dialog>
  );
}
