(function() {
  "use strict";
  try {
    if (window.top !== window.self) window.top.location = window.self.location;
  } catch (e) {
    document.documentElement.style.display = "none";
  }
  var I = window.ICONS;
  var D = window.DB;
  window.addEventListener("pageshow", function(event) {
    if (event.persisted) window.location.reload();
  });
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $all(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, function(c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pathToRoot() {
    return document.body.dataset.depth === "1" ? "../" : "";
  }
  function assetPath(name) {
    return pathToRoot() + "assets/" + name;
  }
  function firstName(fullName) {
    var n = (fullName || "").replace(/^(Dr\.|Prof\.|Mr\.|Ms\.|Mrs\.)\s*/i, "");
    var parts = n.split(",");
    return (parts.length > 1 ? parts[1] : parts[0]).trim().split(" ")[0];
  }
  function setCookie(name, value, days) {
    var expires = "";
    if (days) {
      var d = /* @__PURE__ */ new Date();
      d.setTime(d.getTime() + days * 864e5);
      expires = "; expires=" + d.toUTCString();
    }
    document.cookie = name + "=" + encodeURIComponent(value) + expires + "; path=/; SameSite=Lax";
  }
  function getCookie(name) {
    var match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : null;
  }
  function deleteCookie(name) {
    setCookie(name, "", -1);
  }
  function guardRole(requiredRole) {
    var user = D.getCurrentUser();
    var root = pathToRoot();
    if (!user) {
      window.location.href = root + "index.html";
      return null;
    }
    if (user.status === "inactive") {
      D.logout().then(function() {
        window.location.href = root + "index.html";
      });
      return null;
    }
    if (user.role !== requiredRole) {
      var dest = user.role === "user" ? "userpage.html" : user.role === "admin" ? "adminpage.html" : "superadminpage.html";
      window.location.href = (document.body.dataset.depth === "1" ? "" : "pages/") + dest;
      return null;
    }
    return user;
  }
  function roleTabHTML(role) {
    var label = D.roleLabel(role);
    return '<span class="role-tab ' + role + '">' + label + "</span>";
  }
  function statusChipHTML(status) {
    var label = status.charAt(0).toUpperCase() + status.slice(1);
    return '<span class="chip-status ' + status + '">' + label + "</span>";
  }
  function passwordFieldHTML(id, label, placeholder, value) {
    return '<label class="field"><div class="field-label">' + esc(label) + '</div><div class="password-wrap"><input class="input" type="password" id="' + id + '" placeholder="' + esc(placeholder || "") + '" value="' + esc(value || "") + '" maxlength="64" required><button type="button" class="pw-toggle" data-target="' + id + '" aria-label="Show password">' + I.eyeOff(16) + "</button></div></label>";
  }
  var captchas = {};
  function captchaHTML(id) {
    return '<div class="captcha" id="' + id + '"><div class="field-label">Captcha</div><div class="captcha-row"><canvas class="captcha-canvas" width="168" height="52" role="img" aria-label="Captcha characters"></canvas><button type="button" class="btn btn-ghost small captcha-refresh" aria-label="Get new characters" title="New characters">\u21BB</button></div><input class="input captcha-input" maxlength="6" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the characters above" aria-label="Captcha answer"></div>';
  }
  var captchaStore = {};
  function wireCaptcha(root, id, fresh) {
    var box = root.querySelector("#" + id);
    if (!box) return null;
    var canvas = box.querySelector("canvas"), input = box.querySelector("input"), ctx = canvas.getContext("2d");
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    if (fresh) delete captchaStore[id];
    var st = captchaStore[id];
    var api = { code: st ? st.code : "" };
    function rnd(n) {
      var a = new Uint32Array(1);
      (window.crypto || window.msCrypto).getRandomValues(a);
      return a[0] % n;
    }
    function draw() {
      api.code = "";
      for (var i = 0; i < 5; i++) api.code += chars.charAt(rnd(chars.length));
      var w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#F4EFE6";
      ctx.fillRect(0, 0, w, h);
      for (var l = 0; l < 6; l++) {
        ctx.strokeStyle = "rgba(122,31,31," + (0.2 + rnd(30) / 100) + ")";
        ctx.lineWidth = 1 + rnd(2);
        ctx.beginPath();
        ctx.moveTo(rnd(w), rnd(h));
        ctx.lineTo(rnd(w), rnd(h));
        ctx.stroke();
      }
      ctx.font = "bold 28px Georgia, serif";
      ctx.textBaseline = "middle";
      for (var k = 0; k < 5; k++) {
        ctx.save();
        ctx.translate(16 + k * 29, h / 2 + rnd(9) - 4);
        ctx.rotate((rnd(40) - 20) * Math.PI / 180);
        ctx.fillStyle = k % 2 ? "#7A1F1F" : "#2B2622";
        ctx.fillText(api.code.charAt(k), 0, 0);
        ctx.restore();
      }
      input.value = "";
      captchaStore[id] = { code: api.code, url: canvas.toDataURL(), typed: "" };
    }
    api.renew = draw;
    api.valid = function() {
      return input.value.trim().toUpperCase() === api.code;
    };
    input.addEventListener("input", function() {
      if (captchaStore[id]) captchaStore[id].typed = input.value;
    });
    box.querySelector(".captcha-refresh").addEventListener("click", draw);
    if (st) {
      var img = new Image();
      img.onload = function() {
        ctx.drawImage(img, 0, 0);
      };
      img.src = st.url;
      input.value = st.typed || "";
    } else {
      draw();
    }
    captchas[id] = api;
    return api;
  }
  function wirePasswordToggles(root) {
    $all(".pw-toggle", root).forEach(function(btn) {
      btn.addEventListener("click", function() {
        var input = document.getElementById(btn.dataset.target);
        var showing = input.type === "text";
        input.type = showing ? "password" : "text";
        btn.innerHTML = showing ? I.eyeOff(16) : I.eye(16);
        btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
      });
    });
  }
  function emailComposeFieldHTML(id, label, placeholder, value) {
    return '<label class="field"><div class="field-label">' + esc(label) + '</div><div class="email-compose"><input class="input" id="' + id + '" type="text" inputmode="email" placeholder="' + esc(placeholder || "") + '" value="' + esc(value || "") + '" maxlength="80" autocapitalize="off" autocorrect="off" spellcheck="false" required></div></label>';
  }
  var POLICY_HTML = "<h4>Cookies and browser storage</h4><p>This site stores a small cookie named <code>" + D.CONSENT_COOKIE + "</code> to remember that you have reviewed this notice, plus browser storage that keeps you signed in and remembers that an account was created on this device.</p><h4>Your data</h4><p>Your name, PUP username, program, requirement status and the Capstone/Thesis files you upload are stored on the system's online database and file storage (Supabase). Admins and Teachers can see everything you submit. Approved students in your program can see and open the files submitted under your program.</p><h4>Automatic document check</h4><p>When you upload a PDF, Word or PowerPoint file, your browser reads it to estimate progress and look for layout and grammar problems. The file is not sent to any outside checking service. The progress percentage and the list of problems are saved with your file so your Teacher and Admin can see them. Notices and revision notes sent to you or about you are stored in the system as well.</p><h4>Consent</h4><p>By checking the box you agree to this notice for the WB-T&amp;C Progress Monitoring System.</p>";
  function consentBoxHTML(checked) {
    return '<div class="consent-box"><label class="consent-check"><input type="checkbox" id="consentCheckbox"' + (checked ? " checked" : "") + "><span>" + I.cookie(13) + ' &nbsp;I have read and accept the <button type="button" class="link-btn" id="viewPolicyBtn">Privacy Policy &amp; Cookie Notice</button></span></label></div>';
  }
  function policyModalHTML() {
    return '<div class="modal-overlay" id="policyOverlay"><div class="modal-card"><div class="modal-head"><h3>' + I.cookie(17) + ' Privacy &amp; Cookie Notice</h3><button type="button" class="modal-close" id="policyCloseX">' + I.x(18) + '</button></div><div class="modal-body">' + POLICY_HTML + '</div><div class="modal-foot"><button type="button" class="btn btn-primary small" id="policyCloseBtn">Close</button></div></div></div>';
  }
  function shellOpenHTML(user, subtitle, navItems, activeKey, contentClass) {
    var activeItem = navItems.filter(function(n) {
      return n.key === activeKey;
    })[0] || navItems[0];
    return '<div class="app-shell"><div class="sidebar"><div class="sidebar-brand"><div class="brand-id"><div class="mark"><img src="' + assetPath("pup-logo.png") + '" alt="PUP seal" class="mark-img" /></div><div><div class="sidebar-title">WB-T&amp;C</div><div class="sidebar-subtitle">' + esc(subtitle) + '</div></div></div><button type="button" class="menu-toggle" id="menuToggle" aria-label="Toggle menu">' + I.menu(18) + '</button></div><div class="sidebar-nav">' + navItems.map(function(n) {
      return '<button class="side-link' + (n.key === activeKey ? " active" : "") + '" data-tab="' + n.key + '">' + I[n.icon](16) + " <span>" + esc(n.label) + "</span>" + (n.badge ? '<span class="badge-count">' + n.badge + "</span>" : "") + "</button>";
    }).join("") + '</div><div class="sidebar-foot"><div class="sidebar-user">' + I.circleUser(24, "#D8D3CB") + '<div><div class="sidebar-user-name">' + esc(user.name) + "</div>" + roleTabHTML(user.role) + '</div></div><button class="btn btn-ghost small sidebar-logout" id="logoutBtn">' + I.logout(14) + ' Log out</button></div></div><div class="main-area"><div class="topbar"><div class="topbar-title">' + esc(activeItem.label) + '</div></div><div class="content' + (contentClass ? " " + contentClass : "") + '">';
  }
  function shellCloseHTML() {
    return "</div></div></div>";
  }
  function paint(app, html) {
    var tmp = document.createElement("div");
    tmp.innerHTML = html;
    var cur = app.querySelector(".app-shell"), nw = tmp.querySelector(".app-shell");
    if (!cur || !nw) {
      app.innerHTML = html;
      var shell = app.querySelector(".app-shell");
      if (shell) shell.classList.add("shell-in");
      return;
    }
    cur.querySelector(".sidebar-nav").innerHTML = nw.querySelector(".sidebar-nav").innerHTML;
    cur.querySelector(".topbar-title").textContent = nw.querySelector(".topbar-title").textContent;
    var curC = cur.querySelector(".content"), nwC = nw.querySelector(".content");
    curC.className = nwC.className;
    curC.innerHTML = nwC.innerHTML;
    var sb = cur.querySelector(".sidebar");
    if (sb) sb.classList.remove("menu-open");
  }
  var lastTabShown = null;
  function fadeFor(tab) {
    var first = lastTabShown !== tab;
    lastTabShown = tab;
    return first ? " fade-in" : "";
  }
  function wireHeader() {
    var btn = $("#logoutBtn");
    if (btn && !btn.dataset.wired) {
      btn.dataset.wired = "1";
      btn.addEventListener("click", function() {
        btn.disabled = true;
        var go = function() {
          window.location.href = pathToRoot() + "index.html";
        };
        setTimeout(go, 4e3);
        D.logout().then(go, go);
      });
    }
    var toggle = $("#menuToggle");
    var sidebar = $(".sidebar");
    if (toggle && sidebar && !toggle.dataset.wired) {
      toggle.dataset.wired = "1";
      toggle.addEventListener("click", function() {
        sidebar.classList.toggle("menu-open");
      });
    }
  }
  function greetingHTML(title, subtitle) {
    return '<div class="greeting"><h2>' + esc(title) + "</h2><p>" + esc(subtitle) + "</p></div>";
  }
  function quickStatsHTML(items) {
    return '<div class="quick-stats">' + items.map(function(it) {
      return '<div class="quick-stat"><div class="qs-icon" style="background:' + it.bg + '">' + I[it.icon](17, it.fg) + '</div><div><div class="qs-num">' + it.num + '</div><div class="qs-label">' + esc(it.label) + "</div></div></div>";
    }).join("") + "</div>";
  }
  function panelHTML(opts) {
    var bodyClass = "panel-body" + (opts.flush ? " flush" : "") + (opts.scroll ? " scroll" : "");
    return '<div class="panel"><div class="panel-header"><div class="panel-icon' + (opts.iconAccent ? " accent-" + opts.iconAccent : "") + '">' + I[opts.icon](14) + '</div><div class="panel-title">' + esc(opts.title) + "</div>" + (opts.extraHTML ? '<div class="panel-extra">' + opts.extraHTML + "</div>" : "") + '</div><div class="' + bodyClass + '">' + opts.bodyHTML + "</div></div>";
  }
  function statPanelHTML(items) {
    return '<div class="dash-grid top-strip">' + items.map(function(it) {
      return '<div class="panel"><div class="stat-panel-body"><div class="stat-panel-icon" style="background:' + it.bg + '">' + I[it.icon](17, it.fg) + '</div><div><div class="stat-panel-num">' + it.num + '</div><div class="stat-panel-label">' + esc(it.label) + "</div></div></div></div>";
    }).join("") + "</div>";
  }
  function pillHTML(text, tone) {
    return '<span class="pill pill-' + (tone || "gray") + '">' + esc(text) + "</span>";
  }
  function statusPillHTML(status) {
    var tone = { approved: "green", active: "green", pending: "yellow", inactive: "red" }[status] || "gray";
    return pillHTML(status.charAt(0).toUpperCase() + status.slice(1), tone);
  }
  function zebraTableHTML(headers, rows, emptyIcon, emptyText) {
    var stack = headers[0] !== "Event";
    if (rows.length === 0) {
      return '<div class="panel-empty">' + I[emptyIcon](26) + "<div>" + esc(emptyText) + "</div></div>";
    }
    return '<table class="zebra-table' + (stack ? " stack" : "") + '"><thead><tr>' + headers.map(function(h) {
      return "<th>" + esc(h) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.map(function(r) {
      return "<tr>" + r.map(function(c, i) {
        return '<td data-label="' + esc(headers[i] || "") + '">' + c + "</td>";
      }).join("") + "</tr>";
    }).join("") + "</tbody></table>";
  }
  function kindIcon(kind, size, color) {
    size = size || 14;
    color = color || "var(--sub)";
    return kind === "pptx" ? I.presentation(size, color) : kind === "image" ? I.gallery(size, color) : I.fileText(size, color);
  }
  function usernameOf(u) {
    return (u && u.email || "").split("@")[0];
  }
  function progressHTML(progress) {
    if (progress === null || progress === void 0) return '<div class="progress-na">Progress not scored</div>';
    var done = progress >= 100;
    return '<div class="progress-wrap"><div class="progress-bar' + (done ? " done" : "") + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + progress + '"><span style="width:' + progress + '%"></span></div><span class="progress-num">' + progress + "%</span>" + (done ? '<span class="chip-completed">' + I.check(10) + " completed</span>" : "") + "</div>";
  }
  function fileActionsHTML(up, perms) {
    perms = perms || {};
    var id = esc(up.id || "");
    var isImage = up.kind === "image";
    return '<div class="file-actions"><button type="button" class="file-view-btn" data-open-file="' + id + '" title="View file">' + I.eye(13) + '</button><button type="button" class="file-view-btn fa-wide" data-download-file="' + id + '" title="Download">' + I.download(13) + "</button>" + (!isImage && (perms.staff || perms.own) ? '<button type="button" class="file-view-btn fa-wide" data-review-file="' + id + '" title="Document review (progress, layout, grammar)">' + I.search(13) + "</button>" : "") + (!isImage && perms.student ? '<button type="button" class="file-view-btn fa-wide" data-progress-file="' + id + '" title="View progress">' + I.search(13) + "</button>" : "") + (perms.staff ? '<button type="button" class="file-view-btn fa-wide" data-revise-file="' + id + '" title="Send revision notice">' + I.send(13) + "</button>" : "") + (perms.staff ? '<button type="button" class="file-view-btn fa-wide danger" data-delete-file="' + id + '" title="Delete file">' + I.trash(13) + "</button>" : "") + (perms.own ? '<button type="button" class="file-view-btn fa-wide danger" data-remove-own="' + id + '" title="Remove file">' + I.trash(13) + "</button>" : "") + fileMenuHTML(up, perms, isImage) + "</div>";
  }
  function fileMenuHTML(up, perms, isImage) {
    var id = up.id || "";
    var items = [{ label: "Download", icon: I.download(14), run: clickOriginal("data-download-file", id) }];
    if (!isImage && (perms.staff || perms.own)) items.push({ label: "Document review", icon: I.search(14), run: clickOriginal("data-review-file", id) });
    if (!isImage && perms.student) items.push({ label: "View progress", icon: I.search(14), run: clickOriginal("data-progress-file", id) });
    if (perms.staff) items.push({ label: "Send revision notice", icon: I.send(14), run: clickOriginal("data-revise-file", id) });
    if (perms.staff) items.push({ label: "Delete file", icon: I.trash(14), danger: true, run: clickOriginal("data-delete-file", id) });
    if (perms.own) items.push({ label: "Remove file", icon: I.trash(14), danger: true, run: clickOriginal("data-remove-own", id) });
    return fmenuButton("file-" + id, items, "file-view-btn fa-more", null, "More file actions");
  }
  function fileListHTML(uploads, perms) {
    return uploads.length === 0 ? '<div style="font-size:11.5px;color:var(--sub);margin-top:6px;">No files submitted yet.</div>' : '<div style="margin-top:8px;">' + uploads.map(function(u) {
      return '<div class="file-item tap-item" data-open-card="' + esc(u.id || "") + '" tabindex="0" role="button" title="Tap to view"><div class="file-row">' + kindIcon(u.kind) + '<span class="name" title="' + esc(u.name) + '">' + esc(u.name) + '</span><span class="date">' + D.fmtDate(u.date) + "</span>" + fileActionsHTML(u, perms) + "</div>" + (u.kind === "image" ? "" : progressHTML(u.progress)) + "</div>";
    }).join("") + "</div>";
  }
  function findFile(fileId) {
    var hit = null;
    D.getDB().users.forEach(function(u) {
      (u.tasks || []).forEach(function(t) {
        t.uploads.forEach(function(up) {
          if (up.id === fileId) hit = { upload: up, owner: u, task: t };
        });
      });
    });
    return hit;
  }
  function openModal(html) {
    var wrap = document.createElement("div");
    wrap.innerHTML = html;
    var overlay = wrap.firstChild;
    document.body.appendChild(overlay);
    function close() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    }
    return { el: overlay, close, $: function(sel) {
      return overlay.querySelector(sel);
    } };
  }
  var GRAMMAR_NOTE = "This is an automatic check. It catches common problems but it can miss things or flag correct writing, so use it as a guide, not a grade.";
  function openReviewModal(hit, opts) {
    opts = opts || {};
    var up = hit.upload, a = up.analysis, body = "";
    body += '<div style="font-weight:700;color:var(--ink);word-break:break-word;">' + esc(up.name) + '</div><div style="font-size:11.5px;color:var(--sub);margin-bottom:4px;">' + esc(hit.owner.name) + " \xB7 " + esc(hit.task.title) + "</div>" + progressHTML(up.progress);
    if (!a) {
      body += '<p style="margin-top:14px;">No automatic review was saved for this file.</p>';
    } else if (a.supported === false) {
      body += '<p style="margin-top:14px;">' + esc(a.note || "This file couldn't be checked automatically.") + "</p>";
    } else {
      var icon = { found: I.circleCheck(14, "#1E7C34"), thin: I.alertTriangle(14, "var(--yellow-dark)"), missing: I.x(14, "var(--red)") };
      var word = { found: "found", thin: "found, but very short", missing: "not found" };
      body += '<div class="review-sec"><h4>Progress \u2014 sections found</h4><ul class="review-list">' + (a.sections || []).map(function(sec) {
        return "<li>" + icon[sec.state] + "<span>" + esc(sec.label) + " \u2014 " + word[sec.state] + "</span></li>";
      }).join("") + "</ul></div>";
      if (!opts.progressOnly) {
        var lIcon = { pass: I.circleCheck(14, "#1E7C34"), warn: I.alertTriangle(14, "var(--yellow-dark)"), info: I.info(14, "var(--sub)") };
        body += '<div class="review-sec"><h4>Layout</h4><ul class="review-list">' + (a.layout || []).map(function(l) {
          return "<li>" + (lIcon[l.status] || lIcon.info) + "<span>" + esc(l.text) + "</span></li>";
        }).join("") + "</ul></div>";
        var g = a.grammar || { total: 0, issues: [] };
        body += '<div class="review-sec"><h4>Grammar and writing \u2014 ' + (g.total ? g.total + " thing" + (g.total === 1 ? "" : "s") + " to check" : "nothing found") + "</h4>" + (g.issues && g.issues.length ? '<ul class="review-list">' + g.issues.map(function(x) {
          return "<li>" + I.alertTriangle(14, "var(--yellow-dark)") + "<span>" + esc(x.msg) + ' <span style="color:var(--sub);">(' + esc(x.at) + ')</span><span class="ctx">' + esc(x.ctx) + "</span></span></li>";
        }).join("") + "</ul>" + (g.total > g.issues.length ? '<div class="hint-small">Showing the first ' + g.issues.length + " of " + g.total + ".</div>" : "") : "") + "</div>";
      }
    }
    body += opts.progressOnly ? "" : '<div class="review-note">' + esc(GRAMMAR_NOTE) + "</div>";
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.search(17) + ' Document review</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body">' + body + '</div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>'
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
  }
  function openComposeModal(opts, done) {
    var me = opts.me, db = D.getDB();
    var students = db.users.filter(function(u) {
      return u.role === "user" && u.status === "approved";
    });
    var del = opts.mode === "delete";
    var fixed = !!opts.studentId;
    var today = D.fmtDate(D.todayISO());
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.send(17) + (del ? " Delete file" : " Revision notice") + '</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body"><label class="field"><div class="field-label">Select Student Name:</div><select class="input" id="cmStudent"' + (fixed ? " disabled" : "") + ">" + (fixed ? "" : '<option value="">\u2014 choose a student \u2014</option>') + students.map(function(u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === opts.studentId ? " selected" : "") + ">" + esc(u.name) + " (" + esc(u.program) + ")</option>";
      }).join("") + "</select></label>" + (opts.fileName ? '<div class="rev-line">' + (del ? "File name deletion: " : "About file: ") + "<b>" + esc(opts.fileName) + "</b></div>" : "") + '<label class="field"><div class="field-label">' + (del ? "Why is this file being deleted? (the student will read this)" : "Comment") + `</div><textarea class="input" id="cmBody" maxlength="1000" placeholder="Write your note\u2026"></textarea></label><div class="hint-small" id="cmHint" style="margin:-6px 0 6px;">These characters aren't allowed: ` + esc(D.BLOCKED_CHARS_TEXT) + '</div><div class="rev-auto">Thank you \u201C<b>' + esc(usernameOf(me)) + '</b>\u201D <span class="auto">(Automatic)</span></div><div class="rev-auto">Date: <b>' + esc(today) + '</b> <span class="auto">(Automatic)</span></div><div class="upload-error" id="cmError" style="display:none;"></div></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" data-close>Close</button><button type="button" class="btn ' + (del ? "btn-danger" : "btn-red") + ' small" id="cmSend">' + (del ? I.trash(13) + " Delete &amp; send" : I.send(13) + " Send") + "</button></div></div></div>"
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    var cmBody = m.$("#cmBody"), cmHint = m.$("#cmHint");
    cmBody.addEventListener("input", function() {
      var clean = D.stripBlocked(cmBody.value);
      if (clean !== cmBody.value) {
        cmBody.value = clean;
        cmHint.style.color = "var(--red)";
      }
    });
    var err = m.$("#cmError");
    function showErr(t) {
      err.style.display = "block";
      err.textContent = t;
    }
    m.$("#cmSend").addEventListener("click", function() {
      var sid = m.$("#cmStudent").value, text = m.$("#cmBody").value.trim();
      if (!sid) return showErr("Choose a student first.");
      if (text.length < 3) return showErr(del ? "Write why the file is being deleted." : "Write your comment first.");
      var btn = m.$("#cmSend");
      btn.disabled = true;
      var job = del ? D.removeSubmission(opts.fileId, text) : D.sendRevision(sid, text, opts.fileId || null);
      job.then(function(res) {
        if (!res.ok) {
          btn.disabled = false;
          return showErr(res.message);
        }
        m.close();
        if (done) done();
      });
    });
    setTimeout(function() {
      var t = m.$("#cmBody");
      if (t) t.focus();
    }, 30);
  }
  function openNoticeModal(n, me, done) {
    var from = n.actorUsername ? D.roleLabel(n.actorRole) + " " + n.actorUsername : "Admin";
    var isStaff = me.role !== "user";
    var isClr = n.kind === "clearance";
    var head = isClr ? "Clearance accepted" : isStaff ? (n.kind === "deleted" ? "File deleted" : "Revision notice sent") + (n.studentName ? " \u2014 " + n.studentName : "") : from;
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.messageSquare(17) + " " + (isClr ? "Clearance" : n.kind === "deleted" ? "File deleted" : "Revision notice") + '</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body"><div class="rev-from">' + esc(head) + "</div>" + (n.fileName ? '<div class="rev-line">' + (n.kind === "deleted" ? "File name deletion: " : "About file: ") + "<b>" + esc(n.fileName) + "</b></div>" : "") + '<div class="rev-note">' + esc(n.body || n.message) + "</div>" + (isStaff || isClr ? "" : '<div class="rev-auto">Thank you \u201C<b>' + esc(usernameOf(me)) + '</b>\u201D <span class="auto">(Automatic)</span></div>') + '<div class="rev-auto">Date: <b>' + esc(D.fmtDateTime(n.date)) + '</b></div></div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>'
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", function() {
        m.close();
        if (done) done();
      });
    });
  }
  var noteSel = {};
  function noteToolsHTML(panel, list) {
    if (!list.length) return "";
    var n = list.filter(function(x) {
      return noteSel[x.id];
    }).length;
    return '<button type="button" class="btn btn-ghost small" data-note-selall="' + panel + '" title="Select all" aria-label="Select all">' + I.check(12) + '</button><button type="button" class="btn btn-danger small" data-note-delsel="' + panel + '"' + (n ? "" : " disabled") + ">" + I.trash(12) + " Delete selected" + (n ? " (" + n + ")" : "") + '</button><button type="button" class="btn btn-danger small" data-note-delall="' + panel + '">' + I.trash(12) + " Delete all</button>";
  }
  var noteFilter = "all";
  var revFilter = "all";
  var freshNote = {};
  var autoCleared = false;
  var TASK_NAMES = { capstone: "Capstone Project", thesis: "Thesis", frontpage: "Frontpage Book", certification: "Certification" };
  function noteCategory(n) {
    return n.kind === "uploaded" ? "uploads" : n.kind === "registered" ? "registrations" : n.kind === "pwrequest" ? "password" : "other";
  }
  function isUnread(n) {
    return !n.seen || !!freshNote[n.id];
  }
  function timeAgo(iso) {
    var t = new Date(iso).getTime();
    if (isNaN(t)) return "";
    var min = Math.floor((Date.now() - t) / 60000);
    if (min < 1) return "Just now";
    if (min < 60) return min + " min ago";
    var d = new Date(t), now = new Date();
    var dayDiff = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
    if (dayDiff <= 0) {
      var h = Math.floor(min / 60);
      return h + " hr" + (h === 1 ? "" : "s") + " ago";
    }
    if (dayDiff === 1) return "Yesterday";
    if (dayDiff < 7) return dayDiff + " days ago";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + (d.getFullYear() !== now.getFullYear() ? ", " + d.getFullYear() : "");
  }
  function findUploadId(n) {
    var u = D.getDB().users.filter(function(x) {
      return x.id === n.studentId;
    })[0];
    if (!u || !u.tasks) return null;
    var found = null;
    u.tasks.forEach(function(t) {
      if (n.taskId && t.id !== n.taskId) return;
      t.uploads.forEach(function(up) {
        if (!found && up.name === n.fileName) found = up.id;
      });
    });
    return found;
  }
  function groupNotices(list) {
    var out = [];
    list.forEach(function(n) {
      var last = out[out.length - 1];
      var day = new Date(n.date).toDateString();
      if (n.kind === "uploaded" && n.studentId && last && last.kind === "uploaded" && last.studentId === n.studentId && last.day === day) {
        last.items.push(n);
      } else {
        out.push({ kind: n.kind, studentId: n.studentId, day, items: [n] });
      }
    });
    return out;
  }
  function noticeText(g) {
    var n = g.items[0];
    var who = (/^(.*?) uploaded /.exec(n.message) || [])[1];
    if (g.items.length > 1 && who) {
      var titles = g.items.map(function(x) {
        return TASK_NAMES[x.taskId] || "";
      }).filter(function(v, i, a) {
        return v && a.indexOf(v) === i;
      });
      return {
        title: who + " uploaded " + g.items.length + " files",
        sub: g.items.map(function(x) {
          return x.fileName || "file";
        }).join(" \xB7 ") + (titles.length ? " — " + titles.join(", ") : "")
      };
    }
    if (n.kind === "uploaded" && who && n.fileName && TASK_NAMES[n.taskId]) {
      return { title: who + " uploaded " + n.fileName + " to " + TASK_NAMES[n.taskId], sub: "" };
    }
    return { title: n.message, sub: "" };
  }
  function noticeRowsHTML(list) {
    return groupNotices(list).map(function(g) {
      var n = g.items[0];
      var ids = g.items.map(function(x) {
        return x.id;
      });
      var readable = n.body || n.kind === "revision" || n.kind === "deleted";
      var unread = g.items.some(isUnread);
      var txt = noticeText(g);
      var fileId = n.kind === "uploaded" ? findUploadId(n) : null;
      var action = fileId ? ' data-open-card="' + esc(fileId) + '"' : n.kind === "pwrequest" ? ' data-note-req="' + esc(n.studentUsername || "") + '"' : n.kind === "registered" ? ' data-note-reg="1"' : readable ? ' data-read-note="' + esc(n.id) + '"' : "";
      var hint = fileId ? "Tap to view file" : n.kind === "pwrequest" ? "Tap to open the request" : n.kind === "registered" ? "Tap to open New Registrations" : readable ? "Tap to read" : "";
      var allSel = ids.every(function(id) {
        return noteSel[id];
      });
      return [
        '<div class="notif-event' + (unread ? " unseen" : " read") + '"><span class="unread-dot' + (unread ? "" : " off") + '"></span>' + (n.panel === "revision" ? I.messageSquare(14, "var(--red)") : I.bell(14, "var(--yellow-dark)")) + '<span class="note-text">' + (action ? '<button type="button" class="note-open"' + action + ">" : "<span>") + esc(txt.title) + (action ? "</button>" : "</span>") + '<small class="note-sub">' + esc(txt.sub || hint) + "</small></span></div>",
        '<span class="note-when" title="' + esc(D.fmtDateTime(n.date)) + '">' + esc(timeAgo(n.date)) + "</span>",
        '<div class="notif-actions"><input type="checkbox" class="note-check" data-note-check="' + esc(ids.join(",")) + '"' + (allSel ? " checked" : "") + ' aria-label="Select notice">' + (readable ? '<button type="button" class="file-view-btn" data-read-note="' + esc(n.id) + '" title="Read">' + I.messageSquare(13) + "</button>" : "") + '<button type="button" class="file-view-btn danger" data-remove-note="' + esc(ids.join(",")) + '" title="Remove from my list">' + I.trash(13) + "</button></div>"
      ];
    });
  }
  function noteChipsHTML(all, fresh) {
    var defs = [["all", "All"], ["uploads", "Uploads"], ["registrations", "Registrations"], ["password", "Password requests"]];
    return '<div class="chip-row">' + defs.map(function(d) {
      var c = d[0] === "all" ? all.length : all.filter(function(n) {
        return noteCategory(n) === d[0];
      }).length;
      return '<button type="button" class="chip-box' + (noteFilter === d[0] ? " on" : "") + '" data-note-filter="' + d[0] + '">' + d[1] + "<i>" + c + "</i></button>";
    }).join("") + (fresh ? '<button type="button" class="chip-box mark-read" data-note-markread>Mark all read</button>' : "") + "</div>";
  }
  var fmenuReg = {};
  var fmenuEl = null;
  var fmenuKey = null;
  var fmenuBound = false;
  function dotsIcon(size) {
    return '<svg width="' + (size || 16) + '" height="' + (size || 16) + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
  }
  function fmenuButton(key, items, cls, inner, label) {
    fmenuReg[key] = items;
    return '<button type="button" class="' + (cls || "btn btn-ghost small") + ' more-trigger" data-fmenu="' + esc(key) + '" aria-haspopup="menu" aria-expanded="false" title="' + esc(label || "More") + '" aria-label="' + esc(label || "More actions") + '">' + (inner || dotsIcon(16)) + "</button>";
  }
  function closeFMenu() {
    if (fmenuEl) fmenuEl.remove();
    fmenuEl = null;
    fmenuKey = null;
    $all("[data-fmenu][aria-expanded=true]").forEach(function(b) {
      b.setAttribute("aria-expanded", "false");
    });
  }
  function wireFMenus(root) {
    closeFMenu();
    $all("[data-fmenu]", root).forEach(function(b) {
      b.addEventListener("click", function(e) {
        e.stopPropagation();
        if (fmenuEl && fmenuKey === b.dataset.fmenu) return closeFMenu();
        closeFMenu();
        var items = (fmenuReg[b.dataset.fmenu] || []).filter(function(it) {
          return !it.when || it.when();
        });
        if (!items.length) return;
        var m = document.createElement("div");
        m.className = "fmenu";
        m.setAttribute("role", "menu");
        m.innerHTML = items.map(function(it, i) {
          if (it.heading) return '<div class="fmenu-h">' + esc(it.heading) + "</div>";
          return '<button type="button" role="menuitem" class="fmenu-item' + (it.danger ? " danger" : "") + (it.current ? " current" : "") + '" data-i="' + i + '">' + (it.icon || "") + "<span>" + esc(it.label) + "</span>" + (it.hint ? "<small>" + esc(it.hint) + "</small>" : "") + (it.current ? "<em>✓</em>" : "") + "</button>";
        }).join("");
        document.body.appendChild(m);
        var r = b.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
        m.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + "px";
        var top = r.bottom + 4;
        if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
        m.style.top = top + "px";
        b.setAttribute("aria-expanded", "true");
        $all("[data-i]", m).forEach(function(x) {
          x.addEventListener("click", function(ev) {
            ev.stopPropagation();
            var it = items[+x.dataset.i];
            closeFMenu();
            if (it.run) it.run();
          });
        });
        fmenuEl = m;
        fmenuKey = b.dataset.fmenu;
        var first = m.querySelector(".fmenu-item");
        if (first) first.focus();
      });
    });
    if (!fmenuBound) {
      fmenuBound = true;
      document.addEventListener("click", function(e) {
        if (fmenuEl && !(e.target.closest && e.target.closest(".fmenu"))) closeFMenu();
      });
      document.addEventListener("keydown", function(e) {
        if (e.key === "Escape") closeFMenu();
      });
      window.addEventListener("resize", closeFMenu);
      window.addEventListener("scroll", closeFMenu, true);
    }
  }
  function clickOriginal(attr, id) {
    return function() {
      var el = document.querySelector("[" + attr + '="' + id + '"]');
      if (el) el.click();
    };
  }
  function adminStatus(u, info) {
    if (u.status === "pending") return { cls: "sent", label: "Pending" };
    if (u.status !== "approved") return { cls: "none", label: String(u.status || "").charAt(0).toUpperCase() + String(u.status || "").slice(1) };
    return info.files > 0 && info.last > info.lastRev ? { cls: "review", label: "Needs Review" } : { cls: "ok", label: "Approved" };
  }
  function taskProgress(u, id) {
    var t = (u.tasks || []).filter(function(x) {
      return x.id === id;
    })[0];
    var up = t && t.uploads[0];
    return up && up.progress !== null && up.progress !== void 0 ? up.progress : null;
  }
  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function ymd(ms) {
    if (!ms) return "";
    var d = new Date(ms);
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function recordList(students, notes) {
    return students.map(function(u) {
      var info = studentInfo(u, notes);
      var st = adminStatus(u, info);
      return { id: u.id, name: u.name, course: u.program, email: u.email, status: st.label, cls: st.cls, capstone: taskProgress(u, "capstone"), thesis: taskProgress(u, "thesis"), files: info.files, last: info.last, filed: new Date(u.createdAt).getTime() || 0, info };
    });
  }
  function avgOf(list, key) {
    var v = list.map(function(r) {
      return r[key];
    }).filter(function(x) {
      return x !== null;
    });
    return v.length ? Math.round(v.reduce(function(a, b) {
      return a + b;
    }, 0) / v.length) : null;
  }
  function sheetFor(name, label, list, by) {
    var avgC = avgOf(list, "capstone"), avgT = avgOf(list, "thesis");
    var nr = list.filter(function(r) {
      return r.status === "Needs Review";
    }).length;
    return {
      name,
      title: "Student Progress Record \xB7 " + label + " \xB7 " + D.fmtDate(D.todayISO()) + " \xB7 Prepared by " + by,
      columns: [{ h: "No.", w: 6, num: true }, { h: "Name", w: 28 }, { h: "Course", w: 10, center: true }, { h: "Email", w: 32 }, { h: "Status", w: 15, center: true }, { h: "Capstone %", w: 13, num: true }, { h: "Thesis %", w: 11, num: true }, { h: "Files", w: 8, num: true }, { h: "Last upload", w: 14, num: true }, { h: "Filed", w: 14, num: true }],
      rows: list.map(function(r, i) {
        return [i + 1, r.name, r.course, r.email, r.status, r.capstone, r.thesis, r.files, ymd(r.last), ymd(r.filed)];
      }),
      totals: ["", "Total: " + list.length + " student" + (list.length === 1 ? "" : "s"), "", "", nr + " needs review", avgC, avgT, list.reduce(function(n, r) {
        return n + r.files;
      }, 0), "", ""]
    };
  }
  function downloadRecords(kind, all, shown, courseLabel, by) {
    if (!window.XlsxLite) return;
    var stamp = ymd(Date.now());
    if (kind === "course") {
      var sheets = [sheetFor("All", "All courses", all, by)].concat(D.PROGRAMS.map(function(pg) {
        return sheetFor(pg, pg, all.filter(function(r) {
          return r.course === pg;
        }), by);
      }));
      return window.XlsxLite.download("student-progress-by-course-" + stamp + ".xlsx", sheets);
    }
    var list = kind === "all" ? all : shown;
    var label = kind === "all" ? "All courses" : courseLabel;
    window.XlsxLite.download("student-progress-" + (kind === "all" ? "all" : courseLabel.replace(/[^A-Za-z0-9]+/g, "-")) + "-" + stamp + ".xlsx", [sheetFor(kind === "all" ? "All" : courseLabel.slice(0, 31), label, list, by)]);
  }
  function recordsPanelHTML(recs, adminName, state) {
    var q = state.rsearch.trim().toLowerCase();
    var shown = recs.filter(function(r) {
      return (!state.rcourse || r.course === state.rcourse) && (!state.rstatus || r.status === state.rstatus) && (!q || r.name.toLowerCase().indexOf(q) !== -1 || r.email.toLowerCase().indexOf(q) !== -1 || r.course.toLowerCase().indexOf(q) !== -1);
    });
    var key = state.rsort, dir = state.rdir;
    shown = shown.slice().sort(function(a, b) {
      var x = a[key], y = b[key];
      if (typeof x === "string") return x.localeCompare(y) * dir;
      return ((x === null ? -1 : x) - (y === null ? -1 : y)) * dir;
    });
    var chips = '<div class="chip-row"><button type="button" class="chip-box' + (state.rcourse ? "" : " on") + '" data-rec-course="">All<i>' + recs.length + "</i></button>" + D.PROGRAMS.map(function(pg) {
      return '<button type="button" class="chip-box' + (state.rcourse === pg ? " on" : "") + '" data-rec-course="' + esc(pg) + '">' + esc(pg) + "<i>" + recs.filter(function(r) {
        return r.course === pg;
      }).length + "</i></button>";
    }).join("") + '<span class="chip-spacer"></span><select class="course-select" id="recStatus" aria-label="Filter by status">' + [["", "Status: All"], ["Approved", "Status: Approved"], ["Pending", "Status: Pending"], ["Needs Review", "Status: Needs Review"]].map(function(o) {
      return '<option value="' + o[0] + '"' + (state.rstatus === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
    }).join("") + '</select><input class="input search-inline" id="recSearch" placeholder="Search name, email\u2026" value="' + esc(state.rsearch) + '"></div>';
    var cols = [["#", null], ["Name", "name"], ["Course", "course"], ["Email", "email"], ["Status", "status"], ["Capstone", "capstone"], ["Thesis", "thesis"], ["Files", "files"], ["Last upload", "last"], ["Filed", "filed"]];
    var head = "<tr>" + cols.map(function(c) {
      return c[1] ? '<th><button type="button" class="rec-sort" data-rec-sort="' + c[1] + '">' + c[0] + (key === c[1] ? (dir > 0 ? " \u25B4" : " \u25BE") : "") + "</button></th>" : '<th class="rn">' + c[0] + "</th>";
    }).join("") + "</tr>";
    function bar(v) {
      return v === null ? '<span class="auto-note">\u2014</span>' : '<span class="pc"><span class="pg-track"><i class="pg-fill ' + (v >= 100 ? "full" : "mid") + '" style="width:' + v + '%"></i></span>' + v + "%</span>";
    }
    var rows = shown.slice(0, state.rlimit).map(function(r, i) {
      return '<tr><td class="rn">' + (i + 1) + '</td><td><button type="button" class="acct-link" data-acct="' + r.id + '"><b>' + esc(r.name) + "</b></button></td><td>" + esc(r.course) + "</td><td>" + esc(r.email) + '</td><td><span class="st-chip ' + r.cls + '">' + esc(r.status) + "</span></td><td>" + bar(r.capstone) + "</td><td>" + bar(r.thesis) + "</td><td>" + r.files + "</td><td>" + (r.last ? D.fmtDate(new Date(r.last).toISOString()) : "\u2014") + "</td><td>" + (r.filed ? D.fmtDate(new Date(r.filed).toISOString()) : "\u2014") + "</td></tr>";
    }).join("");
    var avgC = avgOf(shown, "capstone"), avgT = avgOf(shown, "thesis");
    var nr = shown.filter(function(r) {
      return r.status === "Needs Review";
    }).length;
    var foot = '<tr class="rec-total"><td class="rn"></td><td colspan="4">Total: ' + shown.length + " student" + (shown.length === 1 ? "" : "s") + (nr ? " \xB7 " + nr + " need review" : "") + "</td><td>" + (avgC === null ? "\u2014" : "Avg " + avgC + "%") + "</td><td>" + (avgT === null ? "\u2014" : "Avg " + avgT + "%") + "</td><td>" + shown.reduce(function(n, r) {
      return n + r.files;
    }, 0) + '</td><td colspan="2"></td></tr>';
    var courseLabel = state.rcourse || "All courses";
    var by = adminName;
    var dl = fmenuButton("rec-dl", [
      { label: "Download filtered (.xlsx)", hint: courseLabel + " \xB7 " + shown.length + " row" + (shown.length === 1 ? "" : "s"), icon: I.download(14), run: function() {
        downloadRecords("filtered", recs, shown, courseLabel, by);
      } },
      { label: "Download all courses (.xlsx)", hint: recs.length + " row" + (recs.length === 1 ? "" : "s"), icon: I.download(14), run: function() {
        downloadRecords("all", recs, shown, courseLabel, by);
      } },
      { label: "One sheet per course (.xlsx)", hint: D.PROGRAMS.length + 1 + " tabs", icon: I.download(14), run: function() {
        downloadRecords("course", recs, shown, courseLabel, by);
      } }
    ], "btn btn-primary small", I.download(13) + ' <span class="btn-label">Download</span>', "Download records");
    return panelHTML({
      icon: "graduationCap",
      title: "Student Records",
      flush: true,
      extraHTML: dl + pillHTML(shown.length + " shown", "gray"),
      bodyHTML: chips + '<div class="rec-wrap"><table class="rec-grid"><thead>' + head + "</thead><tbody>" + (rows || '<tr><td colspan="10" class="auto-note" style="padding:16px;text-align:center;">No students match.</td></tr>') + "</tbody><tfoot>" + foot + "</tfoot></table></div>" + (shown.length > state.rlimit ? '<button type="button" class="more-btn" data-rec-more>Show more (' + (shown.length - state.rlimit) + " remaining)</button>" : "")
    });
  }
  function stuMenuItems(u, render) {
    var small = function() {
      return window.innerWidth < 700;
    };
    var items = [{ heading: "Change course", when: small }];
    D.PROGRAMS.forEach(function(pg) {
      items.push({ label: pg, current: u.program === pg, when: small, run: function() {
        if (pg !== u.program) runAction(D.setUserProgram(u.id, pg), render);
      } });
    });
    items.push({ label: "Delete student", icon: I.trash(14), danger: true, run: clickOriginal("data-delete-student", u.id) });
    return items;
  }
  function studentInfo(u, notes) {
    var files = 0, last = 0, mains = [], minProg = 101, lastRev = 0;
    u.tasks.forEach(function(t) {
      t.uploads.forEach(function(up) {
        files++;
        var d = new Date(up.date).getTime();
        if (d > last) last = d;
      });
      if (!t.imageOnly) {
        var up = t.uploads[0];
        var v = up ? up.progress === null ? 0 : up.progress : null;
        mains.push(v);
        if ((v === null ? 0 : v) < minProg) minProg = v === null ? 0 : v;
      }
    });
    notes.forEach(function(n) {
      if (n.kind === "revision" && n.studentId === u.id) {
        var d = new Date(n.date).getTime();
        if (d > lastRev) lastRev = d;
      }
    });
    var complete = mains.length > 0 && mains.every(function(v) {
      return v !== null && v >= 100;
    });
    var st = files === 0 ? ["none", "No uploads"] : complete ? ["ok", "Complete"] : last > lastRev ? ["review", "Needs review"] : ["sent", "Revision sent"];
    return {
      files,
      last,
      lastRev,
      minProg: minProg > 100 ? 0 : minProg,
      cls: st[0],
      label: st[1],
      needs: st[0] === "review",
      lastText: files ? "Last upload " + timeAgo(new Date(last).toISOString()) : "Joined " + D.fmtDate(u.createdAt)
    };
  }
  function progBarHTML(t) {
    var up = t.uploads[0];
    var v = up && up.progress !== null && up.progress !== void 0 ? up.progress : null;
    return '<span class="pg-line"><span class="pg-name">' + esc(t.title.split(" ")[0]) + '</span><span class="pg-track"><i class="pg-fill ' + (v === null ? "" : v >= 100 ? "full" : "mid") + '" style="width:' + (v === null ? 0 : v) + '%"></i></span><b>' + (v === null ? "—" : v + "%") + "</b></span>";
  }
  function requestsPanelHTML(requests, teachers) {
    var list = requests.slice().sort(function(a, b) {
      return new Date(b.created_at) - new Date(a.created_at);
    });
    var pendingList = list.filter(function(r) {
      return r.status === "pending";
    });
    var recent = list.filter(function(r) {
      return r.status !== "pending";
    }).sort(function(a, b) {
      return new Date(b.decided_at || b.created_at) - new Date(a.decided_at || a.created_at);
    }).slice(0, 5);
    function row(r) {
      var t = (teachers || []).filter(function(x) {
        return x.id === r.teacher_id;
      })[0];
      return ['<button type="button" class="acct-link" data-review-req="' + esc(r.id) + '" title="Tap to review"><b>' + esc(r.full_name) + '</b><span class="auto-note" style="display:block;">' + esc(r.username) + " \xB7 " + esc(r.course) + (t ? " \xB7 to " + esc(t.name) : "") + "</span></button>", esc(D.fmtDateTime(r.decided_at && r.status !== "pending" ? r.decided_at : r.created_at)), r.status === "pending" ? pillHTML("Pending", "yellow") : r.status === "accepted" ? pillHTML("Accepted", "green") : pillHTML("Declined", "gray")];
    }
    return panelHTML({
      icon: "shieldCheck",
      iconAccent: "red",
      title: "Password Requests",
      flush: true,
      extraHTML: '<button type="button" class="btn btn-ghost small" data-recent-decisions>Recent Decisions</button>' + (pendingList.length ? pillHTML(pendingList.length + " pending", "yellow") : ""),
      bodyHTML: zebraTableHTML(["Student", "Sent", "Status"], pendingList.map(row), "shieldCheck", "No pending requests.")
    });
  }
  function accountName(req) {
    var u = D.getDB().users.filter(function(x) {
      return x.id === req.user_id;
    })[0];
    return u && u.name || req.full_name;
  }
  function openRequestReview(req, render) {
    var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.shieldCheck(17) + ' Password change request</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body"><div id="rvMsg"></div><dl class="acct-list"><dt>Name</dt><dd>' + esc(accountName(req)) + "</dd><dt>Email</dt><dd>" + esc(req.email) + "</dd><dt>Date sent</dt><dd>" + esc(D.fmtDateTime(req.created_at)) + "</dd><dt>New password</dt><dd>Hidden for security. It is applied when you accept.</dd></dl>" + [["rvId", "Student ID", req.student_no], ["rvName", "Full name", req.full_name], ["rvCourse", "Course", req.course]].map(function(r) {
      return '<label class="consent-check req-check"><input type="checkbox" id="' + r[0] + '"' + (req.status !== "pending" ? " disabled" : "") + '><span><b>' + esc(r[1]) + ":</b> " + esc(r[2]) + '</span></label>';
    }).join("") + (req.status === "pending" ? "" : '<div class="auto-note" style="margin-top:8px;">This request was ' + esc(req.status) + (req.decided_by_name ? " by " + esc(req.decided_by_name) : "") + ".</div>") + '</div><div class="modal-foot acct-foot">' + (req.status === "pending" ? '<button type="button" class="btn btn-red small" id="rvAccept" disabled>Accept to change password</button><button type="button" class="btn btn-danger small" id="rvDecline">Decline</button>' : "") + '<button type="button" class="btn btn-ghost small" data-close>Close</button></div></div></div>');
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    if (req.status !== "pending") return;
    var boxes = ["rvId", "rvName", "rvCourse"].map(function(id) {
      return m.$("#" + id);
    });
    var accept = m.$("#rvAccept");
    function count() {
      return boxes.filter(function(b) {
        return b.checked;
      }).length;
    }
    boxes.forEach(function(b) {
      b.addEventListener("change", function() {
        accept.disabled = count() < 2;
      });
    });
    function finish(res, what) {
      m.close();
      if (!res.ok) return window.alert(res.message);
      var note = what === "accept" ? res.emailed ? "Password changed. A confirmation email was sent to " + res.email + "." : "Password changed. The confirmation email could not be sent (email function not set up), so please tell the student to log in with the new password." : "Request declined.";
      var done = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.circleCheck(17) + ' Done</h3></div><div class="modal-body form-body"><div class="msg success">' + esc(note) + '</div></div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>');
      done.$("[data-close]").addEventListener("click", done.close);
      render();
    }
    function run(n) {
      accept.disabled = true;
      D.decidePasswordRequest(req.id, true, n).then(function(res) {
        finish(res, "accept");
      });
    }
    accept.addEventListener("click", function() {
      var n = count();
      if (n >= 3) return run(n);
      var c = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.alertTriangle(17) + ' Are you sure?</h3></div><div class="modal-body form-body"><p style="margin:0;">Only ' + n + " of 3 details match. Are you sure do you want to accept and change this password?</p></div>" + '<div class="modal-foot split"><button type="button" class="btn btn-ghost small" data-no>No</button><button type="button" class="btn btn-red small" data-yes>Yes</button></div></div></div>');
      c.$("[data-no]").addEventListener("click", c.close);
      c.$("[data-yes]").addEventListener("click", function() {
        c.close();
        run(n);
      });
    });
    m.$("#rvDecline").addEventListener("click", function() {
      m.$("#rvDecline").disabled = true;
      D.decidePasswordRequest(req.id, false, count()).then(function(res) {
        finish(res, "decline");
      });
    });
  }
  function revCategory(n, studentMode) {
    if (studentMode) return n.actorRole === "superadmin" ? "Admin" : "Teacher";
    var u = D.getDB().users.filter(function(x) {
      return x.id === n.studentId;
    })[0];
    return u && u.program || "";
  }
  function revChipsHTML(all, studentMode) {
    var defs = studentMode ? ["Teacher", "Admin"] : D.PROGRAMS;
    return '<div class="chip-row"><button type="button" class="chip-box' + (revFilter === "all" ? " on" : "") + '" data-rev-filter="all">All<i>' + all.length + "</i></button>" + defs.map(function(d) {
      var c = all.filter(function(n) {
        return revCategory(n, studentMode) === d;
      }).length;
      return '<button type="button" class="chip-box' + (revFilter === d ? " on" : "") + '" data-rev-filter="' + d + '">' + d + "<i>" + c + "</i></button>";
    }).join("") + "</div>";
  }
  function notificationsTabHTML(notes, requests, teachers) {
    var studentMode = requests === void 0;
    var left = notes.filter(function(n) {
      return n.panel === "notification";
    });
    var right = notes.filter(function(n) {
      return n.panel === "revision";
    });
    var shown = noteFilter === "all" ? left : left.filter(function(n) {
      return noteCategory(n) === noteFilter;
    });
    var rightShown = revFilter === "all" ? right : right.filter(function(n) {
      return revCategory(n, studentMode) === revFilter;
    });
    var fresh = left.filter(isUnread).length;
    return (requests ? '<div id="pwReqPanel" style="margin-bottom:14px;">' + requestsPanelHTML(requests, teachers) + "</div>" : "") + '<div class="notif-split">' + panelHTML({
      icon: "bell",
      iconAccent: "yellow",
      title: "Notification",
      flush: true,
      extraHTML: '<span class="note-tools">' + noteToolsHTML("notification", shown) + "</span>" + (left.length ? pillHTML(fresh ? fresh + " new" : left.length, fresh ? "yellow" : "gray") : ""),
      bodyHTML: (left.length ? noteChipsHTML(left, fresh) : "") + zebraTableHTML(["Event", "When", ""], noticeRowsHTML(shown), "bell", left.length ? "Nothing in this filter." : "No notifications yet.") + (left.length ? '<div class="note-foot">Read notices older than 30 days are cleared automatically.</div>' : "")
    }) + panelHTML({
      icon: "messageSquare",
      iconAccent: "red",
      title: "Revision Notice",
      flush: true,
      extraHTML: '<span class="note-tools">' + noteToolsHTML("revision", rightShown) + "</span>" + (right.length ? pillHTML(right.length, "gray") : ""),
      bodyHTML: (right.length ? revChipsHTML(right, studentMode) : "") + zebraTableHTML(["Event", "When", ""], noticeRowsHTML(rightShown), "messageSquare", right.length ? "Nothing in this filter." : "No revision notices yet.")
    }) + "</div>";
  }
  function extOfName(name) {
    return (String(name || "").split(".").pop() || "").toLowerCase();
  }
  function downloadFile(fileId, name) {
    D.getFileUrl(fileId, name || "file").then(function(url) {
      if (url) window.location.href = url;
      else window.alert("Couldn't download that file. It may have been removed, or you may not have access to it.");
    });
  }
  function openViewer(hit) {
    if (!window.Viewer) {
      downloadFile(hit.upload.id, hit.upload.name);
      return;
    }
    window.Viewer.open({
      title: hit.upload.name,
      ext: extOfName(hit.upload.name),
      getUrl: function() {
        return D.getFileUrl(hit.upload.id);
      },
      onDownload: function() {
        downloadFile(hit.upload.id, hit.upload.name);
      }
    });
  }
  function openFilePopup(hit, me, render) {
    var up = hit.upload, isImage = up.kind === "image";
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + kindIcon(up.kind, 17) + ' File</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body"><div class="pop-line"><span class="pop-key">File name:</span> <b class="pop-val">' + esc(up.name) + '</b></div><div class="pop-line"><span class="pop-key">Name:</span> <b class="pop-val">' + esc(hit.owner.name) + '</b> <span class="auto-note">' + esc(hit.task.title) + '</span></div><div class="pop-grid"><button type="button" class="btn btn-red small pop-wide" data-pop="view">' + I.eye(13) + ' View file</button><button type="button" class="btn btn-ghost small" data-pop="download">' + I.download(13) + " Download</button>" + (extOfName(up.name) === "pdf" ? '<button type="button" class="btn btn-ghost small" data-pop="newtab">' + I.eye(13) + " Open in new tab</button>" : "") + (me.role === "user" ? isImage ? "" : '<button type="button" class="btn btn-ghost small" data-pop="review">' + I.search(13) + " Document review</button>" : '<button type="button" class="btn btn-ghost small" data-pop="approve">' + I.circleCheck(13) + ' Approve</button><button type="button" class="btn btn-ghost small" data-pop="reject">' + I.x(13) + " Not approve</button>") + '' + (me.role === "user" ? "" : '<button type="button" class="btn btn-ghost small" data-pop="revise">' + I.send(13) + ' Revision notice</button><button type="button" class="btn btn-danger small" data-pop="delete">' + I.trash(13) + " Delete</button>") + "</div>" + (isImage && me.role === "user" ? "" : '<div class="pop-progress">' + (isImage ? '<div class="pop-decision">' + (up.progress === 100 ? "Approved \u2014 100%" : up.progress === 0 ? "Not approved \u2014 0%" : "Not reviewed yet") + "</div>" : progressHTML(up.progress) + (up.progress === 100 ? '<div class="pop-decision ok">' + I.circleCheck(14) + " Approved</div>" : up.progress === 0 && me.role !== "user" ? '<div class="pop-decision no">' + I.x(14) + " Not approved</div>" : "")) + "</div>") + '<div class="pop-line" style="margin-top:12px;"><span class="pop-key">Date:</span> <b class="pop-val">' + esc(D.fmtDateTime(up.date)) + '</b></div></div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>'
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    m.el.addEventListener("click", function(e) {
      if (e.target === m.el) m.close();
    });
    $all("[data-pop]", m.el).forEach(function(b) {
      b.addEventListener("click", function() {
        var what = b.dataset.pop;
        if (what === "view") openViewer(hit);
        else if (what === "download") downloadFile(up.id, up.name);
        else if (what === "newtab") {
          var tab = window.open("", "_blank");
          D.getFileUrl(up.id).then(function(url) {
            if (url && tab) tab.location.href = url;
            else {
              if (tab) tab.close();
              window.alert("Couldn't open that file. It may have been removed, or you may not have access to it.");
            }
          });
        } else if (what === "approve" || what === "reject") {
          b.disabled = true;
          D.setFileScore(up.id, what === "approve" ? 100 : 0).then(function(r) {
            if (r && r.ok === false) {
              b.disabled = false;
              alert(r.error || r.message || "Couldn't save the decision.");
              return;
            }
            m.close();
            if (what === "reject") openComposeModal({ me, mode: "revision", studentId: hit.owner.id, fileId: up.id, fileName: up.name }, render);
            else render();
          });
        } else if (what === "review") openReviewModal(hit, me.role === "user" && me.id !== hit.owner.id ? { progressOnly: true } : void 0);
        else if (what === "revise") {
          m.close();
          openComposeModal({ me, mode: "revision", studentId: hit.owner.id, fileId: up.id, fileName: up.name }, render);
        } else if (what === "delete") {
          m.close();
          openComposeModal({ me, mode: "delete", studentId: hit.owner.id, fileId: up.id, fileName: up.name }, render);
        }
      });
    });
  }
  function buildPdf(blocks) {
    var pages = [[]], y = 730, WIDTH = 468;
    function latin(t) {
      return String(t).replace(/[^ -ÿ]/g, "?");
    }
    function esc2(t) {
      return latin(t).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    }
    blocks.forEach(function(b) {
      var size = b.size || 12, maxChars = Math.max(10, Math.floor(WIDTH / (size * (b.bold ? 0.56 : 0.52))));
      var words = latin(b.text).split(" "), line = "", lines = [];
      words.forEach(function(w) {
        if ((line + " " + w).trim().length > maxChars) {
          lines.push(line);
          line = w;
        } else line = (line + " " + w).trim();
      });
      lines.push(line);
      lines.forEach(function(ln) {
        if (y - size < 72) {
          pages.push([]);
          y = 730;
        }
        var x = 72;
        if (b.center) x = Math.max(72, 306 - ln.length * size * (b.bold ? 0.56 : 0.52) / 2);
        pages[pages.length - 1].push("BT /" + (b.bold ? "F2" : "F1") + " " + size + " Tf " + Math.round(x) + " " + Math.round(y) + " Td (" + esc2(ln) + ") Tj ET");
        y -= size * 1.55;
      });
      y -= b.after || 0;
    });
    var objs = [];
    objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    var kids = [];
    pages.forEach(function(_, i) {
      kids.push(5 + i * 2 + " 0 R");
    });
    objs[2] = "<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>";
    objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
    objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
    pages.forEach(function(cmds, i) {
      var stream = cmds.join("\n");
      objs[5 + i * 2] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents " + (6 + i * 2) + " 0 R >>";
      objs[6 + i * 2] = "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream";
    });
    var out = "%PDF-1.4\n", offsets = [];
    for (var n = 1; n < objs.length; n++) {
      offsets[n] = out.length;
      out += n + " 0 obj\n" + objs[n] + "\nendobj\n";
    }
    var xref = out.length;
    out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
    for (var k = 1; k < objs.length; k++) out += ("0000000000" + offsets[k]).slice(-10) + " 00000 n \n";
    out += "trailer\n<< /Size " + objs.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF";
    var bytes = new Uint8Array(out.length);
    for (var c = 0; c < out.length; c++) bytes[c] = out.charCodeAt(c) & 255;
    return new Blob([bytes], { type: "application/pdf" });
  }
  function clearanceBlocks(names, program, what, signer) {
    var blocks = [
      { text: "RELEASE CLEARANCE", size: 16, bold: true, center: true, after: 14 },
      { text: "The following " + program + " students have been cleared for their " + (what || "Capstone / Research Hardbound"), size: 12, after: 10 }
    ];
    names.forEach(function(n, i) {
      blocks.push({ text: i + 1 + ". " + n, size: 12 });
    });
    blocks.push({ text: "", size: 12, after: 24 });
    blocks.push({ text: signer || "Cecilia Q. Nacpil", size: 12, bold: true });
    blocks.push({ text: "Head, Library Services", size: 12 });
    return blocks;
  }
  function openDeleteConfirm(opts) {
    var secs = 5, timer = null;
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.alertTriangle(17) + " Delete " + esc(opts.kind) + '</h3></div><div class="modal-body form-body"><p style="margin:0 0 10px;font-weight:600;color:var(--ink);">Are you sure this ' + esc(opts.kind) + " will be permanently deleted on this program" + (opts.kind === "Student" ? " and works" : "") + '?</p><div class="del-name">' + esc(opts.name) + '</div><div class="auto-note" id="delWait">You can click Yes in 5 seconds.</div><div class="upload-error" id="delError" style="display:none;margin-top:8px;"></div></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" id="delNo">Cancel</button><button type="button" class="btn btn-danger small" id="delYes" disabled>' + I.trash(13) + " Yes (5)</button></div></div></div>"
    );
    function closeAll() {
      if (timer) clearInterval(timer);
      m.close();
    }
    var yes = m.$("#delYes");
    m.$("#delNo").addEventListener("click", closeAll);
    timer = setInterval(function() {
      secs--;
      if (secs > 0) {
        yes.innerHTML = I.trash(13) + " Yes (" + secs + ")";
        return;
      }
      clearInterval(timer);
      timer = null;
      yes.disabled = false;
      yes.innerHTML = I.trash(13) + " Yes, delete";
      m.$("#delWait").textContent = "This cannot be undone.";
    }, 1e3);
    yes.addEventListener("click", function() {
      yes.disabled = true;
      yes.innerHTML = '<span class="btn-spinner"></span> Deleting\u2026';
      opts.onYes().then(function(res) {
        if (!res.ok) {
          yes.disabled = false;
          yes.innerHTML = I.trash(13) + " Yes, delete";
          var e = m.$("#delError");
          e.style.display = "block";
          e.textContent = res.message;
          return;
        }
        closeAll();
        if (opts.after) opts.after();
      });
    });
  }
  function modalFootBtns(m, sel, fn) {
    m.$(sel).addEventListener("click", fn);
  }
  function openPasswordFlow(person, kindLabel) {
    var secs = 5, timer = null;
    var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.alertTriangle(17) + ' Change password</h3></div><div class="modal-body form-body"><p style="margin:0 0 10px;font-weight:600;color:var(--ink);">Are you sure do you want to change this password?</p><div class="del-name">' + esc(person.name) + '</div><div class="auto-note" id="pwWait">You can click Yes in 5 seconds.</div></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" id="pwNo">Close</button><button type="button" class="btn btn-red small" id="pwYes" disabled>Yes (5)</button></div></div></div>');
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
    }
    m.$("#pwNo").addEventListener("click", function() {
      stop();
      m.close();
    });
    var yes = m.$("#pwYes");
    timer = setInterval(function() {
      secs--;
      if (secs > 0) {
        yes.textContent = "Yes (" + secs + ")";
        return;
      }
      stop();
      yes.disabled = false;
      yes.textContent = "Yes";
      m.$("#pwWait").textContent = "You can continue now.";
    }, 1e3);
    yes.addEventListener("click", function() {
      m.close();
      openPasswordForm(person);
    });
  }
  function openPasswordForm(person) {
    var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.shieldCheck(17) + ' New password</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><form id="cpForm"><div class="modal-body form-body"><div class="auto-note" style="margin-bottom:8px;">' + esc(person.name) + '</div><div id="cpMsg"></div>' + passwordFieldHTML("cpNew", "New password", "Create a password") + passwordFieldHTML("cpNew2", "Re-enter password", "Type it again") + captchaHTML("cpCaptcha") + '<div class="consent-box"><label class="consent-check"><input type="checkbox" id="cpPolicy"><span>I agree to the <button type="button" class="link-btn" id="cpPolicyLink">Privacy &amp; Policy</button></span></label></div></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" data-close>Close</button><button type="submit" class="btn btn-red small" id="cpSave">Change password</button></div></form></div></div>');
    wirePasswordToggles(m.el);
    wireCaptcha(m.el, "cpCaptcha", true);
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    m.$("#cpPolicyLink").addEventListener("click", function() {
      openModal(policyModalHTML().replace('id="policyOverlay"', "")).$("#policyCloseBtn");
      var ov = document.querySelectorAll(".modal-overlay");
      var last = ov[ov.length - 1];
      $all("#policyCloseX,#policyCloseBtn", last).forEach(function(b) {
        b.addEventListener("click", function() {
          last.remove();
        });
      });
    });
    function say(text) {
      m.$("#cpMsg").innerHTML = '<div class="msg error">' + esc(text) + "</div>";
    }
    m.$("#cpForm").addEventListener("submit", function(e) {
      e.preventDefault();
      var a = m.$("#cpNew").value, b = m.$("#cpNew2").value, cap = captchas.cpCaptcha;
      if (a !== b) return say("The two passwords don't match.");
      if (!m.$("#cpPolicy").checked) return say("Please agree to the Privacy & Policy first.");
      if (!cap.valid()) {
        cap.renew();
        return say("The captcha characters did not match. Try the new ones.");
      }
      var btn = m.$("#cpSave");
      btn.disabled = true;
      D.adminSetPassword(person.id, a).then(function(res) {
        if (!res.ok) {
          btn.disabled = false;
          cap.renew();
          return say(res.message);
        }
        m.close();
        var ok = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.circleCheck(17) + ' Password changed</h3></div><div class="modal-body form-body"><div class="msg success">The password of ' + esc(person.name) + ' was changed. They were logged out and must use the new password.</div></div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>');
        ok.$("[data-close]").addEventListener("click", ok.close);
      });
    });
  }
  function openAccountModal(person, render) {
    var isTeacher = person.role === "admin";
    var rows = isTeacher ? [["Teacher name", person.name], ["Username", usernameOf(person)], ["Status", person.status.charAt(0).toUpperCase() + person.status.slice(1)], ["Date Created", D.fmtDate(person.createdAt)]] : [["Student name", person.name], ["Username", person.email.split("@")[0]], ["Course", person.program], ["Group", (person.group || []).join(", ") || "None added"], ["Date created", D.fmtDate(person.createdAt)]];
    var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.circleUser(17) + (isTeacher ? " Teacher account" : " Student account") + '</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body"><dl class="acct-list">' + rows.map(function(r) {
      return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>";
    }).join("") + '</dl></div><div class="modal-foot acct-foot"><button type="button" class="btn btn-danger small" data-del>' + I.trash(13) + ' Delete</button><button type="button" class="btn btn-red small" data-pw>Change password</button><button type="button" class="btn btn-ghost small" data-close>Close</button></div></div></div>');
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    m.$("[data-del]").addEventListener("click", function() {
      m.close();
      openDeleteConfirm({ kind: isTeacher ? "Teacher" : "Student", name: person.name, onYes: function() {
        return isTeacher ? D.deleteTeacher(person.id) : D.deleteStudent(person.id);
      }, after: render });
    });
    m.$("[data-pw]").addEventListener("click", function() {
      m.close();
      openPasswordFlow(person);
    });
  }
  function openDeletedModal() {
    var list = D.getDeleted();
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.trash(17) + ' Recently Deleted</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body">' + (list.length ? '<div class="del-list">' + list.map(function(r) {
        return '<div class="del-item"><div><b>' + esc(r.person_name) + "</b> " + pillHTML(r.kind === "teacher" ? "Teacher" : "Student", "gray") + (r.program ? ' <span class="auto-note">(' + esc(r.program) + ")</span>" : "") + '<div class="auto-note">' + esc(r.username || "") + (r.kind === "student" ? " \xB7 " + r.files_removed + " file" + (r.files_removed === 1 ? "" : "s") + " removed" : "") + '</div></div><div class="auto-note" style="text-align:right;">Deleted by ' + esc(r.deleted_by_name || "\u2014") + "<br>" + D.fmtDateTime(r.deleted_at) + "</div></div>";
      }).join("") + "</div>" : '<div class="auto-note" style="padding:8px 0;">Nothing has been deleted yet.</div>') + '</div><div class="modal-foot"><button type="button" class="btn btn-ghost small" data-close>Close</button></div></div></div>'
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
  }
  function openClearanceModal(me, render) {
    var students = D.getDB().users.filter(function(u) {
      return u.role === "user" && u.status === "approved";
    }).sort(function(a, b) {
      return a.name.localeCompare(b.name);
    });
    var manual = [];
    var clrProgram = "BSIT", clrWhat = "Capstone / Research Hardbound", clrSigner = "Cecilia Q. Nacpil";
    var m = openModal(
      '<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.circleCheck(17) + ' Release Clearance</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body form-body clr-body"><div class="field-label" style="margin-bottom:6px;">Select the students to clear:</div><div class="clr-list">' + (students.length ? students.map(function(u) {
        return '<label><input type="checkbox" class="clr-pick" data-program="' + esc(u.program) + '" value="' + esc(u.id) + '"> <span>' + esc(u.name) + ' <span class="auto-note">(' + esc(u.program) + ")</span></span></label>";
      }).join("") : '<div class="auto-note" style="padding:8px 0;">No approved students yet.</div>') + '</div><div class="field-label" style="margin:12px 0 6px;">Or type names yourself:</div><div id="clrManual"></div><button type="button" class="btn btn-ghost small" id="clrAdd">' + I.plus(13) + ' Add another student</button><div class="clr-letter" id="clrLetter"></div><div class="upload-error" id="clrError" style="display:none;"></div></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" data-close>Close</button><button type="button" class="btn btn-ghost small" id="clrDownload">' + I.download(13) + ' Download</button><button type="button" class="btn btn-red small" id="clrDone">' + I.circleCheck(13) + " Done</button></div></div></div>"
    );
    $all("[data-close]", m.el).forEach(function(b) {
      b.addEventListener("click", m.close);
    });
    var err = m.$("#clrError");
    function showErr(t) {
      err.style.display = "block";
      err.textContent = t;
    }
    function picked() {
      return $all(".clr-pick", m.el).filter(function(c) {
        return c.checked;
      }).map(function(c) {
        return students.filter(function(u) {
          return u.id === c.value;
        })[0];
      }).filter(Boolean);
    }
    function typedNames() {
      return manual.map(function(n) {
        return n.replace(/\s+/g, " ").trim();
      }).filter(Boolean);
    }
    function allNames() {
      return picked().map(function(u) {
        return u.name;
      }).concat(typedNames());
    }
    function paint() {
      var names = allNames();
      var sel = '<select class="input clr-prog" id="clrProgram" aria-label="Course">' + D.PROGRAMS.map(function(pg) {
        return '<option value="' + pg + '"' + (pg === clrProgram ? " selected" : "") + ">" + pg + "</option>";
      }).join("") + "</select>";
      m.$("#clrLetter").innerHTML = "<div>The following " + sel + " students have been cleared for their <input class=\"input clr-what\" id=\"clrWhat\" maxlength=\"60\" aria-label=\"Requirement\" value=\"" + esc(clrWhat) + "\"></div>" + (names.length ? "<ol>" + names.map(function(n) {
        return "<li>" + esc(n) + "</li>";
      }).join("") + '</ol><div class="clr-sign"><input class="input clr-signer" id="clrSigner" maxlength="60" aria-label="Signatory name" value="' + esc(clrSigner) + '">Head, Library Services</div>' : '<div class="auto-note" style="margin-top:8px;">Pick the course, tick students above or type names, and the clearance letter appears here.</div>');
      m.$("#clrWhat").addEventListener("input", function(e) {
        clrWhat = e.target.value;
      });
      var sg = m.$("#clrSigner");
      if (sg) sg.addEventListener("input", function(e) {
        clrSigner = e.target.value;
      });
      m.$("#clrProgram").addEventListener("change", function(e) {
        clrProgram = e.target.value;
        applyProgramFilter();
        paintManual();
        paint();
      });
    }
    function applyProgramFilter() {
      $all(".clr-pick", m.el).forEach(function(c) {
        var show = c.dataset.program === clrProgram;
        if (!show) c.checked = false;
        c.parentNode.style.display = show ? "" : "none";
      });
      var any = $all(".clr-pick", m.el).some(function(c) {
        return c.dataset.program === clrProgram;
      });
      var note = m.$("#clrNone");
      if (!note) {
        note = document.createElement("div");
        note.id = "clrNone";
        note.className = "auto-note";
        note.style.padding = "8px 0";
        note.textContent = "No approved students in this course yet. You can type names below.";
        m.$(".clr-list").appendChild(note);
      }
      note.style.display = any ? "none" : "";
    }
    function paintManual() {
      m.$("#clrManual").innerHTML = manual.map(function(n, i) {
        return '<div class="clr-manual-row"><span class="auto-note">' + (picked().length + i + 1) + '.</span><input class="input" data-mi="' + i + '" placeholder="Type student name" maxlength="60" value="' + esc(n) + '"><button type="button" class="btn btn-ghost small" data-mrm="' + i + '" aria-label="Remove student" title="Remove student">' + I.minus(13) + "</button></div>";
      }).join("");
      $all("[data-mi]", m.el).forEach(function(inp) {
        inp.addEventListener("input", function() {
          manual[+inp.dataset.mi] = inp.value;
          err.style.display = "none";
          paint();
        });
      });
      $all("[data-mrm]", m.el).forEach(function(b) {
        b.addEventListener("click", function() {
          manual.splice(+b.dataset.mrm, 1);
          paintManual();
          paint();
        });
      });
    }
    $all(".clr-pick", m.el).forEach(function(c) {
      c.addEventListener("change", function() {
        err.style.display = "none";
        paintManual();
        paint();
      });
    });
    m.$("#clrAdd").addEventListener("click", function() {
      if (manual.length >= 50) return showErr("That is the most names for one letter.");
      manual.push("");
      paintManual();
      paint();
      var rows = $all("[data-mi]", m.el);
      if (rows.length) rows[rows.length - 1].focus();
    });
    function checkTyped() {
      var typed = typedNames();
      for (var i = 0; i < typed.length; i++) {
        var v = D.validateName(typed[i]);
        if (!v.ok) {
          showErr("\u201C" + typed[i] + "\u201D: " + v.message);
          return false;
        }
        if (D.textProblem(typed[i])) {
          showErr("\u201C" + typed[i] + "\u201D isn't allowed. Please change it.");
          return false;
        }
      }
      return true;
    }
    applyProgramFilter();
    paintManual();
    paint();
    m.$("#clrDownload").addEventListener("click", function() {
      var names = allNames();
      if (!names.length) return showErr("Choose or type at least one student first.");
      if (!checkTyped()) return;
      var blob = buildPdf(clearanceBlocks(names, clrProgram, clrWhat.trim(), clrSigner.trim()));
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url;
      a.download = "Release-Clearance-" + (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) + ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function() {
        URL.revokeObjectURL(url);
      }, 4e3);
    });
    m.$("#clrDone").addEventListener("click", function() {
      var list = picked(), typed = typedNames();
      if (!list.length && !typed.length) return showErr("Choose or type at least one student first.");
      if (!checkTyped()) return;
      var note = typed.length ? " " + typed.length + " typed name" + (typed.length === 1 ? " has" : "s have") + " no account, so no message was sent for " + (typed.length === 1 ? "it." : "them.") : "";
      if (!list.length) {
        m.close();
        window.alert("Done." + note);
        return;
      }
      var btn = m.$("#clrDone");
      btn.disabled = true;
      D.releaseClearance(list.map(function(u) {
        return u.id;
      })).then(function(res) {
        if (!res.ok) {
          btn.disabled = false;
          return showErr(res.message);
        }
        m.close();
        window.alert("Done. " + res.count + " student" + (res.count === 1 ? " was" : "s were") + " told their clearance was accepted." + note);
        render();
      });
    });
  }
  function wireCommon(app, ctx) {
    wireFMenus(app);
    var me = ctx.me, render = ctx.render, staff = me.role !== "user";
    $all("[data-open-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.openFile);
        if (hit) openViewer(hit);
      });
    });
    $all("[data-download-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.downloadFile);
        downloadFile(b.dataset.downloadFile, hit ? hit.upload.name : "file");
      });
    });
    $all("[data-progress-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.progressFile);
        if (hit) openReviewModal(hit, { progressOnly: true });
      });
    });
    $all("[data-recent-decisions]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var done = D.getDB().requests.filter(function(r) {
          return r.status !== "pending";
        }).sort(function(a, b2) {
          return new Date(b2.decided_at || b2.created_at) - new Date(a.decided_at || a.created_at);
        }).slice(0, 10);
        var m = openModal('<div class="modal-overlay"><div class="modal-card wide" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.shieldCheck(17) + ' Recent Decisions</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body">' + (done.length ? done.map(function(r) {
          return '<div class="del-item"><div><b>' + esc(r.full_name) + "</b> " + (r.status === "accepted" ? pillHTML("Accepted", "green") : pillHTML("Declined", "gray")) + '<div class="auto-note">' + esc(r.username) + " \xB7 " + esc(r.course) + (r.decided_by_name ? " \xB7 by " + esc(r.decided_by_name) : "") + " \xB7 " + esc(D.fmtDateTime(r.decided_at || r.created_at)) + "</div></div></div>";
        }).join("") : '<div class="auto-note" style="padding:8px 0;">No decisions yet.</div>') + '</div><div class="modal-foot"><button type="button" class="btn btn-ghost small" data-close>Close</button></div></div></div>');
        $all("[data-close]", m.el).forEach(function(x) {
          x.addEventListener("click", m.close);
        });
      });
    });
    $all("[data-review-req]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var req = D.getDB().requests.filter(function(r) {
          return r.id === b.dataset.reviewReq;
        })[0];
        if (req) openRequestReview(req, render);
      });
    });
    $all("[data-open-card]", app).forEach(function(card) {
      function go() {
        var hit = findFile(card.dataset.openCard);
        if (hit) openFilePopup(hit, me, render);
      }
      card.addEventListener("click", function(e) {
        if (e.target.closest && e.target.closest(".file-actions")) return;
        go();
      });
      card.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          go();
        }
      });
    });
    $all("[data-review-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.reviewFile);
        if (hit) openReviewModal(hit);
      });
    });
    $all("[data-revise-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.reviseFile);
        if (!hit) return;
        openComposeModal({ me, mode: "revision", studentId: hit.owner.id, fileId: hit.upload.id, fileName: hit.upload.name }, render);
      });
    });
    $all("[data-delete-file]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.deleteFile);
        if (!hit) return;
        openComposeModal({ me, mode: "delete", studentId: hit.owner.id, fileId: hit.upload.id, fileName: hit.upload.name }, render);
      });
    });
    $all("[data-delete-student]", app).forEach(function(b) {
      if (!staff) return;
      b.addEventListener("click", function() {
        var u = D.getDB().users.filter(function(x) {
          return x.id === b.dataset.deleteStudent;
        })[0];
        if (u) openDeleteConfirm({ kind: "Student", name: u.name, onYes: function() {
          return D.deleteStudent(u.id);
        }, after: render });
      });
    });
    $all("[data-delete-teacher]", app).forEach(function(b) {
      if (me.role !== "superadmin") return;
      b.addEventListener("click", function() {
        var u = D.getDB().users.filter(function(x) {
          return x.id === b.dataset.deleteTeacher;
        })[0];
        if (u) openDeleteConfirm({ kind: "Teacher", name: u.name, onYes: function() {
          return D.deleteTeacher(u.id);
        }, after: render });
      });
    });
    $all("[data-view-deleted]", app).forEach(function(b) {
      if (me.role === "superadmin") b.addEventListener("click", openDeletedModal);
    });
    $all("[data-release-clearance]", app).forEach(function(b) {
      if (me.role === "superadmin") b.addEventListener("click", function() {
        openClearanceModal(me, render);
      });
    });
    $all("[data-revise-student]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        openComposeModal({ me, mode: "revision", studentId: b.dataset.reviseStudent }, render);
      });
    });
    $all("[data-remove-own]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var hit = findFile(b.dataset.removeOwn);
        if (!hit) return;
        if (!window.confirm("Remove \u201C" + hit.upload.name + "\u201D? Your Teacher and Admin will be told, and you can then upload a different file.")) return;
        b.disabled = true;
        runAction(D.removeMine(hit.upload.id), render);
      });
    });
    $all("[data-read-note]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var n = D.getDB().notifications.filter(function(x) {
          return x.id === b.dataset.readNote;
        })[0];
        if (!n) return;
        openNoticeModal(n, me, function() {
          D.markNoticesSeen([n.id]).then(render);
        });
      });
    });
    $all("[data-remove-note]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        b.disabled = true;
        runAction(D.removeNotices(b.dataset.removeNote.split(",")), render);
      });
    });
    function panelNotes(panel) {
      return D.getDB().notifications.filter(function(n) {
        return n.panel === panel && (panel === "revision" ? revFilter === "all" || revCategory(n, !D.getDB().requests) === revFilter : noteFilter === "all" || noteCategory(n) === noteFilter);
      });
    }
    $all("[data-note-filter]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        noteFilter = b.dataset.noteFilter;
        render();
      });
    });
    $all("[data-rev-filter]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        revFilter = b.dataset.revFilter;
        render();
      });
    });
    $all("[data-note-markread]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        freshNote = {};
        render();
      });
    });
    $all("[data-note-reg]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var tab = document.querySelector('.side-link[data-tab="pending"]');
        if (tab) tab.click();
      });
    });
    $all("[data-note-req]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var uname = b.dataset.noteReq;
        var hit = $all("[data-review-req]", app).filter(function(x) {
          return uname && (x.textContent || "").indexOf(uname) !== -1;
        })[0];
        if (hit) hit.click();
        else {
          var box = document.getElementById("pwReqPanel");
          if (box && box.scrollIntoView) box.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    $all("[data-note-check]", app).forEach(function(c) {
      c.addEventListener("change", function() {
        c.dataset.noteCheck.split(",").forEach(function(id) {
          if (c.checked) noteSel[id] = true;
          else delete noteSel[id];
        });
        render();
      });
    });
    $all("[data-note-selall]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var list = panelNotes(b.dataset.noteSelall);
        var all = list.every(function(n) {
          return noteSel[n.id];
        });
        list.forEach(function(n) {
          if (all) delete noteSel[n.id];
          else noteSel[n.id] = true;
        });
        render();
      });
    });
    function confirmNoteDelete(ids, label) {
      var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.trash(17) + ' Delete notices</h3></div><div class="modal-body form-body"><p style="margin:0;">Delete ' + esc(label) + ' from your list? This only removes them for you.</p></div><div class="modal-foot split"><button type="button" class="btn btn-ghost small" data-no>Cancel</button><button type="button" class="btn btn-danger small" data-yes>' + I.trash(13) + " Delete</button></div></div></div>");
      m.$("[data-no]").addEventListener("click", m.close);
      m.$("[data-yes]").addEventListener("click", function() {
        m.$("[data-yes]").disabled = true;
        D.removeNotices(ids).then(function() {
          ids.forEach(function(id) {
            delete noteSel[id];
          });
          m.close();
          render();
        });
      });
    }
    $all("[data-note-delall]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var ids = panelNotes(b.dataset.noteDelall).map(function(n) {
          return n.id;
        });
        if (ids.length) confirmNoteDelete(ids, "all " + ids.length + " notices");
      });
    });
    $all("[data-note-delsel]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        var ids = panelNotes(b.dataset.noteDelsel).filter(function(n) {
          return noteSel[n.id];
        }).map(function(n) {
          return n.id;
        });
        if (ids.length) confirmNoteDelete(ids, ids.length + " selected notice" + (ids.length === 1 ? "" : "s"));
      });
    });
    if (ctx.tab === "notifications") {
      var ids = D.getDB().notifications.filter(function(n) {
        return !n.seen && !n.forPopup;
      }).map(function(n) {
        return n.id;
      }).filter(function(id) {
        return !ctx.tried[id];
      });
      ids.forEach(function(id) {
        ctx.tried[id] = true;
        freshNote[id] = true;
      });
      if (ids.length) D.markNoticesSeen(ids).then(render);
      if (!autoCleared) {
        autoCleared = true;
        var cutoff = Date.now() - 30 * 864e5;
        var old = D.getDB().notifications.filter(function(n) {
          return n.seen && !freshNote[n.id] && new Date(n.date).getTime() < cutoff;
        }).map(function(n) {
          return n.id;
        });
        if (old.length) D.removeNotices(old).then(render);
      }
    } else {
      freshNote = {};
    }
  }
  function unseenCount(notes) {
    return notes.filter(function(n) {
      return !n.seen;
    }).length;
  }
  function collectGalleryEntries(db) {
    var entries = [];
    db.users.filter(function(u) {
      return u.role === "user";
    }).forEach(function(u) {
      u.tasks.forEach(function(t) {
        t.uploads.forEach(function(up) {
          entries.push({
            fileId: up.id,
            name: up.name,
            kind: up.kind,
            date: up.date,
            progress: up.progress,
            ownerId: u.id,
            student: u.name,
            program: u.program,
            taskTitle: t.title,
            taskId: t.id
          });
        });
      });
    });
    entries.sort(function(a, b) {
      return new Date(b.date) - new Date(a.date);
    });
    return entries;
  }
  function collectCourseGalleryEntries(db, program) {
    var entries = [];
    db.users.filter(function(u) {
      return u.role === "user" && u.program === program && u.status === "approved";
    }).forEach(function(u) {
      u.tasks.forEach(function(t) {
        t.uploads.forEach(function(up) {
          entries.push({
            fileId: up.id,
            name: up.name,
            kind: up.kind,
            date: up.date,
            progress: up.progress,
            ownerId: u.id,
            student: u.name,
            program: u.program,
            taskTitle: t.title,
            taskId: t.id
          });
        });
      });
    });
    entries.sort(function(a, b) {
      return new Date(b.date) - new Date(a.date);
    });
    return entries;
  }
  function filterGalleryEntries(entries, state) {
    var q = (state.gallerySearch || "").trim().toLowerCase();
    return entries.filter(function(e) {
      if (state.galleryProgram && e.program !== state.galleryProgram) return false;
      if (state.galleryType && e.taskId !== state.galleryType) return false;
      if (q && e.student.toLowerCase().indexOf(q) === -1 && e.name.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }
  function galleryFilterBarHTML(state, opts) {
    opts = opts || {};
    var typeDefs = [["capstone", "Capstone Project"], ["thesis", "Thesis"], ["frontpage", "Book Page"], ["certification", "Certification Examiners"]];
    function chip(attr, val, label, on) {
      return '<button type="button" class="chip-box' + (on ? " on" : "") + '" ' + attr + '="' + val + '">' + label + "</button>";
    }
    return '<div class="gallery-filters"><div class="search-box" style="max-width:260px;margin-bottom:0;">' + I.search(15) + '<input class="input" id="gallerySearch" placeholder="Search by ' + (opts.hideProgram ? "file name" : "student or file") + '\u2026" value="' + esc(state.gallerySearch || "") + '"></div></div>' + (opts.hideProgram ? "" : '<div class="chip-row">' + chip("data-gal-prog", "", "All", !state.galleryProgram) + D.PROGRAMS.map(function(p) {
      return chip("data-gal-prog", p, p, state.galleryProgram === p);
    }).join("") + "</div>") + '<div class="chip-row">' + chip("data-gal-type", "", "All types", !state.galleryType) + typeDefs.map(function(t) {
      return chip("data-gal-type", t[0], t[1], state.galleryType === t[0]);
    }).join("") + "</div>";
  }
  function galleryGridHTML(entries, perms) {
    perms = perms || {};
    if (entries.length === 0) return emptyState("gallery", "No course projects match these filters.");
    return '<div class="gallery-grid">' + entries.map(function(e) {
      var isThesis = e.taskId === "thesis" || e.taskId === "certification";
      var accent = isThesis ? "var(--yellow-dark)" : "var(--red)";
      var up = { id: e.fileId, name: e.name, kind: e.kind };
      var staffCard = !!perms.staff;
      return '<div class="gallery-card ' + (isThesis ? "type-thesis" : "type-capstone") + " clickable" + '"' + ' data-open-card="' + esc(e.fileId) + '" tabindex="0" role="button" title="Tap to open"><div class="gallery-icon">' + kindIcon(e.kind, 20, accent) + '</div><div class="gallery-name" title="' + esc(e.name) + '">' + esc(e.name) + '</div><div class="gallery-meta">' + esc(e.student) + '</div><div class="gallery-tags"><span class="tag-chip">' + esc(e.program) + '</span><span class="tag-chip">' + esc(e.taskTitle) + "</span></div>" + (e.kind === "image" ? "" : progressHTML(e.progress)) + '<div class="gallery-foot"><span class="gallery-date">' + D.fmtDate(e.date) + "</span>" + (staffCard ? '<span class="auto-note">Tap to open</span>' : '<span class="auto-note">Tap to view</span>') + "</div></div>";
    }).join("") + "</div>";
  }
  function staffGalleryHTML(db, entries, state, perms) {
    perms = perms || { staff: true };
    var groups = {}, order = [];
    entries.forEach(function(e) {
      if (!groups[e.ownerId]) {
        groups[e.ownerId] = [];
        order.push(e.ownerId);
      }
      groups[e.ownerId].push(e);
    });
    order.sort(function(x, y) {
      return groups[x][0].student.localeCompare(groups[y][0].student);
    });
    function owner(id) {
      return db.users.filter(function(u) {
        return u.id === id;
      })[0];
    }
    if (state.folder && groups[state.folder]) {
      var list = groups[state.folder], o = owner(state.folder);
      return '<div class="folder-bar"><button type="button" class="btn btn-ghost small" data-folder-back>' + I.arrowLeft(13) + ' All folders</button><div class="folder-title">' + I.folder(16) + " <b>" + esc(list[0].student) + '</b> <span class="tag-chip">' + esc(list[0].program) + "</span>" + (o && o.tags || []).filter(function(t) {
        return o && t !== o.program;
      }).map(function(t) {
        return pillHTML(t, "gray");
      }).join("") + "</div></div>" + galleryGridHTML(list, perms);
    }
    if (!order.length) return emptyState("gallery", "No course projects match these filters.");
    return '<div class="folder-grid">' + order.map(function(id) {
      var list2 = groups[id], o2 = owner(id), latest = list2[0].date;
      var done = list2.filter(function(e) {
        return e.progress !== null && e.progress >= 100;
      }).length;
      return '<button type="button" class="folder-card" data-open-folder="' + esc(id) + '"><span class="folder-ico">' + I.folder(26) + '</span><span class="folder-name">' + esc(list2[0].student) + '</span><span class="folder-meta"><span class="tag-chip">' + esc(list2[0].program) + "</span><span>" + list2.length + " file" + (list2.length === 1 ? "" : "s") + (done ? " \xB7 " + done + " completed" : "") + "</span></span>" + (o2 && o2.tags && o2.tags.filter(function(t) {
        return t !== o2.program;
      }).length ? '<span class="folder-tags">' + o2.tags.filter(function(t) {
        return t !== o2.program;
      }).slice(0, 3).map(function(t) {
        return '<span class="tag-chip">' + I.tag(10) + esc(t) + "</span>";
      }).join("") + "</span>" : "") + '<span class="folder-date">Updated ' + D.fmtDate(latest) + "</span></button>";
    }).join("") + "</div>";
  }
  function wireGalleryFilters(app, state, render) {
    $all("[data-open-folder]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        state.folder = b.dataset.openFolder;
        render();
      });
    });
    $all("[data-folder-back]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        state.folder = null;
        render();
      });
    });
    var search = $("#gallerySearch", app);
    if (search) {
      search.addEventListener("input", function() {
        state.gallerySearch = search.value;
        render();
      });
      var val = search.value;
      search.focus();
      search.value = val;
      search.setSelectionRange(val.length, val.length);
    }
    $all("[data-gal-prog]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        state.galleryProgram = b.dataset.galProg;
        state.folder = null;
        render();
      });
    });
    $all("[data-gal-type]", app).forEach(function(b) {
      b.addEventListener("click", function() {
        state.galleryType = b.dataset.galType;
        render();
      });
    });
  }
  function courseSelectHTML(userId, currentProgram) {
    return '<select class="course-select" data-program-select="' + userId + '">' + D.PROGRAMS.map(function(p) {
      return '<option value="' + p + '"' + (p === currentProgram ? " selected" : "") + ">" + p + "</option>";
    }).join("") + "</select>";
  }
  function skeletonDashboardHTML() {
    return '<div class="skel-shell"><div class="skel-sidebar"><div class="skel skel-line" style="width:60%;height:40px;margin:16px 16px 0;"></div></div><div class="skel-main"><div class="skel skel-topbar"></div><div class="content"><div class="skel skel-line" style="width:200px;height:19px;"></div><div class="skel skel-line" style="width:300px;margin-bottom:20px;"></div><div class="quick-stats">' + [1, 2, 3].map(function() {
      return '<div class="skel skel-stat"></div>';
    }).join("") + '</div><div class="grid-auto" style="margin-top:16px;">' + [1, 2, 3].map(function() {
      return '<div class="skel skel-card"></div>';
    }).join("") + "</div></div></div></div>";
  }
  var notesOpen = null;
  function updateNotesHTML() {
    var releases = [
      { title: "Update 6 features (Dec. 6 2026)", items: [
        ["BSENT", "new course for registration, uploading, filters, records and clearance."],
        ["All Folders", "Gallery is now All Folders for Teacher and Admin; students no longer have a Gallery. Course and type filters are boxes."],
        ["Revision Notice", "filter boxes by course (Teacher and Admin) or by sender (Student)."],
        ["Release Clearance", "the requirement and the signatory name can now be typed."],
        ["Student Profile", "shows file count, group members (add and remove, up to 8), account date and approval."],
        ["Files", "approved files show the progress bar with an Approved sign; PDFs can open in a new tab."]
      ] },
      { title: "Update 5.1 features (Nov. 30 2026)", items: [
        ["Notifications", "filter boxes (All, Uploads, Registrations, Password requests), unread dot, Mark all read, uploads grouped per student, short times (2 hrs ago), tap a row to open the file or request, read notices older than 30 days are cleared."],
        ["Admin", "Student Records grid with course filter and Excel download (filtered, all courses, one sheet per course); progress bars, Needs Review / Approved / Pending status and Filed date in All Students; short intro for every section; recent accepted and declined password requests."],
        ["Files", "Admin and Teacher can Approve (100%) or Not approve (0%) a file from its popup; Not approve opens the revision notice. Password Requests now has a Recent Decisions button."],
        ["System update", "the Admin can announce an update: everyone sees a countdown (60 seconds, 2 or 5 minutes) and is logged out automatically; uploads in progress are allowed to finish."],
        ["Menus", "the (...) menu now holds delete and, on small screens, change course and file actions."],
        ["Manage Students", "progress bars, status (Needs review, Revision sent, Complete, No uploads), sort, course filter boxes, Show more, and delete moved into the more menu."],
        ["Login", "Forgot Password now sits on the same row as Log in."],
        ["Files", "tap any file row in a Course Project card or a student table to view it."],
        ["Pictures", "Frontpage Book and Certification ask for a confirmation before upload."],
        ["Password", "the eye icon is now crossed out while the password is hidden."],
        ["Teacher request", "Full name is now First name and Last name."],
        ["Timeout", "the idle timeout keeps counting after the tab is closed."]
      ] },
      { title: "Update 5 features (Nov. 25 2026)", items: [
        ["Forgot password", "new Send Teacher Request: pick a teacher and send your Student ID, full name, course and new password. The teacher checks your details and accepts it."],
        ["Gallery", "tap any card to see the file name, username, View file, Document Review, Download, date and progress."],
        ["Documents", "BSIE files are checked as a Feasibility Study and BSBA files as a Research paper."],
        ["Pictures", "Frontpage Book and Certification accept JPG, PNG, WebP, GIF or BMP and are shrunk automatically."],
        ["Release Clearance", "choose the course (BSIT, BSENT, DIT, BSIE, BSBA) for the letter."]
      ] },
      { title: "Update 4.1 features (Nov. 18 2026)", items: [
        ["Register", "Name is now First name and Last name. If the email or the name is already registered, a new account is not allowed."],
        ["Login", "After 3 wrong passwords a Forgot password button appears. Enter your email, type the captcha and a reset link is emailed to you."],
        ["Notifications", "Delete all, or tick notices and Delete selected (Notification and Revision Notice)."],
        ["Student Gallery", "folders per classmate, like the Teacher and Admin gallery. Gallery cards are now equal in size."],
        ["Admin Student Progress", "compact rows per course (BSIT, BSENT, DIT, BSIE, BSBA). Tap a row to see its students."],
        ["Admin Teacher Accounts", "Student Accounts grouped by course. Tap a teacher or student to view the account, Delete, or Change password (5-second wait, captcha, Privacy & Policy)."]
      ] },
      { title: "Update 4 features (Nov. 12 2026)", items: [
        ["Idle timeout", "Student 1hr 30min, Teacher & Admin 30min. A notice appears after the session closes."],
        ["Security", "Names and passwords block unsafe characters and offensive words."]
      ] },
      { title: "Update 3 features (Nov. 12 2026)", items: [
        ["Email login", "Instead of pup.edu.ph it turns into Gmail only."],
        ["Manage Students", "one collapsible row per student (no more overlap). Click a row to see requirements, tags and files."],
        ["Gallery (Teacher/Admin)", "one folder per student with file count, completed count, tags and last update date, for a cleaner look and less confusion."],
        ["Delete Student (Teacher or Admin) / Delete Teacher (Admin)", "trash icon, popup with a 5-second wait. Removes the account, files and progress. The Admin\u2019s Recently Deleted button lists who was deleted, by whom and when (a record only, nothing can be restored)."],
        ["Release Clearance", "you can also type names by hand (+ / -). Typed names are added to the letter and PDF. Only ticked students (who have accounts) get the message."]
      ] },
      { title: "Update 2 features (Nov. 5 2026)", items: [
        ["Idle timeout", "Student 1hr 30min, Teacher & Admin 30min. The session closes automatically and a notice appears on the dashboard: This Student/Teacher/Admin has been logged out due to no activities. They can log in again."],
        ["Release Clearance (Admin only)", "the Admin sends and releases the clearance."],
        ["Frontpage Book and Certification Panel Examiners", "one image each (jpg/png, up to 5 MB) per student. Teachers can lock/unlock them like the other requirements."],
        ["Viewer", "View file shows PDFs, images, .docx and .pptx inside the site. Charts and animations are not shown, and old .doc/.ppt files cannot be previewed (download them instead)."]
      ] }
    ];
    return '<details class="update-notes"' + ((notesOpen === null ? window.matchMedia("(min-width: 901px)").matches : notesOpen) ? " open" : "") + "><summary>" + I.info(15) + " What\u2019s new" + '<span class="notes-chev">' + I.chevronDown(18) + "</span></summary>" + releases.map(function(r) {
      return "<h4>" + esc(r.title) + "</h4><ul>" + r.items.map(function(i) {
        return "<li><b>" + esc(i[0]) + ":</b> " + esc(i[1]) + "</li>";
      }).join("") + "</ul>";
    }).join("") + "</details>";
  }
  function initLoginPage() {
    var wide = window.matchMedia("(min-width: 901px)");
    var syncNotes = function() { notesOpen = null; var d = document.querySelector(".update-notes"); if (d) d.open = wide.matches; };
    if (wide.addEventListener) wide.addEventListener("change", syncNotes);
    document.addEventListener("toggle", function(e) {
      var d = e.target;
      if (!d || !d.classList || !d.classList.contains("update-notes")) return;
      notesOpen = d.open;
      if (d.open && !wide.matches) setTimeout(function() { d.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
    }, true);
    var rec = D.recoveryParams();
    var already = rec ? null : D.getCurrentUser();
    var staleMsg = null;
    if (already && idleExpiredFor(already.role)) {
      D.logout().then(null, function() {
      });
      already = null;
      staleMsg = { type: "error", text: "You were logged out because there was no activity for too long. Please log in again." };
    }
    try {
      if (!staleMsg && sessionStorage.getItem("wbtc-update-msg")) {
        sessionStorage.removeItem("wbtc-update-msg");
        staleMsg = { type: "success", text: "The system was updated. Please log in again." };
      }
    } catch (e) {
    }
    if (already) {
      var dest = already.role === "user" ? "pages/userpage.html" : already.role === "admin" ? "pages/adminpage.html" : "pages/superadminpage.html";
      window.location.href = dest;
      return;
    }
    var state = {
      mode: "signin",
      consent: getCookie(D.CONSENT_COOKIE) === "1",
      showPolicy: false,
      identifier: "",
      password: "",
      rFirst: "",
      rLast: "",
      rEmail: "",
      fails: {},
      showForgot: false,
      fEmail: "",
      resetTokens: null,
      rq: { studentNo: "", first: "", last: "", course: "", password: "", teacher: "" },
      rqEmail: "",
      teachers: null,
      rProgram: D.PROGRAMS[0],
      rPassword: ""
    };
    var app = $("#app");
    function captureFormState() {
      var rqp = $("#rqPassword");
      if (rqp) state.rq = { password: rqp.value, studentNo: $("#rqStudentNo").value, first: $("#rqFirst").value, last: $("#rqLast").value, course: $("#rqCourse").value, teacher: $("#rqTeacher").value };
      var idEl = $("#fIdentifier"), pwEl = $("#fPassword");
      if (idEl) state.identifier = idEl.value;
      if (pwEl) state.password = pwEl.value;
      var rn = $("#rFirst"), rl = $("#rLast"), re = $("#rEmail"), rp = $("#rProgram"), rpw = $("#rPassword");
      if (rn) state.rFirst = rn.value;
      if (rl) state.rLast = rl.value;
      if (re) state.rEmail = re.value;
      if (rp) state.rProgram = rp.value;
      if (rpw) state.rPassword = rpw.value;
    }
    function render(msg) {
      var signinActive = state.mode === "signin";
      var plain = state.mode === "reset" || state.mode === "request";
      app.innerHTML = '<div class="login-shell"><div class="brand-panel"><div><div class="brand-mark"><div class="mark"><img src="' + assetPath("pup-logo.png") + '" alt="PUP seal" class="mark-img" /></div><span class="brand-eyebrow">CAMPUS RECORDS</span></div><h1 class="brand-title">Web based Thesis &amp; Capstone</h1><p class="brand-sub">Progress Monitoring System</p><p class="brand-copy">One filing system for Capstone and Thesis requirements BSIT, BSENT, DIT, BSIE and BSBA.</p></div>' + updateNotesHTML() + '</div><div class="form-panel"><div class="form-wrap"><div class="mode-switch"><button type="button" class="mode-btn' + (signinActive || plain ? " active" : "") + '" data-mode="signin">' + I.login(15) + ' Login</button><button type="button" class="mode-btn' + (state.mode === "register" ? " active" : "") + '" data-mode="register">' + I.userPlus(15) + " Register</button></div>" + (msg ? '<div class="msg ' + msg.type + '">' + esc(msg.text) + "</div>" : "") + (state.mode === "forgot" ? forgotFormHTML() : state.mode === "request" ? requestFormHTML() : state.mode === "reset" ? resetFormHTML() : signinActive ? signinFormHTML() : registerFormHTML()) + (plain ? "" : consentBoxHTML(state.consent)) + "</div></div>" + (state.showPolicy ? policyModalHTML() : "") + "</div>";
      wire();
      wirePasswordToggles(app);
      wireCaptcha(app, "fgCaptcha");
    }
    function forgotFormHTML() {
      return '<form id="forgotForm"><h3 class="form-h">Forgot password</h3><p class="auto-note" style="margin:0 0 10px;">Enter the email of your account and we will send a link to set a new password.</p>' + emailComposeFieldHTML("fgEmail", "Email", "Email@gmail.com", state.fEmail) + captchaHTML("fgCaptcha") + '<button type="submit" class="btn btn-red" id="forgotSubmit">Send reset link</button><button type="button" class="btn btn-ghost" id="forgotTeacher" style="margin-top:8px;width:100%;">Send Teacher Request</button><button type="button" class="btn btn-ghost" id="forgotBack" style="margin-top:8px;width:100%;">Back to Login</button></form>';
    }
    function requestFormHTML() {
      var r = state.rq, uname = state.rqEmail.split("@")[0];
      var opts = state.teachers === null ? '<option value="">Loading teachers\u2026</option>' : state.teachers.length ? '<option value="">Select teacher</option>' + state.teachers.map(function(t) {
        return '<option value="' + esc(t.id) + '"' + (r.teacher === t.id ? " selected" : "") + ">" + esc(t.name) + "</option>";
      }).join("") : '<option value="">No teacher available</option>';
      return '<form id="requestForm"><h3 class="form-h">Teacher request</h3><p class="auto-note" style="margin:0 0 10px;"><b>' + esc(uname) + "</b> (" + esc(state.rqEmail) + ") is requesting a password change. Your teacher checks your details and, if they match, changes your password to the one you type here.</p>" + passwordFieldHTML("rqPassword", "Enter new password", "Create a password", r.password) + '<label class="field"><div class="field-label">Student ID</div><input class="input" id="rqStudentNo" placeholder="Student ID" value="' + esc(r.studentNo) + '" maxlength="25" autocomplete="off" required></label><div class="field"><div class="field-label">Name</div><div class="name-row"><input class="input" id="rqFirst" placeholder="First name" aria-label="First name" value="' + esc(r.first) + '" maxlength="30" required><input class="input" id="rqLast" placeholder="Last name" aria-label="Last name" value="' + esc(r.last) + '" maxlength="30" required></div></div><label class="field"><div class="field-label">Course</div><input class="input" id="rqCourse" placeholder="Course (e.g. BSIT)" value="' + esc(r.course) + '" maxlength="40" required></label><label class="field"><div class="field-label">Select teacher</div><select class="input" id="rqTeacher" required>' + opts + '</select></label><button type="submit" class="btn btn-red" id="rqSubmit">Send request</button><button type="button" class="btn btn-ghost" id="rqBack" style="margin-top:8px;width:100%;">Back</button></form>';
    }
    function resetFormHTML() {
      return '<form id="resetForm"><h3 class="form-h">Set a new password</h3>' + passwordFieldHTML("rsPassword", "New password", "Create a password") + passwordFieldHTML("rsPassword2", "Re-enter password", "Type it again") + '<button type="submit" class="btn btn-red" id="resetSubmit">Save new password</button></form>';
    }
    function signinFormHTML() {
      return '<form id="signinForm">' + emailComposeFieldHTML("fIdentifier", "Email", "Email@gmail.com", state.identifier) + passwordFieldHTML("fPassword", "Password", "Enter your password", state.password) + '<div class="login-actions"><button type="submit" class="btn btn-red" id="signinSubmit">' + I.login(15) + " Log in</button>" + (state.showForgot ? '<button type="button" class="btn btn-red" id="forgotLink">Forgot Password?</button>' : "") + "</div></form>";
    }
    function registerFormHTML() {
      return '<form id="registerForm"><div class="field"><div class="field-label">Name</div><div class="name-row"><input class="input" id="rFirst" placeholder="First name" aria-label="First name" value="' + esc(state.rFirst) + '" maxlength="30" autocomplete="given-name" required><input class="input" id="rLast" placeholder="Last name" aria-label="Last name" value="' + esc(state.rLast) + '" maxlength="30" autocomplete="family-name" required></div></div>' + emailComposeFieldHTML("rEmail", "Email", "Email@gmail.com", state.rEmail) + '<label class="field"><div class="field-label">Program</div><select class="input" id="rProgram">' + D.PROGRAMS.map(function(p) {
        return '<option value="' + p + '"' + (p === state.rProgram ? " selected" : "") + ">" + p + "</option>";
      }).join("") + "</select></label>" + passwordFieldHTML("rPassword", "Password", "Create a password", state.rPassword) + '<div class="msg hint">New accounts start as <b style="color:var(--ink)">view-only</b>. Your Teacher unlocks your Capstone and Thesis uploads after review.</div><button type="submit" class="btn btn-red" id="registerSubmit">' + I.userPlus(15) + " Create Account</button></form>";
    }
    function wire() {
      $all(".mode-btn").forEach(function(b) {
        b.addEventListener("click", function() {
          captureFormState();
          state.mode = b.dataset.mode;
          render(null);
        });
      });
      var consentBox = $("#consentCheckbox");
      if (consentBox) consentBox.addEventListener("change", function() {
        state.consent = consentBox.checked;
        if (state.consent) setCookie(D.CONSENT_COOKIE, "1", 365);
        else deleteCookie(D.CONSENT_COOKIE);
        var s12 = $("#signinSubmit"), s22 = $("#registerSubmit");
        if (s12) s12.disabled = !state.consent;
        if (s22) s22.disabled = !state.consent;
      });
      var viewPolicyBtn = $("#viewPolicyBtn");
      if (viewPolicyBtn) viewPolicyBtn.addEventListener("click", function() {
        captureFormState();
        state.showPolicy = true;
        render(null);
      });
      var closeX = $("#policyCloseX"), closeBtn = $("#policyCloseBtn"), overlay = $("#policyOverlay");
      [closeX, closeBtn].forEach(function(b) {
        if (b) b.addEventListener("click", function() {
          captureFormState();
          state.showPolicy = false;
          render(null);
        });
      });
      if (overlay) overlay.addEventListener("click", function(e) {
        if (e.target === overlay) {
          captureFormState();
          state.showPolicy = false;
          render(null);
        }
      });
      var s1 = $("#signinSubmit"), s2 = $("#registerSubmit");
      if (s1) s1.disabled = !state.consent;
      if (s2) s2.disabled = !state.consent;
      function filterField(id, isEmail) {
        var f = $("#" + id);
        if (!f) return;
        f.addEventListener("input", function() {
          var v = f.value, clean = D.stripBlocked(v, isEmail);
          if (clean !== v) f.value = clean;
        });
      }
      filterField("fIdentifier", true);
      filterField("rEmail", true);
      filterField("fgEmail", true);
      filterField("fPassword", false);
      filterField("rPassword", false);
      var signinForm = $("#signinForm");
      if (signinForm) signinForm.addEventListener("submit", function(e) {
        e.preventDefault();
        state.identifier = $("#fIdentifier").value;
        state.password = $("#fPassword").value;
        if (!state.consent) {
          render({ type: "error", text: "Please accept the Privacy Policy & Cookie Notice first." });
          return;
        }
        var email = D.composeEmail(state.identifier);
        var btn = $("#signinSubmit");
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<span class="btn-spinner"></span> Logging in\u2026';
        }
        $all(".mode-btn").forEach(function(b) {
          b.disabled = true;
        });
        D.login(email, state.password).then(async function(res) {
          if (!res.ok) {
            var key = email.toLowerCase();
            if (/No matching account/.test(res.message)) {
              state.fails[key] = (state.fails[key] || 0) + 1;
              if (state.fails[key] >= 3 && await D.emailExists(email)) state.showForgot = true;
            }
            state.fEmail = state.identifier;
            render({ type: "error", text: res.message });
            return;
          }
          markActiveNow();
          var dest2 = res.user.role === "user" ? "pages/userpage.html" : res.user.role === "admin" ? "pages/adminpage.html" : "pages/superadminpage.html";
          window.location.href = dest2;
        });
      });
      var forgotLink = $("#forgotLink");
      if (forgotLink) forgotLink.addEventListener("click", function() {
        captureFormState();
        state.fEmail = state.identifier;
        state.mode = "forgot";
        render(null);
      });
      var forgotTeacher = $("#forgotTeacher");
      if (forgotTeacher) forgotTeacher.addEventListener("click", async function() {
        state.fEmail = $("#fgEmail").value;
        var cap = captchas.fgCaptcha;
        var box = $("#forgotForm");
        var old = box.querySelector(".msg");
        if (old) old.remove();
        var say = function(t) {
          box.insertAdjacentHTML("afterbegin", '<div class="msg error">' + esc(t) + "</div>");
        };
        if (!cap || !cap.valid()) {
          cap && cap.renew();
          return say("The captcha characters did not match. Try the new ones.");
        }
        var em = D.composeEmail(state.fEmail);
        if (!await D.emailExists(em)) return say("Email is not found.");
        state.rqEmail = em;
        state.mode = "request";
        state.teachers = null;
        delete captchaStore.fgCaptcha;
        render(null);
        D.listTeachers().then(function(list) {
          state.teachers = list;
          if (state.mode === "request") render(null);
        });
      });
      var rqBack = $("#rqBack");
      if (rqBack) rqBack.addEventListener("click", function() {
        state.mode = "forgot";
        render(null);
      });
      var requestForm = $("#requestForm");
      if (requestForm) {
        var grab = function() {
          state.rq = { password: $("#rqPassword").value, studentNo: $("#rqStudentNo").value, first: $("#rqFirst").value, last: $("#rqLast").value, course: $("#rqCourse").value, teacher: $("#rqTeacher").value };
        };
        requestForm.addEventListener("submit", function(e) {
          e.preventDefault();
          grab();
          var btn = $("#rqSubmit");
          btn.disabled = true;
          btn.innerHTML = '<span class="btn-spinner"></span> Sending\u2026';
          var teacherName = (state.teachers || []).filter(function(t) {
            return t.id === state.rq.teacher;
          })[0];
          D.sendPasswordRequest({ email: state.rqEmail, password: state.rq.password, studentNo: state.rq.studentNo, fullName: (state.rq.first.trim() + " " + state.rq.last.trim()).replace(/\s+/g, " "), course: state.rq.course, teacher: state.rq.teacher }).then(function(res) {
            if (!res.ok) {
              render({ type: "error", text: res.message });
              return;
            }
            var uname = state.rqEmail.split("@")[0], when = D.fmtDateTime(new Date().toISOString());
            state.rq = { studentNo: "", first: "", last: "", course: "", password: "", teacher: "" };
            state.mode = "signin";
            render(null);
            var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.circleCheck(17) + ' Request sent</h3></div><div class="modal-body form-body"><p style="margin:0 0 10px;">Your request was sent to <b>' + esc(teacherName ? teacherName.name : "your teacher") + "</b>. Please wait 2 to 3 days for it to be confirmed.</p><p style=\"margin:0 0 10px;\">If no email was sent to you after that, please go to <b>PUP Bataan, Mariveles</b> in person.</p><p class=\"auto-note\" style=\"margin:0;\">Thank you.<br><b>" + esc(uname) + "</b> request sent<br>Date: " + esc(when) + '</p></div><div class="modal-foot"><button type="button" class="btn btn-primary small" data-close>Close</button></div></div></div>');
            m.$("[data-close]").addEventListener("click", m.close);
          });
        });
      }
      var forgotBack = $("#forgotBack");
      if (forgotBack) forgotBack.addEventListener("click", function() {
        state.mode = "signin";
        render(null);
      });
      var forgotForm = $("#forgotForm");
      if (forgotForm) forgotForm.addEventListener("submit", function(e) {
        e.preventDefault();
        state.fEmail = $("#fgEmail").value;
        var cap = captchas.fgCaptcha;
        if (!cap || !cap.valid()) {
          cap && cap.renew();
          var box = $("#forgotForm");
          var old = box.querySelector(".msg");
          if (old) old.remove();
          box.insertAdjacentHTML("afterbegin", '<div class="msg error">The captcha characters did not match. Try the new ones.</div>');
          return;
        }
        var btn = $("#forgotSubmit");
        btn.disabled = true;
        btn.innerHTML = '<span class="btn-spinner"></span> Sending\u2026';
        D.forgotPassword(state.fEmail).then(function(res) {
          if (!res.ok) {
            render({ type: "error", text: res.message });
            return;
          }
          delete captchaStore.fgCaptcha;
          state.mode = "signin";
          state.identifier = res.email;
          state.showForgot = false;
          render({ type: "success", text: "We sent a password reset link to " + res.email + ". Open your email (check Spam too), tap the link and set a new password." });
        });
      });
      var resetForm = $("#resetForm");
      if (resetForm) resetForm.addEventListener("submit", function(e) {
        e.preventDefault();
        var a = $("#rsPassword").value, b = $("#rsPassword2").value;
        if (a !== b) {
          render({ type: "error", text: "The two passwords don't match." });
          state.mode = "reset";
          return;
        }
        var btn = $("#resetSubmit");
        btn.disabled = true;
        btn.innerHTML = '<span class="btn-spinner"></span> Saving\u2026';
        D.resetPassword(state.resetTokens, a).then(function(res) {
          if (!res.ok) {
            render({ type: "error", text: res.message });
            return;
          }
          state.mode = "signin";
          state.resetTokens = null;
          state.fails = {};
          state.showForgot = false;
          render({ type: "success", text: "Your password was changed. Please log in with the new password." });
        });
      });
      var regForm = $("#registerForm");
      if (regForm) regForm.addEventListener("submit", function(e) {
        e.preventDefault();
        state.rFirst = $("#rFirst").value;
        state.rLast = $("#rLast").value;
        state.rEmail = $("#rEmail").value;
        state.rProgram = $("#rProgram").value;
        state.rPassword = $("#rPassword").value;
        if (!state.consent) {
          render({ type: "error", text: "Please accept the Privacy Policy & Cookie Notice first." });
          return;
        }
        var name = (state.rFirst.trim() + " " + state.rLast.trim()).replace(/\s+/g, " "), email = D.composeEmail(state.rEmail), program = state.rProgram, password = state.rPassword;
        var btn = $("#registerSubmit");
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<span class="btn-spinner"></span> Creating account\u2026';
        }
        $all(".mode-btn").forEach(function(b) {
          b.disabled = true;
        });
        D.register({ name, email, program, password }).then(function(res) {
          if (!res.ok) {
            render({ type: "error", text: res.message });
            return;
          }
          state.mode = "signin";
          state.identifier = email;
          state.password = "";
          state.rFirst = "";
          state.rLast = "";
          state.rEmail = "";
          state.rProgram = D.PROGRAMS[0];
          state.rPassword = "";
          render({ type: "success", text: "Account filed as " + email + ". A Teacher or Admin will review and unlock your requirements." });
        });
      });
    }
    if (rec) {
      try {
        history.replaceState(null, "", location.pathname + location.search);
      } catch (e) {
      }
      if (rec.error) {
        render({ type: "error", text: "This reset link is not valid. Please request a new one with Forgot password." });
      } else {
        state.mode = "reset";
        state.resetTokens = rec;
        render(null);
      }
      return;
    }
    render(staleMsg);
  }
  function initUserPage() {
    var user = guardRole("user");
    if (!user) return;
    startIdleTimeout(user);
    var app = $("#app");
    app.innerHTML = skeletonDashboardHTML();
    var state = { tab: "projects", folder: null, uploadErrors: {}, uploadingTask: null, uploadPhase: "", gallerySearch: "", galleryType: "", tried: {}, popupOpen: false, popupDone: {} };
    function render() {
      user = D.getCurrentUser();
      if (!user) {
        window.location.href = pathToRoot() + "index.html";
        return;
      }
      if (user.status === "pending") {
        var pendingNavItems = [{ key: "projects", label: "Course Projects", icon: "graduationCap" }];
        app.innerHTML = shellOpenHTML(user, "STUDENT RECORD", pendingNavItems, "projects", "narrow") + '<div class="fade-in"><div class="card" style="text-align:center;padding:40px;border-top:4px solid var(--yellow);margin-top:8px;">' + I.clock(30, "var(--yellow-dark)") + '<h2 style="font-family:var(--font-display);font-size:20px;margin:14px 0 8px;">Awaiting Approval</h2><p style="color:var(--sub);font-size:14px;line-height:1.6;margin:0 0 18px;">Your account for <b style="color:var(--ink)">' + esc(user.program) + "</b> was filed on " + D.fmtDate(user.createdAt) + ". Once approved, your Capstone and Thesis course projects will appear here, view-only, until your Teacher unlocks uploads.</p>" + statusChipHTML("pending") + "</div></div>" + shellCloseHTML();
        wireHeader();
        return;
      }
      var navItems = [
        { key: "projects", label: "Course Projects", icon: "graduationCap" },
        { key: "notifications", label: "Notifications", icon: "bell", badge: unseenCount(D.getDB().notifications) || null }
      ];
      var unlockedCount = user.tasks.filter(function(t) {
        return t.unlocked;
      }).length;
      var uploadCount = user.tasks.reduce(function(n, t) {
        return n + t.uploads.length;
      }, 0);
      var lockedCount = user.tasks.length - unlockedCount;
      var maxMB = D.MAX_FILE_BYTES / 1024 / 1024;
      var maxImgMB = D.MAX_IMAGE_BYTES / 1024 / 1024;
      var body;
      if (state.tab === "notifications") {
        body = notificationsTabHTML(D.getDB().notifications);
      } else {
        if (!state.group) state.group = (user.group || []).slice();
        var filedCount = user.tasks.filter(function(t) {
          return t.uploads.length > 0;
        }).length;
        var gDirty = JSON.stringify(state.group.map(function(x) {
          return x.trim();
        }).filter(Boolean)) !== JSON.stringify(user.group || []);
        var profileBody = '<div class="prof-lines"><div><b>Name:</b> ' + esc(user.name) + "</div><div><b>Course:</b> " + esc(user.program) + "</div><div><b>File Uploaded:</b> " + filedCount + "/" + user.tasks.length + '</div></div><hr class="prof-rule"><div class="prof-group"><div class="prof-group-head"><span>Add Group Associated with</span><button type="button" class="prof-btn" data-grp-add aria-label="Add a group member" title="Add"' + (state.group.length >= 8 ? " disabled" : "") + ">" + I.plus(13) + '</button></div><div class="prof-group-head"><span>Remove</span><button type="button" class="prof-btn" data-grp-remove aria-label="Remove the last group member" title="Remove"' + (state.group.length ? "" : " disabled") + ">" + I.minus(13) + "</button></div>" + (state.group.length ? '<ol class="prof-members">' + state.group.map(function(g, i) {
          return '<li><input class="input" data-grp-name="' + i + '" maxlength="60" placeholder="Member name" aria-label="Group member ' + (i + 1) + '" value="' + esc(g) + '"></li>';
        }).join("") + "</ol>" : "") + (state.groupErr ? '<div class="upload-error" style="margin-top:8px;">' + esc(state.groupErr) + "</div>" : "") + ((gDirty || state.group.length) ? '<button type="button" class="btn btn-red small" data-grp-save style="margin-top:8px;">Save group</button>' : "") + '</div><hr class="prof-rule"><div class="prof-lines"><div><b>Account Created:</b> ' + esc(D.fmtDate(user.createdAt)) + "</div><div><b>Approved By:</b> (Automatic)</div></div>";
        body = greetingHTML("Welcome back, " + firstName(user.name) + ".", "Here's where your course projects and required images stand.") + statPanelHTML([
          { icon: "unlock", num: unlockedCount, label: "UNLOCKED", bg: "var(--red-soft)", fg: "var(--red)" },
          { icon: "lock", num: lockedCount, label: "LOCKED", bg: "var(--paper-soft)", fg: "var(--sub)" },
          { icon: "upload", num: uploadCount, label: "FILES SUBMITTED", bg: "var(--yellow-soft)", fg: "var(--yellow-dark)" }
        ]) + '<div class="dash-grid cols-1-2" style="margin-bottom:0;">' + panelHTML({ icon: "graduationCap", iconAccent: "red", title: "Student Profile", bodyHTML: profileBody }) + '<div class="dash-grid cols-2 task-grid" style="gap:12px;">' + user.tasks.map(function(task) {
          var uploading = state.uploadingTask === task.id;
          var err = state.uploadErrors[task.id];
          var hasFile = task.uploads.length > 0;
          var taskBody = '<div class="course-line" style="font-size:12px;color:var(--sub);margin-bottom:12px;">Course: <span style="font-family:var(--font-mono);">' + esc(task.tag) + "</span></div>" + (task.unlocked && !hasFile ? '<label class="btn btn-primary small" style="cursor:pointer;' + (uploading ? "opacity:.6;pointer-events:none;" : "") + '">' + (uploading ? '<span class="btn-spinner"></span> ' + esc(state.uploadPhase || "Working\u2026") : I.upload(13) + " Upload File") + '<input type="file" accept="' + (task.imageOnly ? "image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.heic" : ".pdf,.ppt,.pptx,.doc,.docx") + '" data-task="' + task.id + '" style="display:none" ' + (uploading ? "disabled" : "") + " /></label>" + (task.imageOnly ? '<div class="hint-small">One clear picture of ' + (task.id === "frontpage" ? "your Frontpage Book (title page: project title, proponents, PUP)" : "the signed Certification of Panel Examiners page") + " (JPG, PNG, WebP, GIF or BMP). It is shrunk automatically to save space (max " + maxImgMB + "MB). You can remove it and upload another.</div>" : '<div class="hint-small">PDF, PowerPoint or Word only (no images) \u2014 one file per requirement, up to ' + maxMB + "MB. " + (user.program === "BSIE" ? "BSIE: checked as a Feasibility Study (market, technical, management, financial, socio-economic)." : user.program === "BSBA" ? "BSBA: checked as a Research paper (framework, methodology, results, conclusion)." : "") + "</div>") + (err ? '<div class="upload-error">' + I.alertTriangle(12) + " " + esc(err) + "</div>" : "") : task.unlocked ? '<div class="hint-small" style="margin-top:0;">One file per requirement. Remove it (trash icon) to upload a different one.</div>' : '<div style="font-size:12px;color:var(--sub);font-style:italic;">Locked by your Teacher \u2014 view only.</div>') + '<div style="margin-top:12px;">' + fileListHTML(task.uploads, { own: task.unlocked || hasFile }) + "</div>";
          return panelHTML({
            icon: task.unlocked ? "unlock" : "lock",
            iconAccent: task.unlocked ? "red" : null,
            title: task.title,
            bodyHTML: taskBody
          });
        }).join("") + "</div></div>";
      }
      paint(app, shellOpenHTML(user, "STUDENT RECORD", navItems, state.tab) + '<div class="tab-body' + fadeFor(state.tab) + '">' + body + "</div>" + shellCloseHTML());
      wireHeader();
      wireGalleryFilters(app, state, render);
      var gAdd = $("[data-grp-add]", app), gRem = $("[data-grp-remove]", app), gSave = $("[data-grp-save]", app);
      if (gAdd) gAdd.addEventListener("click", function() {
        if (state.group.length >= 8) return;
        state.group.push("");
        state.groupErr = "";
        render();
        var ins = $all("[data-grp-name]", app);
        if (ins.length) ins[ins.length - 1].focus();
      });
      if (gRem) gRem.addEventListener("click", function() {
        state.group.pop();
        state.groupErr = "";
        render();
      });
      $all("[data-grp-name]", app).forEach(function(inp) {
        inp.addEventListener("input", function() {
          state.group[+inp.dataset.grpName] = inp.value;
        });
      });
      if (gSave) gSave.addEventListener("click", function() {
        gSave.disabled = true;
        D.setGroupMembers(state.group).then(function(r) {
          if (r && r.ok === false) {
            state.groupErr = r.error || r.message || "Couldn't save.";
            render();
            return;
          }
          state.group = null;
          state.groupErr = "";
          render();
        });
      });
      $all(".side-link").forEach(function(b) {
        b.addEventListener("click", function() {
          state.tab = b.dataset.tab;
          render();
        });
      });
      wireCommon(app, { me: user, render, tab: state.tab, tried: state.tried });
      $all('input[type="file"]').forEach(function(input) {
        input.addEventListener("change", function() {
          var f = input.files && input.files[0];
          var taskId = input.dataset.task;
          if (!f) return;
          var check = D.validateUploadFile(f, taskId);
          if (!check.ok) {
            state.uploadErrors[taskId] = check.message;
            render();
            return;
          }
          var proceed = function() {
          delete state.uploadErrors[taskId];
          state.uploadingTask = taskId;
          window.__wbtcUploading = true;
          state.uploadPhase = "Checking your file\u2026";
          render();
          var fail = function(msg) {
            state.uploadingTask = null;
            window.__wbtcUploading = false;
            state.uploadErrors[taskId] = msg;
            render();
          };
          var A = window.Analyzer;
          var isImageTask = check.kind === "image";
          (A ? isImageTask ? A.prepareImage(f, taskId) : A.inspect(f) : Promise.resolve({ ok: true })).then(function(info) {
            if (!info.ok) return fail(info.message);
            var upFile = isImageTask && info.file ? info.file : f;
            return (A && info.buffer && !isImageTask ? A.analyze(info, user.program) : Promise.resolve(null)).then(function(analysis) {
              state.uploadPhase = "Uploading\u2026";
              render();
              return D.uploadFile(user.id, taskId, upFile, analysis).then(function(res) {
                state.uploadingTask = null;
                window.__wbtcUploading = false;
            window.__wbtcUploading = false;
                if (!res.ok) state.uploadErrors[taskId] = res.message;
                render();
              });
            });
          }).catch(function(e) {
            fail(e && e.message || "Couldn't check that file.");
          });
          };
          if (check.kind !== "image") return proceed();
          var what = taskId === "certification" ? "Certification Panel Examiners page" : "Frontpage of the book";
          var cm = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.alertTriangle(17) + ' Please confirm</h3></div><div class="modal-body form-body upload-warn"><p style="margin:0 0 10px;font-weight:600;color:var(--ink);">Are you sure this is the true ' + what + " that you are uploading?</p><p style=\"margin:0 0 6px;\">If you violate this or upload the wrong picture, you may face:</p><ol style=\"margin:0 0 10px;padding-left:20px;\"><li>Data Privacy Act of 2012 (Republic Act No. 10173)</li><li>Anti-Photo and Video Voyeurism Act of 2009 (Republic Act No. 9995)</li></ol><p style=\"margin:0 0 8px;\">Upload only the required pages of the Redbook. Any extra photos, unrelated pages or wrong files will be removed automatically.</p><p class=\"auto-note\" style=\"margin:0;\">You are responsible for making sure you do not accidentally upload sensitive personal details that are not required, to stay aligned with the Data Privacy Act.</p></div><div class=\"modal-foot split\"><button type=\"button\" class=\"btn btn-ghost small\" data-no>Close</button><button type=\"button\" class=\"btn btn-red small\" data-yes>Proceed to upload</button></div></div></div>");
          cm.$("[data-no]").addEventListener("click", function() {
            input.value = "";
            cm.close();
          });
          cm.$("[data-yes]").addEventListener("click", function() {
            cm.close();
            proceed();
          });
        });
      });
      showPendingPopup();
    }
    function showPendingPopup() {
      if (state.popupOpen) return;
      var n = D.getDB().notifications.filter(function(x) {
        return !x.seen && (x.kind === "revision" || x.kind === "deleted" || x.kind === "clearance") && !state.popupDone[x.id];
      }).sort(function(a, b) {
        return new Date(a.date) - new Date(b.date);
      })[0];
      if (!n) return;
      state.popupOpen = true;
      state.popupDone[n.id] = true;
      openNoticeModal(n, user, function() {
        D.markNoticesSeen([n.id]).then(function() {
          state.popupOpen = false;
          render();
        });
      });
    }
    render();
    watch(render);
  }
  function initAdminPage() {
    var user = guardRole("admin");
    if (!user) return;
    startIdleTimeout(user);
    var app = $("#app");
    app.innerHTML = skeletonDashboardHTML();
    var state = { tab: "pending", open: {}, folder: null, tagDraft: {}, tagErrors: {}, search: "", sort: "review", course: "", limit: 20, menu: null, gallerySearch: "", galleryProgram: "", galleryType: "", tried: {} };
    function render() {
      var db = D.getDB();
      var students = db.users.filter(function(u) {
        return u.role === "user";
      });
      var pending = students.filter(function(u) {
        return u.status === "pending";
      });
      var approved = students.filter(function(u) {
        return u.status === "approved";
      });
      var notifications = db.notifications;
      var totalUploads = students.reduce(function(n, s) {
        return n + s.tasks.reduce(function(m, t) {
          return m + t.uploads.length;
        }, 0);
      }, 0);
      var q = state.search.trim().toLowerCase();
      var approvedFiltered = !q ? approved : approved.filter(function(u) {
        return u.name.toLowerCase().indexOf(q) !== -1 || u.program.toLowerCase().indexOf(q) !== -1 || u.email.toLowerCase().indexOf(q) !== -1;
      });
      var infoMap = {};
      approved.forEach(function(u) {
        infoMap[u.id] = studentInfo(u, notifications);
      });
      if (state.course) approvedFiltered = approvedFiltered.filter(function(u) {
        return u.program === state.course;
      });
      approvedFiltered = approvedFiltered.slice().sort(function(a, b) {
        var x = infoMap[a.id], y = infoMap[b.id];
        if (state.sort === "name") return a.name.localeCompare(b.name);
        if (state.sort === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
        if (state.sort === "lowest") return x.minProg - y.minProg;
        return (y.needs ? 1 : 0) - (x.needs ? 1 : 0) || y.last - x.last;
      });
      var navItems = [
        { key: "pending", label: "New Registrations", icon: "bell", badge: pending.length || null },
        { key: "manage", label: "Manage Students", icon: "users" },
        { key: "gallery", label: "All Folders", icon: "folder" },
        { key: "notifications", label: "Notifications", icon: "bell", badge: unseenCount(notifications) || null }
      ];
      var body = "";
      if (state.tab === "pending") {
        var pendingRows = pending.map(function(u) {
          return [
            '<div style="font-weight:600;">' + esc(u.name) + '</div><div style="font-size:11px;color:var(--sub);">' + esc(u.email) + "</div>",
            courseSelectHTML(u.id, u.program),
            '<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--sub);">' + D.fmtDate(u.createdAt) + "</span>",
            '<div style="display:flex;gap:6px;"><button class="btn btn-ghost small" data-reject="' + u.id + '">' + I.x(13) + ' Reject</button><button class="btn btn-red small" data-approve="' + u.id + '">' + I.check(13) + " Approve</button></div>"
          ];
        });
        body = greetingHTML("Welcome, " + firstName(user.name) + ".", "Here's what needs your attention today.") + statPanelHTML([
          { icon: "bell", num: pending.length, label: "AWAITING REVIEW", bg: "var(--yellow-soft)", fg: "var(--yellow-dark)" },
          { icon: "badgeCheck", num: approved.length, label: "APPROVED STUDENTS", bg: "var(--green-soft)", fg: "var(--green)" },
          { icon: "upload", num: totalUploads, label: "FILES ON RECORD", bg: "var(--red-soft)", fg: "var(--red)" }
        ]) + panelHTML({
          icon: "bell",
          iconAccent: "yellow",
          title: "New Registrations",
          flush: true,
          extraHTML: pending.length ? pillHTML(pending.length + " waiting", "yellow") : "",
          bodyHTML: zebraTableHTML(["Student", "Course", "Filed", "Actions"], pendingRows, "badgeCheck", "No pending registrations. All caught up.")
        });
      } else if (state.tab === "manage") {
        var studentPanels = approvedFiltered.slice(0, state.limit).map(function(u) {
          var isOpen = !!state.open[u.id];
          var info = infoMap[u.id];
          var taskRows = u.tasks.map(function(t) {
            return [
              "<b>" + esc(t.title) + "</b>",
              '<button class="btn small ' + (t.unlocked ? "btn-red" : "btn-ghost") + '" data-toggle-task="' + u.id + "|" + t.id + '">' + (t.unlocked ? I.unlock(12) + " Unlocked" : I.lock(12) + " Locked") + "</button>",
              fileListHTML(t.uploads, { staff: true })
            ];
          });
          var prog = u.tasks.filter(function(t) {
            return !t.imageOnly;
          }).map(progBarHTML).join("");
          var files = u.tasks.reduce(function(n, t) {
            return n + t.uploads.length;
          }, 0);
          var bodyHTML = !isOpen ? "" : '<div class="stu-body"><div class="stu-course-row" style="display:flex;justify-content:flex-end;margin-bottom:10px;">' + courseSelectHTML(u.id, u.program) + '</div><div style="display:flex;gap:6px;margin-bottom:4px;"><input class="input" style="width:100%;" placeholder="Add tag (e.g. Ready for Defense)" data-tag-input="' + u.id + '" value="' + esc(state.tagDraft[u.id] || "") + '" maxlength="40"><button class="btn btn-ghost small" data-add-tag="' + u.id + '">' + I.plus(13) + "</button></div>" + (state.tagErrors[u.id] ? '<div class="upload-error" style="margin-bottom:8px;">' + I.alertTriangle(12) + " " + esc(state.tagErrors[u.id]) + "</div>" : "") + '<div class="stu-table">' + zebraTableHTML(["Project", "Access", "Files"], taskRows, "graduationCap", "No course projects.") + "</div></div>";
          return '<div class="stu-row' + (isOpen ? " open" : "") + '"><div class="stu-head" data-toggle-student="' + u.id + '" role="button" tabindex="0" aria-expanded="' + isOpen + '"><span class="stu-avatar">' + I.circleUser(18) + '</span><div class="stu-main"><div class="stu-name">' + esc(u.name) + ' <span class="tag-chip">' + esc(u.program) + '</span> <span class="st-chip ' + info.cls + '">' + info.label + '</span></div><div class="stu-sub">' + esc(u.email) + " \xB7 " + info.lastText + " \xB7 " + files + " file" + (files === 1 ? "" : "s") + '</div><div class="stu-tags">' + u.tags.filter(function(t) {
            return t !== u.program;
          }).map(function(t) {
            return pillHTML(t, "gray");
          }).join("") + '</div></div><div class="stu-prog">' + prog + '</div><div class="stu-actions"><button type="button" class="btn btn-red small" data-revise-student="' + u.id + '">' + I.send(12) + ' Revision</button>' + fmenuButton("stu-" + u.id, stuMenuItems(u, render), "btn btn-ghost small", null, "More actions") + '<button type="button" class="vh" data-delete-student="' + u.id + '" tabindex="-1" aria-hidden="true"></button></div><span class="stu-chev">' + I.chevronDown(16) + "</span></div>" + bodyHTML + "</div>";
        });
        var needCount = approved.filter(function(u) {
          return infoMap[u.id].needs;
        }).length;
        var courseChips = '<div class="chip-row"><button type="button" class="chip-box' + (state.course ? "" : " on") + '" data-stu-course="">All<i>' + approved.length + "</i></button>" + D.PROGRAMS.map(function(pg) {
          var c = approved.filter(function(u) {
            return u.program === pg;
          }).length;
          return '<button type="button" class="chip-box' + (state.course === pg ? " on" : "") + '" data-stu-course="' + esc(pg) + '">' + esc(pg) + "<i>" + c + "</i></button>";
        }).join("") + "</div>";
        var sortSel = '<select class="course-select" id="stuSort" aria-label="Sort students">' + [["review", "Sort: Needs review"], ["newest", "Sort: Newest"], ["name", "Sort: Name"], ["lowest", "Sort: Lowest progress"]].map(function(o) {
          return '<option value="' + o[0] + '"' + (state.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select>";
        var moreBtn = approvedFiltered.length > state.limit ? '<button type="button" class="more-btn" data-stu-more>Show more (' + (approvedFiltered.length - state.limit) + " remaining)</button>" : "";
        body = '<div class="stu-head-line"><b>' + approved.length + " student" + (approved.length === 1 ? "" : "s") + "</b>" + (needCount ? " \xB7 " + needCount + " need" + (needCount === 1 ? "s" : "") + " review" : "") + '</div><div class="stu-toolbar"><div class="search-box">' + I.search(15) + '<input class="input" id="studentSearch" placeholder="Search by name, program or email…" value="' + esc(state.search) + '"></div>' + sortSel + "</div>" + courseChips + (approved.length === 0 ? emptyState("users", "No approved students yet.") : approvedFiltered.length === 0 ? emptyState("search", "No students match your search.") : '<div class="stu-list">' + studentPanels.join("") + "</div>" + moreBtn);
      } else if (state.tab === "gallery") {
        var galleryEntries = filterGalleryEntries(collectGalleryEntries(db), state);
        body = panelHTML({
          icon: "gallery",
          iconAccent: "yellow",
          title: "All Folders",
          extraHTML: pillHTML(galleryEntries.length + " files", "gray"),
          bodyHTML: galleryFilterBarHTML(state) + staffGalleryHTML(db, galleryEntries, state)
        });
      } else {
        body = notificationsTabHTML(notifications, D.getDB().requests, D.getDB().users.filter(function(x) {
          return x.role === "admin";
        }));
      }
      paint(app, shellOpenHTML(user, "TEACHER CONSOLE", navItems, state.tab, "wide") + '<div class="tab-body' + fadeFor(state.tab) + '">' + body + "</div>" + shellCloseHTML());
      wireHeader();
      wireCommon(app, { me: user, render, tab: state.tab, tried: state.tried });
      wireGalleryFilters(app, state, render);
      $all(".side-link").forEach(function(b) {
        b.addEventListener("click", function() {
          state.tab = b.dataset.tab;
          render();
        });
      });
      $all("[data-approve]").forEach(function(b) {
        b.addEventListener("click", function() {
          b.disabled = true;
          runAction(D.approveUser(b.dataset.approve), render);
        });
      });
      $all("[data-reject]").forEach(function(b) {
        b.addEventListener("click", function() {
          if (!window.confirm("Reject this registration? Their account will be deleted and they can register again.")) return;
          b.disabled = true;
          runAction(D.rejectUser(b.dataset.reject), render);
        });
      });
      $all("[data-program-select]").forEach(function(sel) {
        sel.addEventListener("change", function() {
          sel.disabled = true;
          runAction(D.setUserProgram(sel.dataset.programSelect, sel.value), render);
        });
      });
      $all("[data-toggle-task]").forEach(function(b) {
        b.addEventListener("click", function() {
          var parts = b.dataset.toggleTask.split("|");
          var owner = D.getDB().users.find(function(u) {
            return u.id === parts[0];
          });
          var t = owner && owner.tasks.find(function(t2) {
            return t2.id === parts[1];
          });
          if (!t) {
            render();
            return;
          }
          b.disabled = true;
          runAction(D.setTaskUnlocked(parts[0], parts[1], !t.unlocked), render);
        });
      });
      $all("[data-toggle-student]").forEach(function(h) {
        function flip(e) {
          if (e.target.closest && e.target.closest("button,select,input,a")) return;
          state.open[h.dataset.toggleStudent] = !state.open[h.dataset.toggleStudent];
          render();
        }
        h.addEventListener("click", flip);
        h.addEventListener("keydown", function(e) {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            flip(e);
          }
        });
      });
      $all("[data-tag-input]").forEach(function(inp) {
        inp.addEventListener("input", function() {
          state.tagDraft[inp.dataset.tagInput] = inp.value;
        });
      });
      $all("[data-add-tag]").forEach(function(b) {
        b.addEventListener("click", function() {
          var uid = b.dataset.addTag;
          b.disabled = true;
          D.addTag(uid, state.tagDraft[uid] || "").then(function(res) {
            if (!res.ok) {
              state.tagErrors[uid] = res.message;
              render();
              return;
            }
            delete state.tagErrors[uid];
            state.tagDraft[uid] = "";
            render();
          });
        });
      });
      $all("[data-stu-course]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.course = b.dataset.stuCourse;
          state.limit = 20;
          render();
        });
      });
      var sortSelEl = $("#stuSort");
      if (sortSelEl) sortSelEl.addEventListener("change", function() {
        state.sort = sortSelEl.value;
        render();
      });
      $all("[data-stu-more]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.limit += 20;
          render();
        });
      });
      var searchInput = $("#studentSearch");
      if (searchInput) {
        searchInput.addEventListener("input", function() {
          state.search = searchInput.value;
          render();
        });
        var val = searchInput.value;
        searchInput.focus();
        searchInput.value = val;
        searchInput.setSelectionRange(val.length, val.length);
      }
    }
    render();
    watch(render);
  }
  function initSuperAdminPage() {
    var user = guardRole("superadmin");
    if (!user) return;
    startIdleTimeout(user);
    var app = $("#app");
    app.innerHTML = skeletonDashboardHTML();
    var state = { tab: "admins", course: "", sort: "review", limit: 25, rcourse: "", rsearch: "", rstatus: "", rsort: "name", rdir: 1, rlimit: 25, openProg: null, openGrp: {}, folder: null, form: { name: "", email: "", password: "" }, msg: null, search: "", gallerySearch: "", galleryProgram: "", galleryType: "", tried: {} };
    function render() {
      var db = D.getDB();
      var admins = db.users.filter(function(u) {
        return u.role === "admin";
      });
      var activeAdmins = admins.filter(function(a) {
        return a.status === "active";
      });
      var students = db.users.filter(function(u) {
        return u.role === "user";
      });
      var pendingStudents = students.filter(function(s) {
        return s.status === "pending";
      });
      var notifications = db.notifications;
      var byProgram = D.PROGRAMS.map(function(p) {
        return {
          program: p,
          count: students.filter(function(s) {
            return s.program === p;
          }).length,
          approved: students.filter(function(s) {
            return s.program === p && s.status === "approved";
          }).length
        };
      });
      var q = state.search.trim().toLowerCase();
      var studentsFiltered = !q ? students : students.filter(function(s) {
        return s.name.toLowerCase().indexOf(q) !== -1 || s.program.toLowerCase().indexOf(q) !== -1;
      });
      var navItems = [
        { key: "admins", label: "Teacher Accounts", icon: "shieldCheck" },
        { key: "progress", label: "Student Progress", icon: "graduationCap" },
        { key: "gallery", label: "All Folders", icon: "folder" },
        { key: "notifications", label: "Notifications", icon: "bell", badge: unseenCount(notifications) || null }
      ];
      var statCards = statPanelHTML([
        { icon: "shieldCheck", num: activeAdmins.length, label: "ACTIVE TEACHERS", bg: "var(--red-soft)", fg: "var(--red)" },
        { icon: "graduationCap", num: students.length, label: "TOTAL STUDENTS", bg: "var(--yellow-soft)", fg: "var(--yellow-dark)" },
        { icon: "bell", num: pendingStudents.length, label: "PENDING REVIEW", bg: "var(--paper-soft)", fg: "var(--sub)" }
      ]);
      var intro = {
        admins: greetingHTML("Welcome, " + firstName(user.name) + ".", "In here you can create teacher accounts and change both Student and Teacher passwords."),
        progress: greetingHTML("Student Progress", "This shows all the students and their progress.") + statCards,
        gallery: greetingHTML("All Folders", "These folders show student work and software copies."),
        notifications: greetingHTML("Notifications", "This section shows revision notices, upload and registration notifications, and password requests that are pending or decided.")
      };
      var greeting = intro[state.tab] || "";
      var body = "";
      if (state.tab === "admins") {
        var adminRows = admins.map(function(a) {
          return [
            '<button type="button" class="acct-link" data-acct="' + a.id + '" title="Tap to view"><span style="font-weight:600;">' + esc(a.name) + '</span><span style="font-size:11px;color:var(--sub);display:block;">' + esc(a.email) + "</span></button>",
            '<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--sub);">' + D.fmtDate(a.createdAt) + "</span>",
            statusPillHTML(a.status),
            '<button class="btn small ' + (a.status === "active" ? "btn-danger" : "btn-ghost") + '" data-toggle-admin="' + a.id + "|" + (a.status === "active" ? "inactive" : "active") + '">' + (a.status === "active" ? I.shieldAlert(12) + " Deactivate" : I.shieldCheck(12) + " Reactivate") + '</button> ' + fmenuButton("tch-" + a.id, [{ label: "Delete teacher", icon: I.trash(14), danger: true, run: clickOriginal("data-delete-teacher", a.id) }], "btn btn-ghost small", null, "More actions") + '<button type="button" class="vh" data-delete-teacher="' + a.id + '" tabindex="-1" aria-hidden="true"></button>'
          ];
        });
        var addAdminBody = (state.msg ? '<div class="msg ' + state.msg.type + '">' + esc(state.msg.text) + "</div>" : "") + '<form id="addAdminForm"><label class="field"><div class="field-label">Full Name</div><input class="input" id="saName" value="' + esc(state.form.name) + '" maxlength="60"></label>' + emailComposeFieldHTML("saEmail", "Email", "Email@gmail.com", state.form.email) + passwordFieldHTML("saPassword", "Enter Password", "Create a password", state.form.password) + captchaHTML("saCaptcha") + '<button type="submit" class="btn btn-red">' + I.plus(14) + " Add Teacher</button></form>";
        body = greeting + '<div class="dash-grid cols-2-1">' + panelHTML({
          icon: "shieldCheck",
          title: "Teacher Accounts",
          flush: true,
          extraHTML: '<button type="button" class="btn btn-ghost small" data-view-deleted title="Recently deleted" aria-label="Recently deleted">' + I.trash(13) + ' <span class="btn-label">Recently Deleted</span></button>' + pillHTML(activeAdmins.length + " active", "green"),
          bodyHTML: zebraTableHTML(["Teacher", "Filed", "Status", ""], adminRows, "shieldCheck", "No teacher accounts yet.")
        }) + panelHTML({ icon: "plus", iconAccent: "red", title: "Add Teacher Account", bodyHTML: addAdminBody }) + "</div>" + panelHTML({
          icon: "graduationCap",
          title: "Student Accounts",
          flush: true,
          extraHTML: pillHTML(students.length + " total", "gray"),
          bodyHTML: '<div class="grp-list">' + D.PROGRAMS.map(function(pg) {
            var list = students.filter(function(x) {
              return x.program === pg;
            }).sort(function(x, y) {
              return x.name.localeCompare(y.name);
            });
            var open = !!state.openGrp[pg];
            return '<div class="grp' + (open ? " open" : "") + '"><button type="button" class="grp-head" data-grp-toggle="' + pg + '"><span class="grp-name">' + pg + '</span><span class="auto-note">' + list.length + " student" + (list.length === 1 ? "" : "s") + '</span><span class="stu-chev">' + I.chevronDown(16) + "</span></button>" + (open ? '<div class="grp-body">' + (list.length ? list.map(function(x) {
              return '<button type="button" class="acct-row" data-acct="' + x.id + '"><span><b>' + esc(x.name) + '</b><span class="auto-note" style="display:block;">' + esc(usernameOf(x)) + "</span></span>" + statusPillHTML(x.status) + "</button>";
            }).join("") : '<div class="auto-note" style="padding:10px 14px;">No students in ' + pg + " yet.</div>") + "</div>" : "") + "</div>";
          }).join("") + "</div>"
        }) + panelHTML({
          icon: "clock",
          title: "System Update",
          bodyHTML: '<p class="auto-note" style="margin:0 0 10px;">Warn everyone who is logged in, then log them out after a countdown. Use it after you upload a new version.</p><div class="update-form"><select class="course-select" id="updSeconds" aria-label="Countdown"><option value="60">60 seconds</option><option value="120">2 minutes</option><option value="300">5 minutes</option></select><input class="input" id="updText" maxlength="200" placeholder="Message (optional), e.g. New update. Please save your work."><button type="button" class="btn btn-red small" id="updAnnounce">Announce update</button></div><div id="updInfo" class="auto-note" style="margin-top:8px;"></div>'
        });
      } else if (state.tab === "progress") {
        var notesAll = db.notifications;
        var recs = recordList(students, notesAll);
        var recMap = {};
        recs.forEach(function(r) {
          recMap[r.id] = r;
        });
        var sortedStudents = studentsFiltered.filter(function(x) {
          return !state.course || x.program === state.course;
        }).slice().sort(function(x, y) {
          var a = recMap[x.id], b = recMap[y.id];
          if (state.sort === "name") return x.name.localeCompare(y.name);
          if (state.sort === "newest") return new Date(y.createdAt) - new Date(x.createdAt);
          if (state.sort === "lowest") return a.info.minProg - b.info.minProg;
          return (b.status === "Needs Review" ? 1 : 0) - (a.status === "Needs Review" ? 1 : 0) || b.last - a.last;
        });
        var progressRows = sortedStudents.slice(0, state.limit).map(function(s) {
          var r = recMap[s.id];
          return [
            '<button type="button" class="acct-link" data-acct="' + s.id + '" title="Tap to view"><b>' + esc(s.name) + '</b> <span class="tag-chip">' + esc(s.program) + '</span><span class="auto-note" style="display:block;">' + esc(r.info.lastText) + " \xB7 " + r.files + " file" + (r.files === 1 ? "" : "s") + "</span></button>",
            '<span class="st-chip ' + r.cls + '">' + esc(r.status) + "</span>",
            '<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--sub);">' + D.fmtDate(s.createdAt) + "</span>",
            '<div class="stu-prog">' + s.tasks.filter(function(t) {
              return !t.imageOnly;
            }).map(progBarHTML).join("") + "</div>",
            '<div style="display:flex;gap:6px;align-items:center;justify-content:flex-end;">' + (s.status === "approved" ? '<button type="button" class="btn btn-red small" data-revise-student="' + s.id + '">' + I.send(12) + " Revision</button>" : "") + fmenuButton("adm-" + s.id, [{ label: "Delete student", icon: I.trash(14), danger: true, run: clickOriginal("data-delete-student", s.id) }], "btn btn-ghost small", null, "More actions") + '<button type="button" class="vh" data-delete-student="' + s.id + '" tabindex="-1" aria-hidden="true"></button></div>'
          ];
        });
        var admChips = '<div class="chip-row"><button type="button" class="chip-box' + (state.course ? "" : " on") + '" data-adm-course="">All<i>' + students.length + "</i></button>" + D.PROGRAMS.map(function(pg) {
          return '<button type="button" class="chip-box' + (state.course === pg ? " on" : "") + '" data-adm-course="' + esc(pg) + '">' + esc(pg) + "<i>" + students.filter(function(x) {
            return x.program === pg;
          }).length + "</i></button>";
        }).join("") + '<span class="chip-spacer"></span><select class="course-select" id="admSort" aria-label="Sort students">' + [["review", "Sort: Needs review"], ["newest", "Sort: Newest"], ["name", "Sort: Name"], ["lowest", "Sort: Lowest progress"]].map(function(o) {
          return '<option value="' + o[0] + '"' + (state.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></div>";
        var admMore = sortedStudents.length > state.limit ? '<button type="button" class="more-btn" data-adm-more>Show more (' + (sortedStudents.length - state.limit) + " remaining)</button>" : "";
        body = greeting + panelHTML({
          icon: "graduationCap",
          title: "Student Progress",
          flush: true,
          bodyHTML: '<div class="prog-list">' + byProgram.map(function(row) {
            var open = state.openProg === row.program;
            var list = students.filter(function(x) {
              return x.program === row.program;
            }).sort(function(x, y) {
              return x.name.localeCompare(y.name);
            });
            return '<div class="prog' + (open ? " open" : "") + '"><button type="button" class="prog-row" data-prog-toggle="' + row.program + '"><span class="prog-name">' + row.program + '</span><span class="prog-appr">' + row.approved + ' Approved</span><span class="prog-total">Total ' + row.approved + "/" + row.count + '</span><span class="stu-chev">' + I.chevronDown(16) + "</span></button>" + (open ? '<div class="grp-body">' + (list.length ? list.map(function(x) {
              return '<button type="button" class="acct-row" data-acct="' + x.id + '"><span><b>' + esc(x.name) + '</b><span class="auto-note" style="display:block;">' + esc(usernameOf(x)) + "</span></span>" + statusPillHTML(x.status) + "</button>";
            }).join("") : '<div class="auto-note" style="padding:10px 14px;">No students in ' + row.program + " yet.</div>") + "</div>" : "") + "</div>";
          }).join("") + "</div>"
        }) + panelHTML({
          icon: "search",
          title: "All Students",
          flush: true,
          extraHTML: '<button type="button" class="btn btn-red small" data-release-clearance title="Release Clearance" aria-label="Release Clearance">' + I.circleCheck(13) + ' <span class="btn-label">Release Clearance</span></button><button type="button" class="btn btn-ghost small" data-view-deleted title="Recently deleted" aria-label="Recently deleted">' + I.trash(13) + '</button><input class="input search-inline" id="progressSearch" placeholder="Search by name or program\u2026" value="' + esc(state.search) + '">',
          bodyHTML: admChips + zebraTableHTML(["Name", "Status", "Filed", "Progress", ""], progressRows, "graduationCap", "No student accounts yet.") + admMore
        }) + recordsPanelHTML(recs, user.name, state);
      } else if (state.tab === "gallery") {
        var galleryEntries = filterGalleryEntries(collectGalleryEntries(db), state);
        body = greeting + panelHTML({
          icon: "gallery",
          iconAccent: "yellow",
          title: "All Folders",
          extraHTML: pillHTML(galleryEntries.length + " files", "gray"),
          bodyHTML: galleryFilterBarHTML(state) + staffGalleryHTML(db, galleryEntries, state)
        });
      } else {
        body = greeting + notificationsTabHTML(notifications, D.getDB().requests, D.getDB().users.filter(function(x) {
          return x.role === "admin";
        }));
      }
      paint(app, shellOpenHTML(user, "ADMIN CONSOLE", navItems, state.tab, "wide") + '<div class="tab-body' + fadeFor(state.tab) + '">' + body + "</div>" + shellCloseHTML());
      wireHeader();
      wirePasswordToggles(app);
      wireCommon(app, { me: user, render, tab: state.tab, tried: state.tried });
      wireGalleryFilters(app, state, render);
      wireCaptcha(app, "saCaptcha");
      [["saName", "name"], ["saEmail", "email"], ["saPassword", "password"]].forEach(function(f) {
        var el = $("#" + f[0]);
        if (el) el.addEventListener("input", function() {
          state.form[f[1]] = el.value;
        });
      });
      var updBtn = $("#updAnnounce");
      if (updBtn) updBtn.addEventListener("click", function() {
        var secs = Number($("#updSeconds").value), text = $("#updText").value.trim();
        var m = openModal('<div class="modal-overlay"><div class="modal-card" role="dialog" aria-modal="true"><div class="modal-head"><h3>' + I.clock(17) + ' Announce update?</h3><button type="button" class="modal-close" data-close aria-label="Close">' + I.x(18) + '</button></div><div class="modal-body"><p>Everyone who is logged in will see a countdown and be logged out in <b>' + (secs >= 120 ? secs / 60 + " minutes" : secs + " seconds") + "</b>, including you. Continue?</p></div>" + '<div class="modal-foot"><button type="button" class="btn btn-ghost small" data-close>Cancel</button><button type="button" class="btn btn-red small" id="updGo">Announce</button></div></div></div>');
        $all("[data-close]", m.el).forEach(function(x) {
          x.addEventListener("click", m.close);
        });
        m.$("#updGo").addEventListener("click", function() {
          m.$("#updGo").disabled = true;
          D.announceUpdate(secs, text).then(function(r) {
            m.close();
            var info = $("#updInfo");
            if (r && r.ok === false) {
              if (info) info.textContent = r.message || "Couldn't announce the update. Did you run 9-update.sql?";
              return;
            }
            if (info) info.textContent = "Announced. Everyone will be logged out in about " + (secs >= 120 ? secs / 60 + " minutes." : secs + " seconds.");
            if (window.__wbtcPollNotice) window.__wbtcPollNotice();
          });
        });
      });
      $all("[data-acct]").forEach(function(b) {
        b.addEventListener("click", function() {
          var who = D.getDB().users.filter(function(x) {
            return x.id === b.dataset.acct;
          })[0];
          if (who) openAccountModal(who, render);
        });
      });
      $all("[data-adm-course]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.course = b.dataset.admCourse;
          state.limit = 25;
          render();
        });
      });
      var admSortEl = $("#admSort");
      if (admSortEl) admSortEl.addEventListener("change", function() {
        state.sort = admSortEl.value;
        render();
      });
      $all("[data-adm-more]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.limit += 25;
          render();
        });
      });
      $all("[data-rec-course]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.rcourse = b.dataset.recCourse;
          state.rlimit = 25;
          render();
        });
      });
      var recStatusEl = $("#recStatus");
      if (recStatusEl) recStatusEl.addEventListener("change", function() {
        state.rstatus = recStatusEl.value;
        state.rlimit = 25;
        render();
      });
      var recSearchEl = $("#recSearch");
      if (recSearchEl) {
        recSearchEl.addEventListener("input", function() {
          state.rsearch = recSearchEl.value;
          state.rlimit = 25;
          render();
        });
        if (state.rsearch) {
          var rv = recSearchEl.value;
          recSearchEl.focus();
          recSearchEl.setSelectionRange(rv.length, rv.length);
        }
      }
      $all("[data-rec-sort]").forEach(function(b) {
        b.addEventListener("click", function() {
          var k = b.dataset.recSort;
          if (state.rsort === k) state.rdir = -state.rdir;
          else {
            state.rsort = k;
            state.rdir = 1;
          }
          render();
        });
      });
      $all("[data-rec-more]").forEach(function(b) {
        b.addEventListener("click", function() {
          state.rlimit += 25;
          render();
        });
      });
      $all("[data-prog-toggle]").forEach(function(b) {
        b.addEventListener("click", function() {
          var k = b.dataset.progToggle;
          state.openProg = state.openProg === k ? null : k;
          render();
        });
      });
      $all("[data-grp-toggle]").forEach(function(b) {
        b.addEventListener("click", function() {
          var k = b.dataset.grpToggle;
          state.openGrp[k] = !state.openGrp[k];
          render();
        });
      });
      $all(".side-link").forEach(function(b) {
        b.addEventListener("click", function() {
          state.tab = b.dataset.tab;
          state.msg = null;
          render();
        });
      });
      $all("[data-toggle-admin]").forEach(function(b) {
        b.addEventListener("click", function() {
          var parts = b.dataset.toggleAdmin.split("|");
          b.disabled = true;
          runAction(D.setAdminStatus(parts[0], parts[1]), render);
        });
      });
      var form = $("#addAdminForm");
      if (form) form.addEventListener("submit", function(e) {
        e.preventDefault();
        var name = $("#saName").value.trim(), emailRaw = $("#saEmail").value.trim(), password = $("#saPassword").value;
        var email = D.composeEmail(emailRaw);
        var capA = captchas.saCaptcha;
        if (!capA || !capA.valid()) {
          if (capA) capA.renew();
          state.msg = { type: "error", text: "The captcha characters did not match. Try the new ones." };
          state.form = { name, email: emailRaw, password: "" };
          render();
          return;
        }
        var submitBtn = form.querySelector("button[type=submit]");
        if (submitBtn) submitBtn.disabled = true;
        D.createAdmin({ name, email, password }).then(function(res) {
          if (!res.ok) {
            state.msg = { type: "error", text: res.message };
            render();
            return;
          }
          state.form = { name: "", email: "", password: "" };
          delete captchaStore.saCaptcha;
          state.msg = { type: "success", text: name + " added as Teacher (" + email + ")." };
          render();
        });
      });
      var progressSearch = $("#progressSearch");
      if (progressSearch) {
        progressSearch.addEventListener("input", function() {
          state.search = progressSearch.value;
          render();
        });
        var val = progressSearch.value;
        progressSearch.focus();
        progressSearch.value = val;
        progressSearch.setSelectionRange(val.length, val.length);
      }
    }
    render();
    watch(render);
  }
  function emptyState(icon, text) {
    return '<div class="empty-state">' + I[icon](28) + '<div class="text">' + esc(text) + "</div></div>";
  }
  function notifRow(n, iconColor) {
    return '<div class="card notif-row">' + I.bell(16, iconColor) + '<div class="msg-text">' + esc(n.message) + '</div><div class="when">' + D.fmtDateTime(n.date) + "</div></div>";
  }
  var IDLE_MINUTES = { user: 90, admin: 30, superadmin: 30 };
  var ACTIVE_KEY = "wbtc-last-active";
  function idleExpiredFor(role) {
    try {
      var t = Number(localStorage.getItem(ACTIVE_KEY)) || 0;
      return t > 0 && Date.now() - t >= (IDLE_MINUTES[role] || 30) * 6e4;
    } catch (e) {
      return false;
    }
  }
  var LOGIN_KEY = "wbtc-login-at";
  var latestNotice = null;
  function loginStamp() {
    try {
      return Number(localStorage.getItem(LOGIN_KEY)) || 0;
    } catch (e) {
      return 0;
    }
  }
  function updateForceLogout() {
    try {
      sessionStorage.setItem("wbtc-update-msg", "1");
    } catch (e) {
    }
    D.logout().then(null, function() {
    }).then(function() {
      window.location.href = pathToRoot() + "index.html";
    });
  }
  function watchUpdateNotice(user) {
    var modal = null, ended = false, lastFetch = 0, fetching = false;
    function closeModal() {
      if (modal) modal.close();
      modal = null;
    }
    function poll() {
      if (fetching || ended) return;
      fetching = true;
      lastFetch = Date.now();
      D.fetchNotice().then(function(n) {
        latestNotice = n;
        fetching = false;
        tick();
      }, function() {
        fetching = false;
      });
    }
    window.__wbtcPollNotice = poll;
    function tick() {
      if (ended) return;
      var n = latestNotice;
      if (!n || !n.logoutAt) return closeModal();
      var now = Date.now() + n.offset;
      var mine = loginStamp() + n.offset;
      if (mine >= n.logoutAt) return closeModal();
      var left = Math.ceil((n.logoutAt - Date.now()) / 1e3);
      if (left <= 0) {
        if (window.__wbtcUploading) {
          if (modal) modal.$("#updCount").textContent = "0";
          return;
        }
        ended = true;
        return updateForceLogout();
      }
      if (!modal) {
        modal = openModal('<div class="modal-overlay"><div class="modal-card" role="alertdialog" aria-modal="true"><div class="modal-head"><h3>' + I.clock(17) + ' System update</h3></div><div class="modal-body"><p id="updMsg"></p><div class="update-count"><span id="updCount">' + left + '</span><small>seconds left</small></div><p>Please finish what you are doing. You will be logged out automatically, then you can log in again.</p></div><div class="modal-foot">' + (user.role === "superadmin" ? '<button type="button" class="btn btn-ghost small" id="updCancel">Cancel announcement</button>' : "") + '<button type="button" class="btn btn-primary small" id="updNow">Log out now</button></div></div></div>');
        modal.$("#updMsg").textContent = n.message || "The system was updated.";
        modal.$("#updNow").addEventListener("click", function() {
          if (window.__wbtcUploading && !confirm("An upload is still in progress. Log out anyway?")) return;
          ended = true;
          updateForceLogout();
        });
        var cb = modal.$("#updCancel");
        if (cb) cb.addEventListener("click", function() {
          cb.disabled = true;
          D.cancelAnnouncement().then(function() {
            latestNotice = null;
            closeModal();
          });
        });
      } else {
        modal.$("#updCount").textContent = String(left);
      }
    }
    poll();
    setInterval(function() {
      if (Date.now() - lastFetch >= (latestNotice && latestNotice.logoutAt && latestNotice.logoutAt > Date.now() ? 5e3 : 15e3)) poll();
      tick();
    }, 1e3);
  }
  function markActiveNow() {
    try {
      localStorage.setItem(LOGIN_KEY, String(Date.now()));
      localStorage.setItem(ACTIVE_KEY, String(Date.now()));
    } catch (e) {
    }
  }
  function startIdleTimeout(user) {
    watchUpdateNotice(user);
    var limit = (IDLE_MINUTES[user.role] || 30) * 6e4;
    var last = Date.now(), lastWrite = 0, timer = null, ended = false;
    function store(v) {
      try {
        localStorage.setItem(ACTIVE_KEY, String(v));
      } catch (e) {
      }
    }
    function stored() {
      try {
        return Number(localStorage.getItem(ACTIVE_KEY)) || 0;
      } catch (e) {
        return 0;
      }
    }
    function touch() {
      var now = Date.now();
      last = now;
      if (now - lastWrite > 5e3) {
        lastWrite = now;
        store(now);
      }
    }
    var prevStamp = stored();
    var wasExpired = prevStamp && Date.now() - prevStamp >= limit;
    if (!wasExpired) store(last);
    ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click", "wheel"].forEach(function(ev) {
      window.addEventListener(ev, touch, { passive: true, capture: true });
    });
    function expire() {
      if (ended) return;
      ended = true;
      window.__wbtcTimedOut = true;
      if (timer) clearInterval(timer);
      var label = D.roleLabel(user.role);
      var m = openModal(
        '<div class="modal-overlay"><div class="modal-card" role="alertdialog" aria-modal="true"><div class="modal-head"><h3>' + I.clock(17) + ' Session timed out</h3></div><div class="modal-body form-body timeout-msg"><p style="margin:0 0 10px;">This ' + esc(label) + ' has been logged out due to no activities.</p><div class="rev-auto">Thank you \u201C<b>' + esc(usernameOf(user)) + '</b>\u201D <span class="auto">(Automatic)</span></div><div class="rev-auto">Date: <b>' + esc(D.fmtDateTime((/* @__PURE__ */ new Date()).toISOString())) + '</b></div></div><div class="modal-foot"><button type="button" class="btn btn-primary small" id="timeoutClose">Close</button></div></div></div>'
      );
      var leave = function() {
        window.location.href = pathToRoot() + "index.html";
      };
      m.$("#timeoutClose").addEventListener("click", leave);
      D.logout().then(null, function() {
      });
    }
    function check() {
      if (ended) return;
      var latest = Math.max(last, stored());
      if (Date.now() - latest >= limit) expire();
    }
    timer = setInterval(check, 15e3);
    if (wasExpired) expire();
    document.addEventListener("visibilitychange", function() {
      if (!document.hidden) check();
    });
    window.addEventListener("focus", check);
  }
  function runAction(promise, render) {
    promise.then(function(res) {
      if (res && res.ok === false && res.message) window.alert(res.message);
      render();
    });
  }
  function watch(render) {
    D.onChange(function() {
      if (window.__wbtcTimedOut) return;
      if (!D.getCurrentUser()) {
        window.location.href = pathToRoot() + "index.html";
        return;
      }
      render();
    });
  }
  function connectionErrorHTML(message) {
    return `<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;"><div class="card" style="max-width:420px;text-align:center;padding:32px;"><h2 style="font-family:var(--font-display);font-size:18px;margin:0 0 10px;">Can't reach the server</h2><p style="color:var(--sub);font-size:13.5px;line-height:1.6;margin:0 0 16px;">` + esc(message || "Please check your internet connection and try again.") + '</p><button type="button" class="btn btn-red" id="retryBtn">Try again</button> <button type="button" class="btn btn-ghost" id="errLogout">Log out</button></div></div>';
  }
  document.addEventListener("DOMContentLoaded", function() {
    var page = document.body.dataset.page;
    var app = $("#app");
    var start = page === "login" ? initLoginPage : page === "user" ? initUserPage : page === "admin" ? initAdminPage : page === "superadmin" ? initSuperAdminPage : null;
    if (!start) return;
    function boot() {
      if (page !== "login") app.innerHTML = skeletonDashboardHTML();
      D.init().then(start).catch(function(err) {
        app.innerHTML = connectionErrorHTML(err && err.message);
        var retry = $("#retryBtn");
        if (retry) retry.addEventListener("click", boot);
        var el = $("#errLogout");
        if (el) el.addEventListener("click", function() {
          el.disabled = true;
          var go = function() {
            window.location.href = pathToRoot() + "index.html";
          };
          D.logout().then(go, go);
        });
      });
    }
    boot();
  });
})();
