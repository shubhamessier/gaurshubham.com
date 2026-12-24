import { useState, useRef, useEffect, useCallback } from "react";

const REQUEST_TIMEOUT_MS = 10000;

const SOUND_URLS = {
  send: "/sounds/imessage-send.mp3",
  receive: "/sounds/imessage-receive.mp3",
  tock: "/sounds/iphone-tock.mp3",
};

const CHANNELS = [
  {
    id: "X",
    short: "X",
    label: "X",
    placeholder: "Paste your @handle on X",
    ariaLabel: "Your X handle",
    inputMode: "text",
    autoComplete: "username",
  },
  {
    id: "Telegram",
    short: "TG",
    label: "Telegram",
    placeholder: "Paste your @username on Telegram",
    ariaLabel: "Your Telegram username",
    inputMode: "text",
    autoComplete: "username",
  },
  {
    id: "WhatsApp",
    short: "WA",
    label: "WhatsApp",
    placeholder: "Paste your WhatsApp number (+country code)",
    ariaLabel: "Your WhatsApp phone number",
    inputMode: "tel",
    autoComplete: "tel",
  },
];

function formatChannelHandle(channelId, rawValue) {
  const trimmed = rawValue.trim();
  if (channelId === "WhatsApp") {
    return trimmed;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("t.me/") ||
    trimmed.startsWith("x.com/")
  ) {
    return trimmed;
  }
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
}

const ChannelIcon = ({ id }) => {
  if (id === "X") {
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  if (id === "Telegram") {
    return (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M21.68 3.32a1.25 1.25 0 0 0-1.32-.2L2.72 10.1a1.15 1.15 0 0 0 .06 2.16l4.52 1.48 1.72 5.32a1.05 1.05 0 0 0 1.82.34l2.58-2.72 4.66 3.44a1.2 1.2 0 0 0 1.88-.72l2.32-14.78a1.25 1.25 0 0 0-.6-1.3ZM9.1 13.38l8.76-5.54-6.98 6.84-.28 2.96-1.5-4.26Z"
          fill="currentColor"
        />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12.04 2C6.54 2 2.08 6.45 2.08 11.94c0 1.76.46 3.47 1.33 4.98L2 22l5.22-1.37a9.93 9.93 0 0 0 4.82 1.24c5.5 0 9.96-4.45 9.96-9.93C22 6.45 17.54 2 12.04 2Zm5.8 14.18c-.24.68-1.4 1.3-1.95 1.38-.51.08-1.16.11-1.87-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5-4.36-5.15-4.56-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.53.28-.3.6-.38.8-.38.2 0 .4 0 .58.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.1 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.77.83 2.07.98.3.15.5.23.58.36.07.12.07.73-.17 1.41Z"
        fill="currentColor"
      />
    </svg>
  );
};

const STEP_META = {
  name: {
    ariaLabel: "Your name",
    autoComplete: "name",
    inputMode: "text",
    placeholder: "iMessage",
    maxLength: 80,
  },
  message: {
    ariaLabel: "What you want to talk about",
    autoComplete: "off",
    inputMode: "text",
    placeholder: "iMessage",
    maxLength: 1500,
  },
  contact: {
    ariaLabel: "Select X, Telegram, or WhatsApp and paste your handle",
    autoComplete: "username",
    inputMode: "text",
    placeholder: "Pick X, Telegram, or WhatsApp above...",
    maxLength: 160,
  },
};

function getInitialSoundEnabled() {
  try {
    const saved = window.localStorage.getItem("sg-chat-sound");
    if (saved === "0") return false;
    if (saved === "1") return true;
  } catch {
    /* localStorage unavailable */
  }
  return true;
}

function formatIosTime() {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date());
  } catch {
    return "Now";
  }
}

/* Preloaded MP3 sample player using exact marco.fyi iOS audio clips */
function createSamplePlayer() {
  let ctx = null;
  const buffers = new Map();
  const loading = new Map();
  const htmlAudioPool = new Map();

  const ensureContext = () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const loadBuffer = async (kind) => {
    const url = SOUND_URLS[kind];
    if (!url) return null;
    if (buffers.has(kind)) return buffers.get(kind);
    if (loading.has(kind)) return loading.get(kind);

    const audio = ensureContext();
    if (!audio) return null;

    const promise = fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("fetch"))))
      .then((arr) => audio.decodeAudioData(arr))
      .then((decoded) => {
        buffers.set(kind, decoded);
        loading.delete(kind);
        return decoded;
      })
      .catch(() => {
        loading.delete(kind);
        return null;
      });

    loading.set(kind, promise);
    return promise;
  };

  const playHtmlFallback = (kind) => {
    const url = SOUND_URLS[kind];
    if (!url) return;
    try {
      let el = htmlAudioPool.get(kind);
      if (!el) {
        el = new window.Audio(url);
        el.preload = "auto";
        el.volume = 0.72;
        htmlAudioPool.set(kind, el);
      }
      el.currentTime = 0;
      el.play().catch(() => {});
    } catch {
      /* audio blocked */
    }
  };

  return {
    preload() {
      Object.keys(SOUND_URLS).forEach((kind) => {
        loadBuffer(kind);
      });
    },
    play(kind) {
      const audio = ensureContext();
      if (!audio) {
        playHtmlFallback(kind);
        return;
      }
      const cached = buffers.get(kind);
      if (cached) {
        try {
          const source = audio.createBufferSource();
          const gain = audio.createGain();
          gain.gain.value = 0.75;
          source.buffer = cached;
          source.connect(gain);
          gain.connect(audio.destination);
          source.start(0);
          return;
        } catch {
          /* fall through */
        }
      }
      loadBuffer(kind);
      playHtmlFallback(kind);
    },
  };
}

/* Exact Bezier iOS incoming tail SVG extracted from marco.fyi */
const TailIn = () => (
  <svg
    className="imsg-tail imsg-tail-in"
    width="20"
    height="20"
    viewBox="0 0 249 257"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M75.4545 158.662C67.8875 204.064 25.1515 246.692 0 256.752C96.5818 256.752 158.455 224.055 173.545 203.934L249 226.571L241.455 0.207031H83V30.3888V60.5707V68.1161C83 83.207 83 113.389 75.4545 158.662Z"
      fill="currentColor"
    />
  </svg>
);

/* Exact Bezier iOS outgoing sender tail SVG extracted from marco.fyi */
const TailOut = () => (
  <svg
    className="imsg-tail imsg-tail-out"
    width="20"
    height="20"
    viewBox="0 0 201 208"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M140.091 127.908C146.2 164.558 180.697 198.968 201 207.089C123.037 207.089 73.0921 180.695 60.9104 164.453L0.00184631 182.726L6.0927 0H134.001V24.3634V48.7268V54.8177C134.001 66.9994 134.001 91.3628 140.091 127.908Z"
      fill="currentColor"
    />
  </svg>
);

const INITIAL_THREAD = [
  {
    id: "intro-1",
    sender: "in",
    text: "yo, down to build together, talk markets, or grab chai? send me a text here (no, for real) ☕",
  },
  {
    id: "intro-out",
    sender: "out",
    text: "sounds good 🙏",
    status: "Delivered",
  },
  {
    id: "ask-name",
    sender: "in",
    text: "what's your name?",
  },
];

function groupMessages(messages, isTyping) {
  const groups = [];
  for (const msg of messages) {
    const last = groups[groups.length - 1];
    if (last && last.sender === msg.sender && msg.sender === "in") {
      last.items.push(msg);
    } else {
      groups.push({
        id: msg.id,
        sender: msg.sender,
        items: [msg],
      });
    }
  }
  if (isTyping) {
    const last = groups[groups.length - 1];
    const typingItem = { id: "typing-indicator", isTyping: true };
    if (last && last.sender === "in") {
      last.items.push(typingItem);
    } else {
      groups.push({
        id: "typing-group",
        sender: "in",
        items: [typingItem],
      });
    }
  }
  return groups;
}

export default function ContactChat({ email, xUrl, onCopyEmail, onInteract }) {
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [threadScrolled, setThreadScrolled] = useState(false);
  const [bootTime] = useState(formatIosTime);
  const [step, setStep] = useState("name");
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [draft, setDraft] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(getInitialSoundEnabled);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [sendError, setSendError] = useState("");
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const cardRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const playerRef = useRef(null);
  const soundEnabledRef = useRef(soundEnabled);
  const timersRef = useRef([]);
  const pendingRepliesRef = useRef([]);
  const answersRef = useRef({
    name: "",
    message: "",
    channel: "",
    handle: "",
    contact: "",
  });
  const submittingRef = useRef(false);
  const abortRef = useRef(null);
  const hasBootedRef = useRef(false);
  const nextIdRef = useRef(1);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      window.localStorage.setItem("sg-chat-sound", soundEnabled ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [soundEnabled]);

  const ensurePlayer = useCallback(() => {
    if (!playerRef.current) {
      playerRef.current = createSamplePlayer();
    }
    return playerRef.current;
  }, []);

  const playTick = useCallback(
    (kind) => {
      if (!soundEnabledRef.current) return;
      ensurePlayer().play(kind);
    },
    [ensurePlayer],
  );

  const warmAudioOnGesture = useCallback(() => {
    if (!soundEnabledRef.current) return;
    ensurePlayer().preload();
  }, [ensurePlayer]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  /* Flush any queued incoming replies immediately so fast typists are never blocked */
  const flushPendingReplies = useCallback(() => {
    clearTimers();
    setIsTyping(false);
    if (pendingRepliesRef.current.length > 0) {
      const remaining = pendingRepliesRef.current;
      pendingRepliesRef.current = [];
      setMessages((prev) => [...prev, ...remaining]);
      const summary = remaining.map((m) => m.text).join(". ");
      if (summary) setLiveAnnouncement(`Shubham: ${summary}`);
    }
  }, [clearTimers]);

  const enqueueIncomingSequence = useCallback(
    (texts, { playSound = false } = {}) => {
      clearTimers();

      const items = texts.map((text) => ({
        id: `in-${nextIdRef.current++}`,
        sender: "in",
        text,
      }));

      pendingRepliesRef.current = [...items];
      setIsTyping(false);

      // Natural human reading pause before typing indicator appears
      let cursorMs = 560;

      items.forEach((item, index) => {
        const startTypingId = window.setTimeout(() => {
          setIsTyping(true);
        }, cursorMs);
        timersRef.current.push(startTypingId);

        const typingDuration = Math.min(
          2150,
          Math.max(1320, 880 + item.text.length * 26),
        );
        cursorMs += typingDuration;

        const deliverId = window.setTimeout(() => {
          pendingRepliesRef.current = pendingRepliesRef.current.filter(
            (p) => p.id !== item.id,
          );
          setIsTyping(false);
          setMessages((prev) => [...prev, item]);
          if (playSound) playTick("receive");
          if (index === items.length - 1) {
            setLiveAnnouncement(`Shubham: ${texts.join(". ")}`);
          }
        }, cursorMs);
        timersRef.current.push(deliverId);

        // Breath between consecutive bubbles in the same reply burst
        cursorMs += 520;
      });
    },
    [clearTimers, playTick],
  );

  /* Boot initial 3-bubble greeting sequence once #contact enters viewport */
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;

    const boot = () => {
      if (hasBootedRef.current) return;
      hasBootedRef.current = true;

      const t0 = window.setTimeout(() => {
        setIsTyping(true);
      }, 240);
      const t1 = window.setTimeout(() => {
        setIsTyping(false);
        setMessages([INITIAL_THREAD[0]]);
      }, 1650);
      const t2 = window.setTimeout(() => {
        setMessages([INITIAL_THREAD[0], INITIAL_THREAD[1]]);
      }, 2580);
      const t3 = window.setTimeout(() => {
        setIsTyping(true);
      }, 3160);
      const t4 = window.setTimeout(() => {
        setIsTyping(false);
        setMessages(INITIAL_THREAD);
      }, 4380);

      timersRef.current.push(t0, t1, t2, t3, t4);
    };

    if (!("IntersectionObserver" in window)) {
      boot();
      return () => clearTimers();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          boot();
        }
      },
      { threshold: 0.18 },
    );
    observer.observe(el);

    return () => {
      observer.disconnect();
      clearTimers();
      if (abortRef.current) abortRef.current.abort();
    };
  }, [clearTimers]);

  /* Smoothly scroll when new bubbles or typing indicator appear */
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    scroller.scrollTo({
      top: scroller.scrollHeight,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [messages, isTyping, sendError]);

  const handleThreadScroll = () => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const next = scroller.scrollTop > 8;
    if (next !== threadScrolled) {
      setThreadScrolled(next);
    }
  };

  const deliverPayload = useCallback(
    async (finalMsgId) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setSendError("");

      setMessages((prev) =>
        prev.map((m) =>
          m.id === finalMsgId ? { ...m, status: "Sending..." } : m,
        ),
      );

      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT_MS,
      );

      try {
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: answersRef.current.name,
            message: answersRef.current.message,
            channel: answersRef.current.channel,
            handle: answersRef.current.handle,
            contact: answersRef.current.contact,
            _hp: honeypot,
          }),
          signal: controller.signal,
        });

        window.clearTimeout(timeoutId);

        let body = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }

        if (!response.ok || !body || body.ok !== true) {
          const reason =
            body?.error ||
            (response.status === 429
              ? "Too many messages right now. Wait a minute or send via Mail."
              : "Could not deliver right now. Retry or send via Mail.");
          setMessages((prev) =>
            prev.map((m) =>
              m.id === finalMsgId ? { ...m, status: "Not Delivered" } : m,
            ),
          );
          setSendError(reason);
          setStep("failed");
          setLiveAnnouncement(`Message not delivered. ${reason}`);
          submittingRef.current = false;
          return;
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === finalMsgId ? { ...m, status: "Delivered" } : m,
          ),
        );
        setStep("done");
        submittingRef.current = false;
        enqueueIncomingSequence(
          [
            "word ok, got it 🙌",
            "just landed in my inbox, i'll hit you back soon 💬",
            "talk soon ✨",
          ],
          { playSound: true },
        );
      } catch (err) {
        window.clearTimeout(timeoutId);
        const timedOut = err?.name === "AbortError";
        const reason = timedOut
          ? "Delivery timed out after 10s. Retry or send via Mail."
          : "Network offline. Retry or send via Mail.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === finalMsgId ? { ...m, status: "Not Delivered" } : m,
          ),
        );
        setSendError(reason);
        setStep("failed");
        setLiveAnnouncement(`Message not delivered. ${reason}`);
        submittingRef.current = false;
      }
    },
    [enqueueIncomingSequence, honeypot],
  );

  const handleSelectChannel = (channelId) => {
    playTick("tock");
    setSelectedChannel(channelId);
    if (sendError) setSendError("");
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (step === "sending" || step === "done" || step === "failed") return;

    if (step === "contact" && !selectedChannel) {
      setSendError("Pick X, Telegram, or WhatsApp right above first.");
      return;
    }

    const value = draft.trim();
    if (!value) return;

    if (step === "contact") {
      const stripped = value.replace(/^@+/, "").trim();
      if (stripped.length < 2) {
        setSendError(`Paste a valid ${selectedChannel} handle or number.`);
        return;
      }
      if (
        selectedChannel === "WhatsApp" &&
        stripped.replace(/[^\d]/g, "").length < 7
      ) {
        setSendError("Enter a valid WhatsApp number with country code.");
        return;
      }
    }

    setSendError("");
    flushPendingReplies();
    if (onInteract) onInteract();

    const outId = `out-${nextIdRef.current++}`;
    const initialStatus = step === "contact" ? "Sending..." : "Delivered";
    const formattedHandle =
      step === "contact"
        ? formatChannelHandle(selectedChannel, value)
        : value;
    const bubbleText =
      step === "contact"
        ? `${selectedChannel} · ${formattedHandle}`
        : value;

    setMessages((prev) => [
      ...prev,
      {
        id: outId,
        sender: "out",
        text: bubbleText,
        status: initialStatus,
      },
    ]);
    setDraft("");
    playTick("send");

    if (step === "name") {
      answersRef.current.name = value;
      const firstName = value.split(/\s+/)[0].toLowerCase();
      setStep("message");
      enqueueIncomingSequence(
        [
          `yo ${firstName}, nice to meet you 👋`,
          "so what do you wanna talk about?",
        ],
        { playSound: true },
      );
      inputRef.current?.focus();
    } else if (step === "message") {
      answersRef.current.message = value;
      setSelectedChannel(null);
      setStep("contact");
      enqueueIncomingSequence(
        [
          "ahhh bet, sounds interesting 👀",
          "where should i hit you back? pick X, tg, or whatsapp & paste your handle 👇",
        ],
        { playSound: true },
      );
    } else if (step === "contact") {
      answersRef.current.channel = selectedChannel;
      answersRef.current.handle = formattedHandle;
      answersRef.current.contact = `${selectedChannel}: ${formattedHandle}`;
      setStep("sending");
      deliverPayload(outId);
    }
  };

  const handleRetry = () => {
    const lastOut = [...messages].reverse().find((m) => m.sender === "out");
    if (!lastOut) return;
    setStep("sending");
    deliverPayload(lastOut.id);
  };

  const handleReset = () => {
    clearTimers();
    if (abortRef.current) abortRef.current.abort();
    submittingRef.current = false;
    pendingRepliesRef.current = [];
    answersRef.current = {
      name: "",
      message: "",
      channel: "",
      handle: "",
      contact: "",
    };
    setSelectedChannel(null);
    setSendError("");
    setDraft("");
    setIsTyping(false);
    setMessages(INITIAL_THREAD);
    setStep("name");
    playTick("tock");
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const buildMailtoFallback = () => {
    const { name, message, contact } = answersRef.current;
    const subject = encodeURIComponent(
      `Hey Shubham${name ? ` (from ${name})` : ""}`,
    );
    const body = encodeURIComponent(
      [
        message || "",
        "",
        name ? `- ${name}` : "",
        contact ? `Reply: ${contact}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
    return `mailto:${email}?subject=${subject}&body=${body}`;
  };

  const groups = groupMessages(messages, isTyping);
  const activeChannelObj =
    step === "contact"
      ? CHANNELS.find((c) => c.id === selectedChannel) || null
      : null;
  const currentMeta = activeChannelObj || STEP_META[step] || STEP_META.name;
  const isInputInteractive =
    step === "name" || step === "message" || step === "contact";
  const canSend =
    isInputInteractive &&
    draft.trim().length > 0 &&
    (step !== "contact" || Boolean(selectedChannel));

  return (
    <div
      ref={cardRef}
      className="imsg-card"
      data-testid="imessage-card"
      aria-label="Direct message chat with Shubham"
      onPointerDown={warmAudioOnGesture}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </span>

      <div
        ref={scrollRef}
        onScroll={handleThreadScroll}
        className={`imsg-thread${threadScrolled ? " is-scrolled" : ""}`}
        data-lenis-prevent
        role="log"
        aria-live="off"
      >
        <div className="imsg-timestamp" aria-hidden="true">
          <span>iMessage</span>
          <span>
            <b>Today</b> {bootTime}
          </span>
        </div>

        {groups.map((group) => {
          if (group.sender === "in") {
            const totalInGroup = group.items.length;
            return (
              <div className="imsg-group-in" key={group.id}>
                <div className="imsg-sender-name">Shubham</div>
                <div className="imsg-group-row">
                  <div className="imsg-avatar-slot" aria-hidden="true">
                    {avatarFailed ? (
                      <span className="imsg-avatar-fallback">SG</span>
                    ) : (
                      <img
                        src="/avatar.png"
                        alt=""
                        width="32"
                        height="32"
                        className="imsg-avatar"
                        onError={() => setAvatarFailed(true)}
                      />
                    )}
                  </div>
                  <div className="imsg-stack-in">
                    {group.items.map((item, idx) => {
                      const isLast = idx === totalInGroup - 1;
                      const stackClass = !isLast ? " is-stacked" : "";

                      if (item.isTyping) {
                        return (
                          <div
                            className={`imsg-bubble imsg-bubble-in imsg-typing-bubble${stackClass}`}
                            key={item.id}
                            aria-label="Shubham is typing"
                          >
                            <span className="imsg-dots">
                              <span className="imsg-dot" />
                              <span className="imsg-dot" />
                              <span className="imsg-dot" />
                            </span>
                            {isLast && <TailIn />}
                          </div>
                        );
                      }

                      return (
                        <div
                          className={`imsg-bubble imsg-bubble-in${stackClass}`}
                          key={item.id}
                        >
                          <span className="imsg-bubble-text">{item.text}</span>
                          {isLast && <TailIn />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }

          const outItem = group.items[0];
          const isFailed = outItem.status === "Not Delivered";

          return (
            <div className="imsg-group-out" key={group.id}>
              <div className="imsg-bubble imsg-bubble-out">
                <span className="imsg-bubble-text">{outItem.text}</span>
                <TailOut />
              </div>
              {outItem.status && (
                <div
                  className={`imsg-receipt${isFailed ? " is-error" : ""}`}
                >
                  {outItem.status}
                </div>
              )}
              {isFailed && step === "failed" && (
                <div className="imsg-recovery" role="alert">
                  <span className="imsg-recovery-note">{sendError}</span>
                  <div className="imsg-recovery-actions">
                    <button
                      type="button"
                      className="imsg-recovery-btn"
                      onClick={handleRetry}
                    >
                      Retry
                    </button>
                    <a
                      href={buildMailtoFallback()}
                      className="imsg-recovery-btn"
                      onClick={() => {
                        setStep("done");
                        setSendError("");
                      }}
                    >
                      Open in Mail &rarr;
                    </a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {step === "contact" && (
        <div
          className="imsg-channels"
          role="radiogroup"
          aria-label="Choose platform for Shubham to reply on"
          data-testid="imsg-channel-picker"
        >
          {CHANNELS.map((ch, idx) => {
            const isSelected = selectedChannel === ch.id;
            const isTabStop = selectedChannel ? isSelected : idx === 0;
            return (
              <button
                key={ch.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isTabStop ? 0 : -1}
                className={`imsg-channel-chip${isSelected ? " is-selected" : ""}`}
                onClick={() => handleSelectChannel(ch.id)}
                onKeyDown={(e) => {
                  if (
                    e.key === "ArrowRight" ||
                    e.key === "ArrowDown" ||
                    e.key === "ArrowLeft" ||
                    e.key === "ArrowUp"
                  ) {
                    e.preventDefault();
                    const dir =
                      e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
                    const nextIdx =
                      (idx + dir + CHANNELS.length) % CHANNELS.length;
                    handleSelectChannel(CHANNELS[nextIdx].id);
                  }
                }}
                data-testid={`imsg-channel-${ch.id.toLowerCase()}`}
              >
                <ChannelIcon id={ch.id} />
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {sendError && isInputInteractive && (
        <div className="imsg-inline-error" role="alert" id="imsg-field-error">
          {sendError}
        </div>
      )}

      <div className="imsg-bar">
        <div className="imsg-quick-icons">
          <button
            type="button"
            className="imsg-icon-btn"
            onClick={() => {
              playTick("tock");
              onCopyEmail();
            }}
            aria-label={`Copy email ${email}`}
            data-testid="imsg-email-icon"
          >
            <svg width="21" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path
                d="M2.2 0.75h15.6c.96 0 1.7.74 1.7 1.7v11.1c0 .96-.74 1.7-1.7 1.7H2.2c-.96 0-1.7-.74-1.7-1.7V2.45c0-.96.74-1.7 1.7-1.7Zm.35 2.15 6.84 4.88c.37.26.85.26 1.22 0l6.84-4.88a.55.55 0 0 0-.32-1H2.87a.55.55 0 0 0-.32 1Z"
                fill="currentColor"
              />
            </svg>
            <span className="imsg-tooltip" aria-hidden="true">
              {email}
            </span>
          </button>

          <a
            href={xUrl}
            target="_blank"
            rel="noreferrer"
            className="imsg-icon-btn"
            onClick={() => playTick("tock")}
            aria-label="Message @0xshubhamgaur on X"
            data-testid="imsg-x-icon"
          >
            <svg width="17" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z"
                fill="currentColor"
              />
            </svg>
            <span className="imsg-tooltip" aria-hidden="true">
              @0xshubhamgaur
            </span>
          </a>

          <button
            type="button"
            className="imsg-icon-btn"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) {
                soundEnabledRef.current = true;
                ensurePlayer().play("tock");
              }
            }}
            aria-label={soundEnabled ? "Mute chat sound effects" : "Enable chat sound effects"}
            aria-pressed={soundEnabled}
            data-testid="imsg-sound-toggle"
          >
            {soundEnabled ? (
              <svg width="17" height="16" viewBox="0 0 20 18" fill="none" aria-hidden="true">
                <path
                  d="M9.2 2.1 4.9 5.6H1.8c-.7 0-1.3.6-1.3 1.3v4.2c0 .7.6 1.3 1.3 1.3h3.1l4.3 3.5c.7.56 1.75.07 1.75-.83V2.93c0-.9-1.05-1.39-1.75-.83Zm4.45 3.1a.85.85 0 0 1 1.2.08 5.6 5.6 0 0 1 0 7.44.85.85 0 1 1-1.28-1.12 3.9 3.9 0 0 0 0-5.2.85.85 0 0 1 .08-1.2Zm2.55-2.3a.85.85 0 0 1 1.2.06 9.1 9.1 0 0 1 0 12.08.85.85 0 0 1-1.26-1.14 7.4 7.4 0 0 0 0-9.8.85.85 0 0 1 .06-1.2Z"
                  fill="currentColor"
                />
              </svg>
            ) : (
              <svg width="17" height="16" viewBox="0 0 20 18" fill="none" aria-hidden="true">
                <path
                  d="M9.2 2.1 4.9 5.6H1.8c-.7 0-1.3.6-1.3 1.3v4.2c0 .7.6 1.3 1.3 1.3h3.1l4.3 3.5c.7.56 1.75.07 1.75-.83V2.93c0-.9-1.05-1.39-1.75-.83Zm4.3 4.3a.85.85 0 0 1 1.2 0l1.55 1.55 1.55-1.55a.85.85 0 1 1 1.2 1.2L17.45 9.15l1.55 1.55a.85.85 0 1 1-1.2 1.2L16.25 10.35 14.7 11.9a.85.85 0 0 1-1.2-1.2l1.55-1.55-1.55-1.55a.85.85 0 0 1 0-1.2Z"
                  fill="currentColor"
                />
              </svg>
            )}
            <span className="imsg-tooltip" aria-hidden="true">
              {soundEnabled ? "Sound on" : "Muted"}
            </span>
          </button>
        </div>

        {step === "done" ? (
          <div className="imsg-done-pill">
            <span className="imsg-done-text">Your iMessage was sent.</span>
            <button
              type="button"
              className="imsg-reset-btn"
              onClick={handleReset}
              data-testid="imsg-reset-btn"
            >
              New text
            </button>
          </div>
        ) : (
          <form className="imsg-composer" onSubmit={handleSubmit} noValidate>
            <input
              type="text"
              name="_hp"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="sr-only"
            />
            {activeChannelObj && (
              <span className="imsg-composer-tag" aria-hidden="true">
                {activeChannelObj.short}
              </span>
            )}
            <input
              ref={inputRef}
              type="text"
              inputMode={currentMeta.inputMode}
              className="imsg-input"
              placeholder={currentMeta.placeholder}
              aria-label={currentMeta.ariaLabel}
              aria-invalid={Boolean(sendError && isInputInteractive)}
              aria-describedby={
                sendError && isInputInteractive ? "imsg-field-error" : undefined
              }
              autoComplete={currentMeta.autoComplete}
              spellCheck={step === "message"}
              maxLength={currentMeta.maxLength}
              value={draft}
              disabled={!isInputInteractive}
              onFocus={warmAudioOnGesture}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  step === "contact" &&
                  !selectedChannel &&
                  draft.trim().length > 0
                ) {
                  e.preventDefault();
                  setSendError("Pick X, Telegram, or WhatsApp right above first.");
                }
              }}
              onChange={(e) => {
                setDraft(e.target.value);
                if (sendError) setSendError("");
              }}
              data-testid="imsg-input"
            />
            <button
              type="submit"
              className={`imsg-send-btn${canSend ? " is-ready" : ""}`}
              disabled={!canSend}
              aria-label="Send iMessage"
              data-testid="imsg-send-btn"
            >
              <svg
                width="13"
                height="14"
                viewBox="0 0 13 14"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M6.5 12.25V2.25M6.5 2.25L2.25 6.5M6.5 2.25L10.75 6.5"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
