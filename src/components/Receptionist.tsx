"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* Minimal typings: the Web Speech API isn't in TypeScript's DOM lib. */
type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechEvent = { resultIndex: number; results: ArrayLike<SpeechResult> };
interface Recognizer {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
type RecognizerCtor = new () => Recognizer;

type Turn = { role: "user" | "assistant"; text: string };
type Phase = "idle" | "listening" | "thinking" | "speaking";

const GREETING =
  "Hi, I'm the AIVantageWorks AI receptionist. I can answer questions about what we do, or take a message for the team. How can I help?";

function getRecognizer(): RecognizerCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerCtor; webkitSpeechRecognition?: RecognizerCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const en = voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const preferred = /natural|neural|google us english|samantha|aria|jenny|ava|serena/i;
  return en.find((v) => preferred.test(v.name)) ?? en.find((v) => v.default) ?? en[0];
}

export function Receptionist() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([{ role: "assistant", text: GREETING }]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [inCall, setInCall] = useState(false);
  const [interim, setInterim] = useState("");
  const [draft, setDraft] = useState("");
  const [voiceOk, setVoiceOk] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const recognizer = useRef<Recognizer | null>(null);
  const inCallRef = useRef(false);
  const turnsRef = useRef(turns);
  const logRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  turnsRef.current = turns;

  useEffect(() => {
    setVoiceOk(!!getRecognizer() && "speechSynthesis" in window);
    window.speechSynthesis?.getVoices(); // warm the voice list
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, interim]);

  const stopAll = useCallback(() => {
    inCallRef.current = false;
    setInCall(false);
    recognizer.current?.abort();
    window.speechSynthesis?.cancel();
    setInterim("");
    setPhase("idle");
  }, []);

  // Close on Escape; stop the call when the panel closes.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    if (!open) stopAll();
  }, [open, stopAll]);

  const speak = useCallback((text: string, then?: () => void) => {
    const synth = window.speechSynthesis;
    if (!synth) return then?.();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.rate = 1.02;
    u.onend = () => then?.();
    u.onerror = () => then?.();
    setPhase("speaking");
    synth.speak(u);
  }, []);

  const listen = useCallback(() => {
    const Ctor = getRecognizer();
    if (!Ctor || !inCallRef.current) return;
    const r = new Ctor();
    r.lang = navigator.language || "en-US";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else text += res[0].transcript;
      }
      setInterim(finalText || text);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setNotice("Microphone access was blocked. You can type instead.");
        inCallRef.current = false;
        setInCall(false);
      }
    };
    r.onend = () => {
      setInterim("");
      const said = finalText.trim();
      if (said) void send(said);
      else if (inCallRef.current) listen(); // silence: keep listening
      else setPhase("idle");
    };
    recognizer.current = r;
    setPhase("listening");
    r.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim().slice(0, 800);
      if (!clean) return;
      const next: Turn[] = [...turnsRef.current, { role: "user", text: clean }];
      setTurns(next);
      setPhase("thinking");
      let answer: string;
      try {
        // The greeting is client-side, so only send the conversation from the visitor's first message.
        const firstUser = next.findIndex((t) => t.role === "user");
        const res = await fetch("/api/receptionist", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ turns: next.slice(firstUser).slice(-24) }),
        });
        const data = (await res.json()) as { reply?: string };
        answer = data.reply || "Sorry, something went wrong. Please email support@aivantageworks.com.";
      } catch {
        answer = "Sorry, I couldn't connect. Please check your connection, or email support@aivantageworks.com.";
      }
      setTurns((t) => [...t, { role: "assistant", text: answer }]);
      if (inCallRef.current) speak(answer, () => (inCallRef.current ? listen() : setPhase("idle")));
      else setPhase("idle");
    },
    [listen, speak],
  );

  function startCall() {
    setNotice(null);
    inCallRef.current = true;
    setInCall(true);
    const last = turnsRef.current[turnsRef.current.length - 1];
    speak(last.role === "assistant" ? last.text : "I'm listening.", () => listen());
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || phase === "thinking") return;
    const text = draft;
    setDraft("");
    void send(text);
  }

  const status: Record<Phase, string> = {
    idle: inCall ? "On a call" : "",
    listening: "Listening…",
    thinking: "Thinking…",
    speaking: "Speaking…",
  };

  return (
    <>
      {!open && (
        <button type="button" className="rx-launch" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className="rx-dot" aria-hidden="true" /> Talk to us
        </button>
      )}

      {open && (
        <div className="rx-panel" role="dialog" aria-modal="false" aria-label="AI receptionist" ref={panelRef} tabIndex={-1}>
          <div className="rx-head">
            <div>
              <b>AI receptionist</b>
              <span>Answers questions and takes messages for the team</span>
            </div>
            <button type="button" className="rx-close" onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </div>

          <div className="rx-log" ref={logRef} aria-live="polite">
            {turns.map((t, i) => (
              <p key={i} className={t.role === "user" ? "rx-you" : "rx-ai"}>
                <span className="sr-only">{t.role === "user" ? "You:" : "Receptionist:"}</span>
                {t.text}
              </p>
            ))}
            {interim && <p className="rx-you rx-interim">{interim}</p>}
          </div>

          {(status[phase] || notice) && (
            <p className="rx-status" role="status">
              {notice ?? status[phase]}
            </p>
          )}

          <div className="rx-controls">
            {voiceOk &&
              (inCall ? (
                <button type="button" className="rx-call end" onClick={stopAll}>
                  Hang up
                </button>
              ) : (
                <button type="button" className="rx-call" onClick={startCall} disabled={phase === "thinking"}>
                  Start talking
                </button>
              ))}
            <form className="rx-type" onSubmit={onSubmit}>
              <label htmlFor="rx-input" className="sr-only">
                Type a message
              </label>
              <input
                id="rx-input"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={voiceOk ? "Or type here" : "Type your question"}
                maxLength={800}
                autoComplete="off"
              />
              <button type="submit" disabled={!draft.trim() || phase === "thinking"}>
                Send
              </button>
            </form>
          </div>

          <p className="rx-fine">
            You&apos;re talking to an AI. Conversations aren&apos;t stored; a message you ask us to send is emailed to our team.
            {voiceOk && " Voice uses your browser's speech service (in Chrome, Google processes the audio)."}
          </p>
        </div>
      )}
    </>
  );
}
