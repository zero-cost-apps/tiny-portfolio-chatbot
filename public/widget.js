(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (document.getElementById("bots-everywhere-widget-host")) return;

  var currentScript = document.currentScript;
  var globalConfig =
    window.roBotConfig && typeof window.roBotConfig === "object"
      ? window.roBotConfig
      : {};

  var dataset = currentScript && currentScript.dataset ? currentScript.dataset : {};
  var botId = (globalConfig.botId || dataset.botId || "").trim();
  if (!botId) {
    console.warn("[bots-everywhere] Missing botId in window.roBotConfig or data-bot-id.");
    return;
  }

  var origin = "";
  if (typeof globalConfig.origin === "string" && globalConfig.origin.trim()) {
    origin = globalConfig.origin.trim().replace(/\/+$/, "");
  } else if (currentScript && currentScript.src) {
    try {
      origin = new URL(currentScript.src).origin;
    } catch {
      origin = window.location.origin;
    }
  } else {
    origin = window.location.origin;
  }

  var rawColor = globalConfig.accentColor || dataset.accentColor || "#2563eb";
  var accentColor = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(rawColor).trim())
    ? String(rawColor).trim()
    : "#2563eb";

  var position =
    globalConfig.position === "bottom-left" || dataset.position === "bottom-left"
      ? "bottom-left"
      : "bottom-right";

  var rawGreeting =
    globalConfig.greeting ||
    dataset.greeting ||
    "Hi! Ask me about my experience, projects, tech stack, or availability.";
  var popupMessage =
    typeof rawGreeting === "string" && rawGreeting.trim()
      ? rawGreeting.trim().slice(0, 240)
      : "Hi! Ask me about my experience, projects, tech stack, or availability.";

  var rawAvatar = globalConfig.avatarUrl || dataset.avatarUrl || "";
  var avatarUrl = "";
  if (typeof rawAvatar === "string" && rawAvatar.trim()) {
    try {
      var parsedAvatar = new URL(rawAvatar.trim());
      if (parsedAvatar.protocol === "https:" || parsedAvatar.protocol === "http:") {
        avatarUrl = parsedAvatar.toString();
      }
    } catch {
      avatarUrl = "";
    }
  }

  var params = new URLSearchParams();
  if (typeof globalConfig.title === "string" && globalConfig.title.trim()) {
    params.set("title", globalConfig.title.trim());
  }
  if (typeof globalConfig.greeting === "string" && globalConfig.greeting.trim()) {
    params.set("greeting", globalConfig.greeting.trim());
  }
  if (
    typeof globalConfig.placeholder === "string" &&
    globalConfig.placeholder.trim()
  ) {
    params.set("placeholder", globalConfig.placeholder.trim());
  }
  if (accentColor) {
    params.set("accentColor", accentColor);
  }
  if (avatarUrl) {
    params.set("avatarUrl", avatarUrl);
  }
  if (
    Array.isArray(globalConfig.starterQuestions) &&
    globalConfig.starterQuestions.length > 0
  ) {
    params.set(
      "questions",
      JSON.stringify(globalConfig.starterQuestions.slice(0, 4))
    );
  }

  var iframeSrc =
    origin +
    "/embed/" +
    encodeURIComponent(botId) +
    (params.toString() ? "?" + params.toString() : "");

  function playNotificationSound() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();

      function triggerChime() {
        var now = ctx.currentTime;
        var notes = [880, 1174.66];
        for (var i = 0; i < notes.length; i++) {
          var osc = ctx.createOscillator();
          var gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(notes[i], now + i * 0.09);
          gain.gain.setValueAtTime(0.0001, now + i * 0.09);
          gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.09 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.09);
          osc.stop(now + i * 0.09 + 0.2);
        }
        setTimeout(function () {
          try {
            ctx.close();
          } catch { }
        }, 450);
      }

      if (ctx.state === "suspended") {
        ctx.resume().then(triggerChime).catch(function () {
          var unlock = function () {
            ctx.resume().then(triggerChime).catch(function () { });
            window.removeEventListener("pointerdown", unlock);
            window.removeEventListener("keydown", unlock);
          };
          window.addEventListener("pointerdown", unlock, { once: true });
          window.addEventListener("keydown", unlock, { once: true });
        });
      } else {
        triggerChime();
      }
    } catch {
      // AudioContext unavailable or blocked
    }
  }

  function mount() {
    if (document.getElementById("bots-everywhere-widget-host")) return;

    var host = document.createElement("div");
    host.id = "bots-everywhere-widget-host";
    host.style.position = "fixed";
    host.style.bottom = "20px";
    host.style[position === "bottom-left" ? "left" : "right"] = "20px";
    host.style.zIndex = "2147483000";
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: "open" });

    var style = document.createElement("style");
    style.textContent =
      "@keyframes rbPop{from{opacity:0;transform:translateY(8px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}" +
      ".rb-wrap{display:flex;flex-direction:column;align-items:" +
      (position === "bottom-left" ? "flex-start" : "flex-end") +
      ";gap:10px;font-family:system-ui,-apple-system,sans-serif;}" +
      ".rb-panel{width:min(380px,calc(100vw - 24px));height:min(560px,calc(100vh - 104px));border-radius:16px;overflow:hidden;box-shadow:0 20px 45px rgba(0,0,0,0.22);border:1px solid rgba(0,0,0,0.1);background:#fff;display:none;}" +
      ".rb-panel.open{display:block;}" +
      ".rb-frame{width:100%;height:100%;border:0;display:block;}" +
      ".rb-bubble{display:none;align-items:center;gap:8px;max-width:260px;background:#ffffff;color:#18181b;border:1px solid rgba(0,0,0,0.1);border-radius:12px;padding:9px 12px;font-size:13px;font-weight:500;line-height:1.35;box-shadow:0 12px 28px rgba(0,0,0,0.16);cursor:pointer;animation:rbPop .22s ease-out;}" +
      ".rb-bubble.visible{display:flex;}" +
      ".rb-bubble-text{flex:1;min-width:0;overflow-wrap:break-word;}" +
      ".rb-bubble-close{border:0;background:transparent;color:#71717a;cursor:pointer;padding:0 2px;font-size:16px;line-height:1;}" +
      ".rb-bubble-close:hover{color:#18181b;}" +
      ".rb-btn{width:54px;height:54px;border-radius:9999px;border:0;padding:0;overflow:hidden;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 10px 25px rgba(0,0,0,0.22);transition:transform .15s ease,opacity .15s ease;background:" +
      accentColor +
      ";}" +
      ".rb-btn:hover{transform:scale(1.05);}" +
      ".rb-btn img{width:100%;height:100%;object-fit:cover;display:block;}" +
      ".rb-btn svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}";

    var wrap = document.createElement("div");
    wrap.className = "rb-wrap";

    var panel = document.createElement("div");
    panel.className = "rb-panel";

    var bubble = document.createElement("div");
    bubble.className = "rb-bubble";
    bubble.setAttribute("role", "status");

    var bubbleText = document.createElement("span");
    bubbleText.className = "rb-bubble-text";
    bubbleText.textContent = popupMessage;

    var bubbleClose = document.createElement("button");
    bubbleClose.className = "rb-bubble-close";
    bubbleClose.type = "button";
    bubbleClose.textContent = "×";
    bubbleClose.setAttribute("aria-label", "Dismiss greeting");

    bubble.appendChild(bubbleText);
    bubble.appendChild(bubbleClose);

    var iframe = null;
    var isOpen = false;
    var bubbleDismissed = false;

    var btn = document.createElement("button");
    btn.className = "rb-btn";
    btn.type = "button";
    btn.setAttribute("aria-label", "Open portfolio chatbot");

    var chatSvg =
      '<svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
    var closeSvg =
      '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

    function renderClosedIcon() {
      btn.innerHTML = "";
      if (avatarUrl) {
        var img = document.createElement("img");
        img.src = avatarUrl;
        img.alt = "Chat avatar";
        img.onerror = function () {
          btn.innerHTML = chatSvg;
        };
        btn.appendChild(img);
      } else {
        btn.innerHTML = chatSvg;
      }
    }

    renderClosedIcon();

    function hideBubble() {
      bubbleDismissed = true;
      bubble.classList.remove("visible");
    }

    function toggle(nextState) {
      isOpen = typeof nextState === "boolean" ? nextState : !isOpen;
      if (isOpen) {
        hideBubble();
        if (!iframe) {
          iframe = document.createElement("iframe");
          iframe.className = "rb-frame";
          iframe.src = iframeSrc;
          iframe.title = "bots-everywhere portfolio chat";
          panel.appendChild(iframe);
        }
      }
      panel.classList.toggle("open", isOpen);
      if (isOpen) {
        btn.innerHTML = closeSvg;
      } else {
        renderClosedIcon();
      }
      btn.setAttribute(
        "aria-label",
        isOpen ? "Close portfolio chatbot" : "Open portfolio chatbot"
      );
    }

    bubble.addEventListener("click", function () {
      toggle(true);
    });

    bubbleClose.addEventListener("click", function (e) {
      e.stopPropagation();
      hideBubble();
    });

    btn.addEventListener("click", function () {
      toggle();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen) {
        toggle(false);
      }
    });

    wrap.appendChild(panel);
    wrap.appendChild(bubble);
    wrap.appendChild(btn);
    shadow.appendChild(style);
    shadow.appendChild(wrap);

    setTimeout(function () {
      if (!isOpen && !bubbleDismissed) {
        bubble.classList.add("visible");
        playNotificationSound();
      }
    }, 3000);
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount);
  }
})();
