(function(global) {
  "use strict";
  var SUPABASE_URL = "https://lbsiwyuwbgafxqszupws.supabase.co";
  var SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxic2l3eXV3YmdhZnhxc3p1cHdzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk5OTUxNDksImV4cCI6MjEwNTU3MTE0OX0.JqjoNtfnP99jHIhxa3qEmebRjNsD3qw3e6byIb4Kg0A";
  var BUCKET = "submissions";
  var CONSENT_COOKIE = "wbtc_consent";
  var DEVICE_KEY = "wbtc-device-account-v1";
  var POLL_MS = 3e4;
  var EMAIL_DOMAIN = "@pup.edu.ph";
  function composeEmail(input) {
    input = (input || "").trim().toLowerCase();
    if (!input) return "";
    return input.indexOf("@") === -1 ? input + EMAIL_DOMAIN : input;
  }
  var ROLE_LABELS = { superadmin: "Admin", admin: "Teacher", user: "Student" };
  function roleLabel(role) {
    return ROLE_LABELS[role] || "User";
  }
  var PROGRAMS = ["BSIT", "BSENT", "BSIE", "BSBA", "DIT"];
  var TASK_DEFS = [
    { id: "capstone", title: "Capstone Project" },
    { id: "thesis", title: "Thesis" },
    { id: "frontpage", title: "Frontpage Book", imageOnly: true },
    { id: "certification", title: "Certification Panel Examiners", imageOnly: true }
  ];
  function taskDef(taskId) {
    return TASK_DEFS.filter(function(t) {
      return t.id === taskId;
    })[0] || null;
  }
  var sb = null;
  function client() {
    if (sb) return sb;
    if (!global.supabase || !global.supabase.createClient) {
      throw new Error("The Supabase library didn't load. Check your internet connection and reload.");
    }
    sb = global.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    return sb;
  }
  var MAX_FILE_BYTES = 10 * 1024 * 1024;
  var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  var MAX_IMAGE_SOURCE_BYTES = 20 * 1024 * 1024;
  var ALLOWED_FILE_TYPES = {
    pdf: { exts: ["pdf"], mimes: ["application/pdf"] },
    pptx: { exts: ["ppt", "pptx"], mimes: ["application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"] },
    docx: { exts: ["doc", "docx"], mimes: ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] }
  };
  var IMAGE_TYPES = { exts: ["jpg", "jpeg", "png", "webp"], mimes: ["image/jpeg", "image/png", "image/webp"] };
  var IMAGE_EXTS = ["jpg", "jpeg", "png", "gif", "bmp", "webp", "tif", "tiff", "heic", "heif", "svg", "ico", "avif"];
  var CONTENT_TYPES = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp"
  };
  function fileExt(file) {
    return (file.name.split(".").pop() || "").toLowerCase();
  }
  function classifyFile(file) {
    var ext = fileExt(file);
    for (var kind in ALLOWED_FILE_TYPES) {
      if (ALLOWED_FILE_TYPES[kind].exts.indexOf(ext) !== -1) return kind;
    }
    return null;
  }
  function validateUploadFile(file, taskId) {
    var ext = fileExt(file);
    var def = taskDef(taskId);
    if (def && def.imageOnly) {
      var okExt = ["jpg", "jpeg", "png", "webp", "gif", "bmp", "jfif", "heic", "heif"].indexOf(ext) !== -1;
      if (!okExt && !/^image\//i.test(file.type || "")) {
        return { ok: false, message: def.title + " takes a picture only (JPG, PNG, WebP, GIF or BMP)." };
      }
      if (file.size > MAX_IMAGE_SOURCE_BYTES) {
        return { ok: false, message: "That picture is " + Math.round(file.size / 1024 / 1024 * 10) / 10 + "MB \u2014 the limit is " + MAX_IMAGE_SOURCE_BYTES / 1024 / 1024 + "MB." };
      }
      if (file.size < 1) return { ok: false, message: "That file is empty." };
      return { ok: true, kind: "image" };
    }
    if (IMAGE_EXTS.indexOf(ext) !== -1 || /^image\//i.test(file.type || "")) {
      return { ok: false, message: "Images can't be uploaded here. Please upload a PDF, PowerPoint (.ppt/.pptx) or Word (.doc/.docx) file. (Images go in Frontpage Book and Certification Panel Examiners.)" };
    }
    if (file.size > MAX_FILE_BYTES) {
      return { ok: false, message: "That file is " + Math.round(file.size / 1024 / 1024 * 10) / 10 + "MB \u2014 the limit here is " + MAX_FILE_BYTES / 1024 / 1024 + "MB." };
    }
    if (file.size < 1) return { ok: false, message: "That file is empty." };
    var kind = classifyFile(file);
    if (!kind) {
      return { ok: false, message: "Only PDF, PowerPoint (.ppt/.pptx) or Word (.doc/.docx) files are allowed." };
    }
    if (file.type) {
      var allMimes = [].concat.apply([], Object.keys(ALLOWED_FILE_TYPES).map(function(k) {
        return ALLOWED_FILE_TYPES[k].mimes;
      }));
      if (allMimes.indexOf(file.type) === -1 && file.type !== "application/octet-stream") {
        return { ok: false, message: "This file's contents don't look like a " + kind.toUpperCase() + " \u2014 double-check you selected the right file." };
      }
    }
    return { ok: true, kind };
  }
  var BLOCKED_CHARS = /[(){}\/|"&^%#@!]/;
  var BLOCKED_CHARS_G = /[(){}\/|"&^%#@!]/g;
  var BLOCKED_CHARS_TEXT = '( ) { } / | " & ^ % # @ !';
  var CONTAINS_WORDS = ["hitler", "epstein", "nigger", "faggot"];
  var TOKEN_WORDS = [
    "jew",
    "jews",
    "nazi",
    "nazis",
    "kkk",
    "nigga",
    "nigger",
    "fag",
    "faggot",
    "retard",
    "retarded",
    "kike",
    "spic",
    "chink",
    "coon",
    "cunt",
    "whore",
    "slut",
    "murder",
    "rape",
    "rapist",
    "terrorist",
    "kys"
  ];
  var LEET = { "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "0": "o", "5": "s", "$": "s", "7": "t", "+": "t" };
  function textProblem(text) {
    text = String(text == null ? "" : text);
    if (BLOCKED_CHARS.test(text)) return "symbols";
    var norm = text.toLowerCase().replace(/[1!34@05$7+]/g, function(c) {
      return LEET[c];
    });
    var letters = norm.replace(/[^a-z]/g, "");
    for (var i = 0; i < CONTAINS_WORDS.length; i++) if (letters.indexOf(CONTAINS_WORDS[i]) !== -1) return "words";
    var toks = norm.split(/[^a-z]+/);
    for (var j = 0; j < toks.length; j++) if (toks[j] && TOKEN_WORDS.indexOf(toks[j]) !== -1) return "words";
    return null;
  }
  function stripBlocked(text, keepAt) {
    var v = String(text == null ? "" : text).replace(BLOCKED_CHARS_G, function(c) {
      return keepAt && c === "@" ? c : "";
    });
    if (keepAt) {
      var i = v.indexOf("@");
      if (i !== -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/@/g, "");
    }
    return v;
  }
  function problemMessage(kind, what) {
    return kind === "symbols" ? what + " can't use these characters: " + BLOCKED_CHARS_TEXT : "That wording isn't allowed in " + what.toLowerCase() + ". Please change it.";
  }
  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }
  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0;
      return (c === "x" ? r : r & 3 | 8).toString(16);
    });
  }
  function todayISO() {
    return (/* @__PURE__ */ new Date()).toISOString();
  }
  function fmtDate(iso) {
    return new Date(iso).toLocaleDateString(void 0, { year: "numeric", month: "short", day: "numeric" });
  }
  function fmtDateTime(iso) {
    return new Date(iso).toLocaleString(void 0, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  function fail(message) {
    return { ok: false, message };
  }
  var NAME_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ .,'-]{2,60}$/;
  var USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
  var TAG_RE = /^[A-Za-z0-9À-ÖØ-öø-ÿ .,'&/-]{1,40}$/;
  function validateName(name) {
    name = (name || "").trim().replace(/\s+/g, " ");
    if (!name) return fail("Name is required.");
    if (!NAME_RE.test(name)) {
      return fail("Name must be 2-60 characters, letters only (spaces, hyphens, apostrophes and periods are fine).");
    }
    return { ok: true, value: name };
  }
  function validateUsername(username) {
    username = (username || "").trim().toLowerCase().split("@")[0];
    if (!username) return fail("Username is required.");
    if (!USERNAME_RE.test(username)) {
      return fail("Username must be 3-30 characters: lowercase letters, numbers, dots, underscores or hyphens only.");
    }
    if (textProblem(username)) return fail("That username isn't allowed. Please choose another.");
    return { ok: true, value: username };
  }
  var EMAIL_RE = /^[a-z0-9._+-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
  function validateEmail(raw) {
    raw = (raw || "").trim().toLowerCase();
    if (!raw) return fail("Email is required.");
    if (raw.indexOf("@") === -1) {
      var u = validateUsername(raw);
      return u.ok ? { ok: true, value: composeEmail(u.value) } : u;
    }
    if (raw.length > 80 || !EMAIL_RE.test(raw)) return fail("Enter a valid email address, for example yourname@gmail.com.");
    if (textProblem(raw.split("@")[0])) return fail("That email isn't allowed. Please use another.");
    return { ok: true, value: raw };
  }
  function validatePassword(password) {
    password = password || "";
    if (password.trim().length === 0) return fail("Password is required.");
    if (password.length < 6) return fail("Password must be at least 6 characters.");
    if (password.length > 64) return fail("Password must be under 64 characters.");
    var bad = textProblem(password);
    if (bad) return fail(bad === "symbols" ? "Password can't use these characters: " + BLOCKED_CHARS_TEXT : "That password isn't allowed. Please choose another.");
    return { ok: true, value: password };
  }
  function validateTag(tag) {
    tag = (tag || "").trim();
    if (!tag) return fail("Tag can't be empty.");
    if (!TAG_RE.test(tag)) {
      return fail("Tags can only use letters, numbers, spaces and basic punctuation ( - / & ' , . ), up to 40 characters.");
    }
    return { ok: true, value: tag };
  }
  var cache = { meId: null, users: [], notes: [], state: {}, requests: [], signature: "" };
  var listeners = [];
  var pollTimer = null;
  function emptyCache() {
    cache = { meId: null, users: [], notes: [], state: {}, signature: "" };
  }
  function buildUsers(profiles, submissions) {
    var subs = {};
    submissions.forEach(function(s) {
      subs[s.user_id] = subs[s.user_id] || {};
      (subs[s.user_id][s.task_id] = subs[s.user_id][s.task_id] || []).push({
        id: s.id,
        name: s.file_name,
        kind: s.file_kind,
        size: s.file_size,
        date: s.created_at,
        path: s.storage_path,
        progress: s.progress === null || s.progress === void 0 ? null : s.progress,
        analysis: s.analysis || null
      });
    });
    return profiles.map(function(p) {
      var u = { id: p.id, role: p.role, name: p.name, email: p.email || "", status: p.status, createdAt: p.created_at };
      if (p.role === "user") {
        var unlocked = p.unlocked_tasks || [];
        u.program = p.program;
        u.tags = p.tags || [];
        u.group = p.group_members || [];
        u.tasks = TASK_DEFS.map(function(t) {
          var ups = subs[p.id] && subs[p.id][t.id] || [];
          ups.sort(function(a, b) {
            return new Date(b.date) - new Date(a.date);
          });
          return { id: t.id, title: t.title, imageOnly: !!t.imageOnly, tag: p.program, unlocked: unlocked.indexOf(t.id) !== -1, uploads: ups };
        });
      }
      return u;
    });
  }
  var loggingOut = false;
  async function refresh() {
    if (loggingOut) {
      emptyCache();
      return false;
    }
    var c = client();
    var s = await c.auth.getSession();
    var session = s && s.data && s.data.session;
    if (!session) {
      emptyCache();
      return false;
    }
    var pr = await c.from("profiles").select("*").order("created_at", { ascending: true });
    if (pr.error) throw new Error(pr.error.message);
    var su = await c.from("submissions").select("*").order("created_at", { ascending: false });
    if (su.error) throw new Error(su.error.message);
    var nt = await c.from("notifications").select("*").order("created_at", { ascending: false }).limit(300);
    if (nt.error) throw new Error(nt.error.message);
    var ns = await c.from("notification_state").select("*");
    if (ns.error) throw new Error(ns.error.message);
    var state = {};
    ns.data.forEach(function(r) {
      state[r.notification_id] = { removed: !!r.removed };
    });
    var deleted = [];
    var me0 = pr.data.filter(function(p) {
      return p.id === session.user.id;
    })[0];
    if (me0 && me0.role === "superadmin") {
      var dp = await c.from("deleted_people").select("*").order("deleted_at", { ascending: false }).limit(100);
      if (!dp.error) deleted = dp.data;
    }
    var requests = [];
    if (me0 && (me0.role === "superadmin" || me0.role === "admin")) {
      var rq = await c.from("password_requests").select("id,created_at,user_id,username,email,student_no,full_name,course,teacher_id,status,decided_at,decided_by_name,checks_ok").order("created_at", { ascending: false }).limit(100);
      if (!rq.error) requests = rq.data;
    }
    var signature = JSON.stringify([pr.data, su.data, nt.data, ns.data, deleted, requests]);
    var changed = signature !== cache.signature;
    cache = { meId: session.user.id, users: buildUsers(pr.data, su.data), notes: nt.data, state, deleted, requests, signature };
    if (!getCurrentUser()) {
      await c.auth.signOut();
      emptyCache();
      return true;
    }
    return changed;
  }
  async function init() {
    await refresh();
    return true;
  }
  function onChange(fn) {
    listeners.push(fn);
    if (pollTimer) return;
    pollTimer = setInterval(async function() {
      if (document.hidden) return;
      var tag = document.activeElement && document.activeElement.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      try {
        if (await refresh()) listeners.forEach(function(f) {
          try {
            f();
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }, POLL_MS);
  }
  function buildNotifications() {
    var me = getCurrentUser();
    if (!me) return [];
    var staff = me.role === "admin" || me.role === "superadmin";
    return cache.notes.filter(function(n) {
      if (cache.state[n.id] && cache.state[n.id].removed) return false;
      if (staff && n.audience.length === 1 && n.audience[0] === "user") return false;
      return true;
    }).map(function(n) {
      return {
        id: n.id,
        kind: n.kind,
        message: n.message,
        body: n.body || "",
        date: n.created_at,
        studentId: n.student_id,
        studentName: n.student_name,
        studentUsername: n.student_username,
        fileName: n.file_name,
        taskId: n.task_id,
        actorUsername: n.actor_username,
        actorRole: n.actor_role,
        seen: !!cache.state[n.id],
        panel: n.kind === "revision" || n.kind === "deleted" && staff ? "revision" : "notification"
      };
    });
  }
  function getDB() {
    return { users: cache.users, notifications: buildNotifications(), requests: cache.requests || [] };
  }
  function getCurrentUser() {
    if (!cache.meId) return null;
    return cache.users.filter(function(u) {
      return u.id === cache.meId;
    })[0] || null;
  }
  function getDeviceAccount() {
    try {
      return localStorage.getItem(DEVICE_KEY);
    } catch (e) {
      return null;
    }
  }
  function setDeviceAccount(email) {
    try {
      localStorage.setItem(DEVICE_KEY, email);
    } catch (e) {
    }
  }
  function clearDeviceAccount() {
    try {
      localStorage.removeItem(DEVICE_KEY);
    } catch (e) {
    }
  }
  function authMessage(err) {
    var m = err && err.message || "Something went wrong.";
    if (/invalid login credentials/i.test(m)) return "No matching account. Check your email and password.";
    if (/email not confirmed/i.test(m)) return `This account's email isn't confirmed yet. The site owner needs to switch off "Confirm email" in Supabase (Authentication \u2192 Sign In / Providers \u2192 Email).`;
    if (/already registered|already been registered/i.test(m)) return "That email is already registered.";
    if (/rate limit|too many/i.test(m)) return "Too many attempts. Please wait a minute and try again.";
    if (/failed to fetch|network|load failed/i.test(m)) return "Can't reach the server. Check your internet connection.";
    return m;
  }
  async function login(identifier, password) {
    loggingOut = false;
    if (textProblem(String(identifier || "").split("@")[0]) === "symbols" || textProblem(password) === "symbols") {
      return fail("That email or password has characters that aren't allowed.");
    }
    try {
      var c = client();
      var r = await c.auth.signInWithPassword({ email: identifier, password });
      if (r.error) return fail(authMessage(r.error));
      await refresh();
      var me = getCurrentUser();
      if (!me) {
        await c.auth.signOut();
        emptyCache();
        return fail("This account no longer exists.");
      }
      if (me.status === "inactive") {
        await c.auth.signOut();
        emptyCache();
        return fail("This account has been deactivated by the Admin.");
      }
      return { ok: true, user: me };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function logout() {
    loggingOut = true;
    try {
      await Promise.race([client().auth.signOut(), new Promise(function(r) {
        setTimeout(r, 2500);
      })]);
    } catch (e) {
    }
    try {
      Object.keys(global.localStorage).forEach(function(k) {
        if (/^sb-.*-auth-token/.test(k)) global.localStorage.removeItem(k);
      });
    } catch (e) {
    }
    emptyCache();
  }
  async function rpc(name, args) {
    var r = await client().rpc(name, args);
    if (r.error) throw new Error(r.error.message);
    return r.data;
  }
  async function register(data) {
    var nameCheck = validateName(data.name);
    if (!nameCheck.ok) return nameCheck;
    var userCheck = validateEmail(data.email);
    if (!userCheck.ok) return userCheck;
    var pwCheck = validatePassword(data.password);
    if (!pwCheck.ok) return pwCheck;
    if (PROGRAMS.indexOf(data.program) === -1) return fail("Choose a valid program.");
    var email = userCheck.value;
    try {
      var c = client();
      var deviceEmail = getDeviceAccount();
      if (deviceEmail) {
        if (await rpc("username_taken", { p_email: deviceEmail })) {
          return fail("This device already registered an account (" + deviceEmail + "). Please sign in with it instead of creating another.");
        }
        clearDeviceAccount();
      }
      if (await rpc("username_taken", { p_email: email })) return fail("That email is already registered.");
      if (await rpc("name_registered", { p_name: nameCheck.value })) {
        return fail("A student named " + nameCheck.value + " is already registered, so this name can't be used again. If that's you, log in; if you forgot your password, use Forgot password.");
      }
      var r = await c.auth.signUp({
        email,
        password: pwCheck.value,
        options: { data: { name: nameCheck.value, program: data.program } }
      });
      if (r.error) {
        if (/database error/i.test(r.error.message)) return fail("Couldn't create the account. A student with that name may already be registered in " + data.program + ", or the username isn't allowed.");
        return fail(authMessage(r.error));
      }
      await c.auth.signOut();
      emptyCache();
      setDeviceAccount(email);
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function emailExists(raw) {
    var v = validateEmail(raw);
    if (!v.ok) return false;
    try {
      return !!await rpc("username_taken", { p_email: v.value });
    } catch (e) {
      return false;
    }
  }
  async function forgotPassword(raw) {
    var v = validateEmail(raw);
    if (!v.ok) return v;
    try {
      if (!await rpc("username_taken", { p_email: v.value })) return fail("Email is not found.");
      var r = await client().auth.resetPasswordForEmail(v.value, { redirectTo: global.location.origin + "/" });
      if (r.error) return fail(authMessage(r.error));
      return { ok: true, email: v.value };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function recoveryParams() {
    var h = global.location.hash || "";
    if (h.indexOf("type=recovery") === -1) return null;
    var p = new URLSearchParams(h.replace(/^#/, ""));
    var a = p.get("access_token"), r = p.get("refresh_token");
    return a && r ? { access_token: a, refresh_token: r } : { error: true };
  }
  async function resetPassword(tokens, newPassword) {
    var pw = validatePassword(newPassword);
    if (!pw.ok) return pw;
    try {
      var c = client();
      var s = await c.auth.setSession(tokens);
      if (s.error) return fail("This reset link has expired or was already used. Please request a new one.");
      var u = await c.auth.updateUser({ password: pw.value });
      if (u.error) return fail(authMessage(u.error));
      await c.auth.signOut();
      emptyCache();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function adminSetPassword(userId, newPassword) {
    var pw = validatePassword(newPassword);
    if (!pw.ok) return pw;
    try {
      await rpc("admin_set_password", { p_user: userId, p_password: pw.value });
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setFileScore(fileId, score) {
    if (score !== 0 && score !== 100) return fail("Choose Approve or Not approve.");
    try {
      await rpc("set_file_score", { p_id: fileId, p_score: score });
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setGroupMembers(names) {
    var clean = [];
    for (var i = 0; i < names.length; i++) {
      var n = String(names[i] || "").replace(/\s+/g, " ").trim();
      if (!n) continue;
      var v = validateName(n);
      if (!v.ok) return fail("\u201C" + n + "\u201D: " + v.message);
      if (textProblem(n)) return fail("\u201C" + n + "\u201D isn't allowed. Please change it.");
      clean.push(n);
    }
    if (clean.length > 8) return fail("You can add up to 8 names.");
    try {
      await rpc("set_group_members", { p_names: clean });
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function fetchNotice() {
    try {
      var r = await client().rpc("get_system_notice");
      var row = !r.error && r.data && (Array.isArray(r.data) ? r.data[0] : r.data);
      if (!row) return null;
      var offset = new Date(row.server_now).getTime() - Date.now();
      return {
        message: row.message || "",
        logoutAt: row.logout_at ? new Date(row.logout_at).getTime() - offset : null,
        offset
      };
    } catch (e) {
      return null;
    }
  }
  async function announceUpdate(seconds, message) {
    try {
      await rpc("announce_update", { p_seconds: seconds, p_message: message || "" });
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function cancelAnnouncement() {
    try {
      await rpc("cancel_update_announcement");
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function listTeachers() {
    try {
      var r = await client().rpc("available_teachers");
      return r.error ? [] : r.data || [];
    } catch (e) {
      return [];
    }
  }
  async function sendPasswordRequest(d) {
    var email = validateEmail(d.email);
    if (!email.ok) return email;
    var nm = validateName(d.fullName);
    if (!nm.ok) return nm;
    var pw = validatePassword(d.password);
    if (!pw.ok) return pw;
    var no = String(d.studentNo || "").trim();
    if (!/^[A-Za-z0-9-]{4,25}$/.test(no)) return fail("Student ID may only have letters, numbers and dashes (4-25 characters).");
    var course = String(d.course || "").trim();
    if (course.length < 2 || course.length > 40) return fail("Please type your course.");
    if (textProblem(course)) return fail("Course has characters or words that aren't allowed.");
    if (!d.teacher) return fail("Please choose a teacher.");
    try {
      await rpc("request_password_change", { p_email: email.value, p_new_password: pw.value, p_student_no: no, p_full_name: nm.value, p_course: course, p_teacher: d.teacher });
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function decidePasswordRequest(id, accept, checks) {
    try {
      var r = await rpc("decide_password_request", { p_id: id, p_accept: !!accept, p_checks: checks });
      var row = Array.isArray(r) ? r[0] : r;
      await refresh();
      var out = { ok: true, username: row && row.username, email: row && row.email, emailed: false };
      if (accept) {
        try {
          var f = await client().functions.invoke("notify-password-accepted", { body: { id } });
          out.emailed = !f.error;
        } catch (e) {
          out.emailed = false;
        }
      }
      return out;
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function removeNotices(ids) {
    return setNoticeState(ids, true);
  }
  async function patchProfile(id, patch) {
    var r = await client().from("profiles").update(patch).eq("id", id).select();
    if (r.error) return fail(/duplicate|unique/i.test(r.error.message) ? "A student with that name is already registered in that program." : r.error.message);
    if (!r.data || !r.data.length) return fail("You don't have permission to change that account.");
    await refresh();
    return { ok: true };
  }
  function findUser(id) {
    return cache.users.filter(function(u) {
      return u.id === id;
    })[0];
  }
  async function approveUser(userId) {
    try {
      return await patchProfile(userId, { status: "approved" });
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function rejectUser(userId) {
    try {
      await rpc("reject_user", { target: userId });
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setTaskUnlocked(userId, taskId, unlocked) {
    var u = findUser(userId);
    if (!u) return fail("Student not found.");
    var next = u.tasks.filter(function(t) {
      return t.unlocked && t.id !== taskId;
    }).map(function(t) {
      return t.id;
    });
    if (unlocked) next.push(taskId);
    try {
      return await patchProfile(userId, { unlocked_tasks: next });
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function addTag(userId, tag) {
    var check = validateTag(tag);
    if (!check.ok) return check;
    var u = findUser(userId);
    if (u && u.tags.indexOf(check.value) !== -1) return fail("That tag is already on this student.");
    try {
      return await patchProfile(userId, { tags: (u ? u.tags : []).concat([check.value]) });
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setUserProgram(userId, newProgram) {
    if (PROGRAMS.indexOf(newProgram) === -1) return fail("Choose a valid program.");
    var u = findUser(userId);
    if (!u) return fail("Student not found.");
    var tags = u.tags.map(function(t) {
      return t === u.program ? newProgram : t;
    });
    if (tags.indexOf(newProgram) === -1) tags = [newProgram].concat(tags);
    try {
      return await patchProfile(userId, { program: newProgram, tags });
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function uploadFile(userId, taskId, file, analysis) {
    var check = validateUploadFile(file, taskId);
    if (!check.ok) return check;
    var ext = fileExt(file);
    if (!CONTENT_TYPES[ext]) return fail("That file's extension isn't valid.");
    if (check.kind === "image" && file.size > MAX_IMAGE_BYTES) return fail("That picture is still bigger than " + MAX_IMAGE_BYTES / 1024 / 1024 + "MB after shrinking. Please use a smaller picture.");
    var me = findUser(userId);
    var task = me && me.tasks && me.tasks.filter(function(t) {
      return t.id === taskId;
    })[0];
    if (task && task.uploads.length) {
      return fail("You already have a file for " + task.title + ". Remove it first if you want to upload a different one.");
    }
    var id = uuid();
    var path = userId + "/" + id + "." + ext;
    var progress = analysis && typeof analysis.progress === "number" ? Math.max(0, Math.min(100, Math.round(analysis.progress))) : null;
    try {
      var c = client();
      var up = await c.storage.from(BUCKET).upload(path, file, { contentType: CONTENT_TYPES[ext], upsert: false });
      if (up.error) {
        return fail(/row-level security|violates/i.test(up.error.message) ? "Uploads aren't allowed yet. Wait for your Teacher to approve and unlock you." : "Upload failed: " + up.error.message);
      }
      var ins = await c.from("submissions").insert({
        id,
        user_id: userId,
        task_id: taskId,
        file_name: file.name.slice(0, 200),
        file_kind: check.kind,
        storage_path: path,
        file_size: file.size,
        progress,
        analysis: analysis || null
      });
      if (ins.error) {
        await c.storage.from(BUCKET).remove([path]);
        if (/duplicate|unique/i.test(ins.error.message)) return fail("You already have a file for this requirement. Remove it first.");
        return fail(/row-level security/i.test(ins.error.message) ? "Uploads for this requirement are locked. Ask your Teacher to unlock it." : "Couldn't save the submission: " + ins.error.message);
      }
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function findUpload(fileId) {
    var hit = null;
    cache.users.forEach(function(u) {
      (u.tasks || []).forEach(function(t) {
        t.uploads.forEach(function(up) {
          if (up.id === fileId) hit = { upload: up, owner: u, task: t };
        });
      });
    });
    return hit;
  }
  async function removeSubmission(fileId, note) {
    if (note) {
      var badDel = textProblem(note);
      if (badDel) return fail(problemMessage(badDel, "Revision notes"));
    }
    try {
      var path = await rpc("remove_submission", { p_id: fileId, p_note: note || null });
      if (path) {
        try {
          await client().storage.from(BUCKET).remove([path]);
        } catch (e) {
        }
      }
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function removeMine(fileId) {
    return removeSubmission(fileId, null);
  }
  async function sendRevision(studentId, body, fileId) {
    body = (body || "").trim();
    if (body.length < 3) return fail("Write your revision note first.");
    if (body.length > 1e3) return fail("Keep the note under 1000 characters.");
    var badNote = textProblem(body);
    if (badNote) return fail(problemMessage(badNote, "Revision notes"));
    try {
      await rpc("send_revision", { p_student: studentId, p_body: body, p_submission: fileId || null });
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function deleteStudent(studentId) {
    try {
      var paths = await rpc("delete_student", { p_id: studentId });
      if (paths && paths.length) {
        try {
          await client().storage.from(BUCKET).remove(paths);
        } catch (e) {
        }
      }
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function deleteTeacher(teacherId) {
    try {
      await rpc("delete_teacher", { p_id: teacherId });
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function getDeleted() {
    return cache.deleted || [];
  }
  async function releaseClearance(studentIds) {
    studentIds = [].concat(studentIds || []).filter(Boolean);
    if (!studentIds.length) return fail("Choose at least one student.");
    try {
      var n = await rpc("release_clearance", { p_students: studentIds });
      await refresh();
      return { ok: true, count: n };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setNoticeState(ids, removed) {
    ids = [].concat(ids || []).filter(Boolean);
    if (!ids.length || !cache.meId) return { ok: true };
    try {
      var rows = ids.map(function(id) {
        return { user_id: cache.meId, notification_id: id, removed: !!removed };
      });
      var r = await client().from("notification_state").upsert(rows, { onConflict: "user_id,notification_id" });
      if (r.error) return fail(r.error.message);
      await refresh();
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  function markNoticesSeen(ids) {
    var fresh = [].concat(ids || []).filter(function(id) {
      return !cache.state[id];
    });
    return fresh.length ? setNoticeState(fresh, false) : Promise.resolve({ ok: true });
  }
  function removeNotice(id) {
    return setNoticeState([id], true);
  }
  async function getFileUrl(fileId, downloadName) {
    var hit = findUpload(fileId);
    if (!hit) return null;
    try {
      var r = await client().storage.from(BUCKET).createSignedUrl(hit.upload.path, 300, downloadName ? { download: downloadName } : void 0);
      return r.error ? null : r.data.signedUrl;
    } catch (e) {
      return null;
    }
  }
  async function createAdmin(data) {
    var nameCheck = validateName(data.name);
    if (!nameCheck.ok) return nameCheck;
    var userCheck = validateEmail(data.email);
    if (!userCheck.ok) return userCheck;
    var pwCheck = validatePassword(data.password);
    if (!pwCheck.ok) return pwCheck;
    var email = userCheck.value;
    try {
      if (await rpc("username_taken", { p_email: email })) return fail("An account with that email already exists.");
      var tmp = global.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "wbtc-temp-signup" }
      });
      var r = await tmp.auth.signUp({ email, password: pwCheck.value, options: { data: { name: nameCheck.value } } });
      if (r.error) return fail(authMessage(r.error));
      var newId = r.data && r.data.user && r.data.user.id;
      if (!newId) return fail("Couldn't create that account.");
      var res = await patchProfile(newId, { role: "admin", status: "active", name: nameCheck.value, program: null });
      if (!res.ok) return fail("The login was created but couldn't be promoted to Teacher: " + res.message);
      return { ok: true };
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  async function setAdminStatus(adminId, status) {
    if (status !== "active" && status !== "inactive") return fail("Invalid status.");
    try {
      return await patchProfile(adminId, { status });
    } catch (e) {
      return fail(authMessage(e));
    }
  }
  global.DB = {
    PROGRAMS,
    TASK_DEFS,
    EMAIL_DOMAIN,
    composeEmail,
    CONSENT_COOKIE,
    MAX_FILE_BYTES,
    init,
    onChange,
    getDB,
    login,
    logout,
    getCurrentUser,
    register,
    approveUser,
    rejectUser,
    setTaskUnlocked,
    addTag,
    setUserProgram,
    setFileScore,
    setGroupMembers,
    fetchNotice,
    announceUpdate,
    cancelAnnouncement,
    uploadFile,
    removeSubmission,
    removeMine,
    sendRevision,
    markNoticesSeen,
    removeNotice,
    removeNotices,
    listTeachers,
    sendPasswordRequest,
    decidePasswordRequest,
    emailExists,
    forgotPassword,
    recoveryParams,
    resetPassword,
    adminSetPassword,
    releaseClearance,
    deleteStudent,
    deleteTeacher,
    getDeleted,
    validateEmail,
    textProblem,
    stripBlocked,
    BLOCKED_CHARS_TEXT,
    MAX_IMAGE_BYTES,
    roleLabel,
    ROLE_LABELS,
    getFileUrl,
    validateUploadFile,
    validateName,
    validateUsername,
    validatePassword,
    validateTag,
    createAdmin,
    setAdminStatus,
    fmtDate,
    fmtDateTime,
    todayISO,
    uid
  };
})(window);
