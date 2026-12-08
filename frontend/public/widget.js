/*
 * RAYZA embeddable chat widget. Zero dependencies, ~4 KB.
 *   <script src="https://YOUR-DASHBOARD/widget.js" data-key="pk_..." data-api="https://YOUR-API" defer></script>
 * Text direction follows the content (dir="auto"), so Arabic and Persian render RTL.
 */
(function () {
  var script = document.currentScript;
  var KEY = script && script.dataset.key;
  var API = ((script && script.dataset.api) || "").replace(/\/$/, "") + "/api/v1/public";
  var COLOR = (script && script.dataset.color) || "#1d4ed8";
  var NAVY = "#08163a";
  if (!KEY) return console.warn("[rayza-widget] missing data-key");
  var STORE = "rayza-widget:" + KEY;

  var root = document.createElement("div");
  var shadow = root.attachShadow({ mode: "open" });
  shadow.innerHTML =
    "<style>" +
    ":host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,sans-serif}" +
    ".btn{position:fixed;bottom:20px;right:20px;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;background:linear-gradient(140deg," + COLOR + "," + NAVY + ");color:#fff;font-size:24px;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 0 " + NAVY + ",0 14px 30px -8px rgba(8,22,58,.6);z-index:2147483000;transition:transform .2s}.btn:hover{transform:translateY(-2px) scale(1.04)}" +
    ".panel{position:fixed;bottom:88px;right:20px;width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 120px);background:#fff;border-radius:22px;box-shadow:0 2px 0 #bfdbfe,0 30px 60px -20px rgba(8,22,58,.45);display:none;flex-direction:column;overflow:hidden;z-index:2147483000}" +
    ".panel.open{display:flex}.head{background:linear-gradient(135deg," + NAVY + "," + COLOR + ");color:#fff;padding:16px 18px;font-weight:700;letter-spacing:.01em}" +
    ".msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:linear-gradient(180deg,#eff6ff,#fff)}" +
    ".m{max-width:85%;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}" +
    ".user{align-self:flex-end;background:linear-gradient(140deg," + COLOR + "," + NAVY + ");color:#fff}.assistant,.agent{align-self:flex-start;background:#fff;border:1px solid #dbeafe;box-shadow:0 2px 0 #dbeafe}" +
    ".agent{border-color:#fcd34d;background:#fffbeb}.src{font-size:11px;color:#64748b;margin-top:4px}" +
    "form{display:flex;gap:6px;padding:10px;border-top:1px solid #e2e8f0}input{flex:1;padding:9px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;outline:none}" +
    "button.send{border:0;background:" + COLOR + ";color:#fff;border-radius:10px;padding:0 14px;cursor:pointer}" +
    ".typing{font-size:12px;color:#94a3b8;align-self:flex-start}" +
    "</style>" +
    '<div class="panel" part="panel"><div class="head">Chat with us</div><div class="msgs"></div>' +
    '<form><input dir="auto" placeholder="Type your message\u2026" maxlength="4000"/><button class="send">\u27A4</button></form></div>' +
    '<button class="btn" aria-label="Open chat">\uD83D\uDCAC</button>';
  document.body.appendChild(root);

  var panel = shadow.querySelector(".panel");
  var msgs = shadow.querySelector(".msgs");
  var head = shadow.querySelector(".head");
  var input = shadow.querySelector("input");
  var session = JSON.parse(localStorage.getItem(STORE) || "null");

  function render(list) {
    msgs.innerHTML = "";
    list.forEach(function (m) {
      if (m.role === "system" || !m.content) return;
      var el = document.createElement("div");
      el.className = "m " + m.role;
      el.dir = "auto";
      el.textContent = m.content;
      if (m.citations && m.citations.length) {
        var s = document.createElement("div");
        s.className = "src";
        s.textContent = "Source: " + m.citations.map(function (c) { return c.title; }).join(", ");
        el.appendChild(s);
      }
      msgs.appendChild(el);
    });
    msgs.scrollTop = msgs.scrollHeight;
  }

  function call(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ "Content-Type": "application/json" },
      session ? { "X-Visitor-Token": session.visitor_token } : {});
    return fetch(API + path, opts).then(function (r) {
      if (r.status === 401) { localStorage.removeItem(STORE); session = null; }
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  function ensureSession() {
    if (session) return Promise.resolve(session);
    return call("/" + encodeURIComponent(KEY) + "/conversations", { method: "POST" }).then(function (s) {
      session = s;
      localStorage.setItem(STORE, JSON.stringify(s));
      return s;
    });
  }

  function load() {
    return ensureSession().then(function (s) {
      head.textContent = s.business_name;
      return call("/conversations/" + s.conversation_id + "/messages").then(render);
    });
  }

  var poll;
  shadow.querySelector(".btn").addEventListener("click", function () {
    panel.classList.toggle("open");
    clearInterval(poll);
    if (panel.classList.contains("open")) {
      load().catch(function () {});
      // Pick up replies from a team member after hand-off.
      poll = setInterval(function () { if (session) load().catch(function () {}); }, 5000);
      input.focus();
    }
  });

  shadow.querySelector("form").addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = "";
    var mine = document.createElement("div");
    mine.className = "m user"; mine.dir = "auto"; mine.textContent = text;
    msgs.appendChild(mine);
    var typing = document.createElement("div");
    typing.className = "typing"; typing.textContent = "\u2026";
    msgs.appendChild(typing);
    msgs.scrollTop = msgs.scrollHeight;
    ensureSession()
      .then(function (s) {
        return call("/conversations/" + s.conversation_id + "/messages", {
          method: "POST", body: JSON.stringify({ content: text }),
        });
      })
      .then(load)
      .catch(function () { typing.textContent = "Could not send. Please try again."; });
  });
})();
