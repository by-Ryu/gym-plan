(function () {
  "use strict";

  const STORAGE_KEY = "frame_gym_planner_v2";
  const DATA = window.GYM_DATA;

  // --- Date helpers (local timezone safe) ---
  function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getWeekDatesMap(baseDate) {
    const day = baseDate.getDay();
    const offsetFromMonday = (day + 6) % 7;
    const monday = new Date(baseDate);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - offsetFromMonday);

    const map = {};
    DATA.WEEKDAYS.forEach((wd, idx) => {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + idx);
      map[wd.key] = {
        weekday: wd,
        date: dt,
        dateKey: formatDateKey(dt)
      };
    });
    return map;
  }

  function formatReadableDate(date) {
    return date.toLocaleDateString(undefined, {
      weekday: "long",
      month: "short",
      day: "numeric"
    });
  }

  function formatRestLabel(sec) {
    if (sec >= 60) {
      const m = Math.floor(sec / 60);
      const r = sec % 60;
      return r ? `${m}m ${r}s` : `${m}m`;
    }
    return `${sec}s`;
  }

  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // --- State ---
  function createDefaultState() {
    return {
      schedule: { ...DATA.DEFAULT_SCHEDULE },
      preferredVariant: {},
      dailyLogs: {},
      theme: window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
    };
  }

  function loadState() {
    const fallback = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return fallback;
      return {
        schedule: { ...fallback.schedule, ...(parsed.schedule || {}) },
        preferredVariant: parsed.preferredVariant || {},
        dailyLogs: parsed.dailyLogs || {},
        theme: parsed.theme === "dark" || parsed.theme === "light" ? parsed.theme : fallback.theme
      };
    } catch (_err) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      // Ignore storage quota errors
    }
  }

  let state = loadState();
  const today = new Date();
  const todayWeekdayKey = today.getDay();
  const weekDates = getWeekDatesMap(today);
  let selectedWeekdayKey = todayWeekdayKey;
  const openCues = new Set();

  const timerState = {
    remainingSec: 0,
    running: false,
    intervalId: null,
    exerciseName: ""
  };

  // --- DOM ---
  const el = {
    weekStripGrid: document.getElementById("week-strip-grid"),
    heroKicker: document.getElementById("hero-kicker"),
    heroWorkoutTitle: document.getElementById("hero-workout-title"),
    heroWorkoutSubtitle: document.getElementById("hero-workout-subtitle"),
    heroMetaRow: document.getElementById("hero-meta-row"),
    counterValue: document.getElementById("counter-value"),
    counterLabel: document.getElementById("counter-label"),
    progressRuleFill: document.getElementById("progress-rule-fill"),
    workoutSection: document.getElementById("workout-section"),
    exerciseList: document.getElementById("exercise-list"),
    restDayCard: document.getElementById("rest-day-card"),
    btnResetDay: document.getElementById("btn-reset-day"),
    btnWeekOverview: document.getElementById("btn-week-overview"),
    btnSettings: document.getElementById("btn-settings"),
    btnTheme: document.getElementById("btn-theme"),
    timerBar: document.getElementById("timer-bar"),
    timerClock: document.getElementById("timer-clock"),
    timerExName: document.getElementById("timer-ex-name"),
    btnTimerAdd: document.getElementById("btn-timer-add"),
    btnTimerToggle: document.getElementById("btn-timer-toggle"),
    btnTimerStop: document.getElementById("btn-timer-stop"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    toast: document.getElementById("toast")
  };

  // --- Helpers ---
  function getDayInfo(weekdayKey) {
    return weekDates[weekdayKey];
  }

  function ensureDailyLog(dateKey) {
    if (!state.dailyLogs[dateKey]) {
      state.dailyLogs[dateKey] = {
        programOverride: null,
        sets: {}
      };
    }
    const log = state.dailyLogs[dateKey];
    if (!log.sets) log.sets = {};
    return log;
  }

  function getEffectiveProgramId(weekdayKey) {
    const info = getDayInfo(weekdayKey);
    const log = state.dailyLogs[info.dateKey];
    if (log && log.programOverride) return log.programOverride;
    return state.schedule[weekdayKey] || "rest";
  }

  function getActiveOption(ex) {
    const preferredId = state.preferredVariant[ex.id];
    return ex.options.find((o) => o.id === preferredId) || ex.options[0];
  }

  function ensureSetStates(log, ex) {
    const existing = Array.isArray(log.sets[ex.id]) ? log.sets[ex.id] : [];
    if (existing.length !== ex.sets) {
      const arr = [];
      for (let i = 0; i < ex.sets; i++) {
        arr.push(Boolean(existing[i]));
      }
      log.sets[ex.id] = arr;
    }
    return log.sets[ex.id];
  }

  function isDayComplete(weekdayKey) {
    const info = getDayInfo(weekdayKey);
    const programId = getEffectiveProgramId(weekdayKey);
    const program = DATA.WORKOUT_PROGRAMS[programId];
    if (!program) return false;
    const log = state.dailyLogs[info.dateKey];
    if (!log || !log.sets) return false;
    return program.exercises.every((ex) => {
      const arr = log.sets[ex.id];
      return Array.isArray(arr) && arr.length === ex.sets && arr.every(Boolean);
    });
  }

  // --- Toast ---
  let toastTimeout = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2400);
  }

  // --- Audio & Rest Timer ---
  function playTimerChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [0, 0.22].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime + offset);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.2);
      });
    } catch (_err) {
      // Ignore audio errors
    }
  }

  function startRestTimer(seconds, exerciseName) {
    clearInterval(timerState.intervalId);
    timerState.remainingSec = seconds;
    timerState.running = true;
    timerState.exerciseName = exerciseName || "";
    renderTimerBar();

    timerState.intervalId = setInterval(() => {
      if (!timerState.running) return;
      timerState.remainingSec -= 1;
      if (timerState.remainingSec <= 0) {
        timerState.remainingSec = 0;
        timerState.running = false;
        clearInterval(timerState.intervalId);
        renderTimerBar();
        playTimerChime();
        showToast(`Rest done — ${timerState.exerciseName}`);
        return;
      }
      renderTimerBar();
    }, 1000);
  }

  function renderTimerBar() {
    if (timerState.remainingSec <= 0 && !timerState.running && el.timerBar.classList.contains("hidden")) {
      return;
    }
    el.timerBar.classList.remove("hidden");
    el.timerClock.textContent = formatClock(timerState.remainingSec);
    el.timerExName.textContent = timerState.remainingSec === 0
      ? `Next set: ${timerState.exerciseName}`
      : timerState.exerciseName;
    if (timerState.remainingSec <= 0) {
      el.btnTimerToggle.classList.add("hidden");
    } else {
      el.btnTimerToggle.classList.remove("hidden");
      el.btnTimerToggle.textContent = timerState.running ? "Pause" : "Resume";
    }
  }

  // --- Render Week Strip ---
  function renderWeekStrip() {
    el.weekStripGrid.innerHTML = "";
    DATA.WEEKDAYS.forEach((wd) => {
      const programId = getEffectiveProgramId(wd.key);
      const isRest = programId === "rest" || !DATA.WORKOUT_PROGRAMS[programId];
      const isToday = wd.key === todayWeekdayKey;
      const isSelected = wd.key === selectedWeekdayKey;
      const done = isDayComplete(wd.key);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = [
        "day-tab",
        isSelected ? "is-selected" : "",
        isToday ? "is-today" : "",
        isRest ? "is-rest" : ""
      ].filter(Boolean).join(" ");

      const label = isRest ? "Rest" : DATA.WORKOUT_PROGRAMS[programId].shortName;
      btn.innerHTML = `
        <div class="day-tab-top">
          <span class="day-tab-name">${escapeHtml(wd.short)}${isToday ? " · TODAY" : ""}</span>
          ${done ? '<span class="day-tab-check" aria-label="Completed">✓</span>' : ""}
        </div>
        <span class="day-tab-focus">${escapeHtml(label)}</span>
      `;
      btn.addEventListener("click", () => {
        selectedWeekdayKey = wd.key;
        renderAll();
      });
      el.weekStripGrid.appendChild(btn);
    });
  }

  // --- Render Main Day ---
  function renderDay() {
    const info = getDayInfo(selectedWeekdayKey);
    const log = ensureDailyLog(info.dateKey);
    const programId = getEffectiveProgramId(selectedWeekdayKey);
    const program = DATA.WORKOUT_PROGRAMS[programId];
    const isToday = selectedWeekdayKey === todayWeekdayKey;

    const dateStr = formatReadableDate(info.date).toUpperCase();
    el.heroKicker.textContent = isToday ? `${dateStr} — TODAY` : dateStr;
    el.heroKicker.className = `day-kicker${isToday ? " is-today" : ""}`;

    if (!program) {
      const restTip = DATA.REST_DAY_TIPS[selectedWeekdayKey] || {
        title: "Rest & Recovery",
        subtitle: "Growth happens between workouts. Keep food and sleep consistent.",
        checklist: [
          "Walk 7,000–10,000 light steps.",
          "Hit ~160g protein and stay in a slight calorie surplus.",
          "Get 7–9 hours of sleep."
        ]
      };

      el.heroWorkoutTitle.textContent = restTip.title;
      el.heroWorkoutSubtitle.textContent = restTip.subtitle;
      el.heroMetaRow.innerHTML = `
        <span>RECOVERY DAY</span>
        ${!isToday ? '<button type="button" class="text-action" id="btn-jump-today">← Back to Today</button>' : ""}
      `;
      el.counterValue.textContent = "REST";
      el.counterLabel.textContent = "NO LIFTING";
      el.progressRuleFill.style.width = "0%";

      const jumpBtn = document.getElementById("btn-jump-today");
      if (jumpBtn) {
        jumpBtn.addEventListener("click", () => {
          selectedWeekdayKey = todayWeekdayKey;
          renderAll();
        });
      }

      el.workoutSection.classList.add("hidden");
      el.restDayCard.classList.remove("hidden");

      const overrideBtns = Object.values(DATA.WORKOUT_PROGRAMS)
        .map((p) => `<button type="button" class="outline-btn" data-override-prog="${escapeHtml(p.id)}">${escapeHtml(p.shortName)}</button>`)
        .join("");

      el.restDayCard.innerHTML = `
        <ol class="rest-list">
          ${restTip.checklist.map((item, i) => `
            <li>
              <span class="rest-num">0${i + 1}</span>
              <span>${escapeHtml(item)}</span>
            </li>
          `).join("")}
        </ol>
        <p class="rest-override-label">Train anyway today:</p>
        <div class="rest-override-links">${overrideBtns}</div>
      `;

      el.restDayCard.querySelectorAll("[data-override-prog]").forEach((btn) => {
        btn.addEventListener("click", () => {
          log.programOverride = btn.getAttribute("data-override-prog");
          saveState();
          renderAll();
        });
      });
      return;
    }

    // Workout day
    el.restDayCard.classList.add("hidden");
    el.workoutSection.classList.remove("hidden");
    el.heroWorkoutTitle.textContent = program.title;
    el.heroWorkoutSubtitle.textContent = program.subtitle;

    const hasOverride = Boolean(log.programOverride);
    el.heroMetaRow.innerHTML = `
      <span>${escapeHtml(program.duration)}</span>
      <span>·</span>
      <span>${escapeHtml(program.focusTags.join(" / "))}</span>
      ${!isToday ? '<span>·</span><button type="button" class="text-action" id="btn-jump-today">← Back to Today</button>' : ""}
      ${hasOverride ? '<span>·</span><button type="button" class="text-action" id="btn-revert-rest">Revert to Rest</button>' : ""}
    `;

    const jumpBtn = document.getElementById("btn-jump-today");
    if (jumpBtn) {
      jumpBtn.addEventListener("click", () => {
        selectedWeekdayKey = todayWeekdayKey;
        renderAll();
      });
    }

    const revertBtn = document.getElementById("btn-revert-rest");
    if (revertBtn) {
      revertBtn.addEventListener("click", () => {
        log.programOverride = null;
        saveState();
        renderAll();
      });
    }

    el.exerciseList.innerHTML = "";
    let completedExercises = 0;

    program.exercises.forEach((ex, idx) => {
      const activeOption = getActiveOption(ex);
      const setStates = ensureSetStates(log, ex);
      const allSetsDone = setStates.every(Boolean);
      if (allSetsDone) completedExercises += 1;

      const isCueOpen = openCues.has(ex.id);
      const otherOptions = ex.options.filter((o) => o.id !== activeOption.id);

      const altsHtml = otherOptions
        .map((opt) => `<button type="button" class="alt-btn" data-swap-opt="${escapeHtml(opt.id)}">${escapeHtml(opt.name)}</button>`)
        .join('<span class="alt-sep">·</span>');

      const setSquaresHtml = setStates
        .map((done, sIdx) => `
          <button type="button" class="set-sq${done ? " is-done" : ""}" data-set-idx="${sIdx}" aria-label="Set ${sIdx + 1}" aria-pressed="${done}">
            ${sIdx + 1}
          </button>
        `)
        .join("");

      const row = document.createElement("article");
      row.className = `ex-row${allSetsDone ? " is-done" : ""}`;
      row.innerHTML = `
        <div class="ex-check-col">
          <button type="button" class="ex-check-box${allSetsDone ? " is-checked" : ""}" data-toggle-ex="${escapeHtml(ex.id)}" aria-label="Mark ${escapeHtml(activeOption.name)} done" aria-pressed="${allSetsDone}">
            ${allSetsDone ? "✓" : ""}
          </button>
          <span class="ex-index">${String(idx + 1).padStart(2, "0")}</span>
        </div>

        <div class="ex-main-col">
          <div class="ex-headline">
            <h2 class="ex-name">${escapeHtml(activeOption.name)}</h2>
            <span class="ex-tag">${escapeHtml(ex.muscle)} · ${escapeHtml(activeOption.equipment)}</span>
            <button type="button" class="cue-toggle" data-toggle-cue="${escapeHtml(ex.id)}">${isCueOpen ? "Hide cue" : "Form cue"}</button>
          </div>
          <div class="ex-alts">
            <span class="ex-alts-label">Alt:</span>${altsHtml}
          </div>
          ${isCueOpen ? `<div class="ex-cue-note">${escapeHtml(activeOption.cue)}</div>` : ""}
        </div>

        <div class="ex-sets-col">
          <div class="ex-target">${ex.sets} × ${ex.repMin}–${ex.repMax}</div>
          <div class="set-squares">${setSquaresHtml}</div>
        </div>

        <div class="ex-rest-col">
          <button type="button" class="rest-trigger" data-start-rest="${ex.restSec}" title="Start rest timer">
            ${escapeHtml(formatRestLabel(ex.restSec))}
          </button>
        </div>
      `;

      // Toggle whole exercise done
      row.querySelector(`[data-toggle-ex]`).addEventListener("click", () => {
        const nextVal = !allSetsDone;
        log.sets[ex.id] = Array(ex.sets).fill(nextVal);
        saveState();
        renderAll();
      });

      // Toggle individual set square
      row.querySelectorAll("[data-set-idx]").forEach((sq) => {
        sq.addEventListener("click", () => {
          const sIdx = Number(sq.getAttribute("data-set-idx"));
          setStates[sIdx] = !setStates[sIdx];
          if (setStates[sIdx]) {
            startRestTimer(ex.restSec, activeOption.name);
          }
          saveState();
          renderAll();
        });
      });

      // Swap alternative directly on click
      row.querySelectorAll("[data-swap-opt]").forEach((altBtn) => {
        altBtn.addEventListener("click", () => {
          const optId = altBtn.getAttribute("data-swap-opt");
          state.preferredVariant[ex.id] = optId;
          saveState();
          renderDay();
          const chosen = ex.options.find((o) => o.id === optId);
          if (chosen) showToast(`Swapped to ${chosen.name}`);
        });
      });

      // Toggle form cue
      row.querySelector(`[data-toggle-cue]`).addEventListener("click", () => {
        if (openCues.has(ex.id)) openCues.delete(ex.id);
        else openCues.add(ex.id);
        renderDay();
      });

      // Rest button
      row.querySelector(`[data-start-rest]`).addEventListener("click", () => {
        startRestTimer(ex.restSec, activeOption.name);
      });

      el.exerciseList.appendChild(row);
    });

    const total = program.exercises.length;
    el.counterValue.textContent = `${completedExercises}/${total}`;
    el.counterLabel.textContent = completedExercises === total ? "DONE TODAY" : "EXERCISES";
    el.progressRuleFill.style.width = `${total > 0 ? Math.round((completedExercises / total) * 100) : 0}%`;
  }

  // --- Modals ---
  function openModal(title, html, onMount) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = html;
    el.modalBackdrop.classList.remove("hidden");
    if (typeof onMount === "function") onMount();
  }

  function closeModal() {
    el.modalBackdrop.classList.add("hidden");
    el.modalBody.innerHTML = "";
  }

  function openWeekModal() {
    const html = Object.values(DATA.WORKOUT_PROGRAMS)
      .map((prog) => {
        const items = prog.exercises
          .map((ex) => {
            const active = getActiveOption(ex);
            const alts = ex.options
              .filter((o) => o.id !== active.id)
              .map((o) => o.name)
              .join(" / ");
            return `<li><strong>${escapeHtml(active.name)}</strong> (${ex.sets}×${ex.repMin}–${ex.repMax}) — <em>Alt: ${escapeHtml(alts)}</em></li>`;
          })
          .join("");
        return `
          <div class="week-block">
            <h3>${escapeHtml(prog.shortName)} — ${escapeHtml(prog.title)}</h3>
            <ul>${items}</ul>
          </div>
        `;
      })
      .join("");

    openModal("Full 4-Day Split", html);
  }

  function openEditDaysModal() {
    const choices = [
      { id: "rest", label: "Rest" },
      ...Object.values(DATA.WORKOUT_PROGRAMS).map((p) => ({
        id: p.id,
        label: `${p.shortName} — ${p.title}`
      }))
    ];

    const rows = DATA.WEEKDAYS.map((wd) => {
      const curr = state.schedule[wd.key] || "rest";
      const opts = choices
        .map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === curr ? "selected" : ""}>${escapeHtml(c.label)}</option>`)
        .join("");
      return `
        <div class="sched-row">
          <strong>${escapeHtml(wd.full)}</strong>
          <select data-sched-day="${wd.key}">${opts}</select>
        </div>
      `;
    }).join("");

    const html = `
      <div>${rows}</div>
      <div class="modal-actions">
        <button type="button" class="solid-btn" id="btn-save-schedule">Save Schedule</button>
        <button type="button" class="outline-btn" id="btn-default-schedule">Reset Default</button>
      </div>
    `;

    openModal("Edit Workout Days", html, () => {
      document.getElementById("btn-save-schedule").addEventListener("click", () => {
        el.modalBody.querySelectorAll("[data-sched-day]").forEach((sel) => {
          state.schedule[Number(sel.getAttribute("data-sched-day"))] = sel.value;
        });
        saveState();
        renderAll();
        closeModal();
        showToast("Schedule updated");
      });

      document.getElementById("btn-default-schedule").addEventListener("click", () => {
        state.schedule = { ...DATA.DEFAULT_SCHEDULE };
        saveState();
        renderAll();
        closeModal();
        showToast("Reset to Mon / Tue / Thu / Fri");
      });
    });
  }

  // --- Events ---
  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    el.btnTheme.setAttribute("aria-pressed", String(isDark));
    el.btnTheme.querySelector(".theme-toggle-label").textContent = isDark ? "Light Mode" : "Night Mode";
    el.btnTheme.querySelector(".theme-toggle-icon").textContent = isDark ? "☀" : "◐";
    el.btnTheme.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to night mode");
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", isDark ? "#171816" : "#f5f4ef");
  }

  function bindEvents() {
    el.btnResetDay.addEventListener("click", () => {
      const info = getDayInfo(selectedWeekdayKey);
      const log = ensureDailyLog(info.dateKey);
      log.sets = {};
      saveState();
      renderAll();
      showToast("Cleared today");
    });

    el.btnWeekOverview.addEventListener("click", openWeekModal);
    el.btnSettings.addEventListener("click", openEditDaysModal);
    el.btnTheme.addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      saveState();
      applyTheme(state.theme);
    });
    el.btnCloseModal.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.modalBackdrop.classList.contains("hidden")) {
        closeModal();
      }
    });

    el.btnTimerAdd.addEventListener("click", () => {
      timerState.remainingSec += 15;
      renderTimerBar();
    });

    el.btnTimerToggle.addEventListener("click", () => {
      if (timerState.remainingSec <= 0) return;
      timerState.running = !timerState.running;
      renderTimerBar();
    });

    el.btnTimerStop.addEventListener("click", () => {
      clearInterval(timerState.intervalId);
      timerState.running = false;
      timerState.remainingSec = 0;
      el.timerBar.classList.add("hidden");
    });
  }

  function renderAll() {
    renderWeekStrip();
    renderDay();
  }

  bindEvents();
  applyTheme(state.theme);
  renderAll();
})();
