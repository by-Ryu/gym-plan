(function () {
  "use strict";

  const STORAGE_KEY = "frame_gym_planner_v1";
  const DATA = window.GYM_DATA;

  // --- Date helpers (local timezone safe) ---
  function formatDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getWeekDatesMap(baseDate) {
    const day = baseDate.getDay(); // 0 Sun .. 6 Sat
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

  function formatDuration(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mins = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // --- State persistence ---
  function createDefaultState() {
    return {
      schedule: { ...DATA.DEFAULT_SCHEDULE },
      preferredVariant: {},
      exerciseHistory: {},
      dailyLogs: {},
      weightLog: [],
      proteinGoalG: DATA.USER_PROFILE.proteinGoalG,
      startWeightKg: DATA.USER_PROFILE.startWeightKg,
      tipIndex: 0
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
        ...fallback,
        ...parsed,
        schedule: { ...fallback.schedule, ...(parsed.schedule || {}) },
        preferredVariant: parsed.preferredVariant || {},
        exerciseHistory: parsed.exerciseHistory || {},
        dailyLogs: parsed.dailyLogs || {},
        weightLog: Array.isArray(parsed.weightLog) ? parsed.weightLog : []
      };
    } catch (_err) {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_err) {
      showToast("Could not save to localStorage (storage full or blocked).");
    }
  }

  // --- Runtime variables ---
  let state = loadState();
  const today = new Date();
  const todayWeekdayKey = today.getDay();
  const todayDateKey = formatDateKey(today);
  const weekDates = getWeekDatesMap(today);
  let selectedWeekdayKey = todayWeekdayKey;
  const expandedSwaps = new Set();

  // Timer state
  const timerState = {
    remainingSec: 0,
    running: false,
    intervalId: null,
    exerciseName: ""
  };

  // --- DOM references ---
  const el = {
    streakLabel: document.getElementById("streak-label"),
    weekStripGrid: document.getElementById("week-strip-grid"),
    heroDayBadge: document.getElementById("hero-day-badge"),
    heroDateLabel: document.getElementById("hero-date-label"),
    heroWorkoutTitle: document.getElementById("hero-workout-title"),
    heroWorkoutSubtitle: document.getElementById("hero-workout-subtitle"),
    heroMetaRow: document.getElementById("hero-meta-row"),
    progressRingCircle: document.getElementById("progress-ring-circle"),
    ringPercent: document.getElementById("ring-percent"),
    ringSets: document.getElementById("ring-sets"),
    exerciseList: document.getElementById("exercise-list"),
    restDayCard: document.getElementById("rest-day-card"),
    workoutFooter: document.getElementById("workout-footer"),
    footerStatusTitle: document.getElementById("footer-status-title"),
    footerStatusSub: document.getElementById("footer-status-sub"),
    btnResetDay: document.getElementById("btn-reset-day"),
    btnFinishWorkout: document.getElementById("btn-finish-workout"),
    proteinBadge: document.getElementById("protein-badge"),
    proteinDisplay: document.getElementById("protein-display"),
    proteinProgressbar: document.getElementById("protein-progressbar"),
    proteinMeterFill: document.getElementById("protein-meter-fill"),
    habitList: document.getElementById("habit-list"),
    latestWeightBadge: document.getElementById("latest-weight-badge"),
    weightInput: document.getElementById("weight-input"),
    btnLogWeight: document.getElementById("btn-log-weight"),
    weightSparkline: document.getElementById("weight-sparkline"),
    sparklineCaption: document.getElementById("sparkline-caption"),
    coachTipText: document.getElementById("coach-tip-text"),
    btnNextTip: document.getElementById("btn-next-tip"),
    timerBar: document.getElementById("timer-bar"),
    timerClock: document.getElementById("timer-clock"),
    timerExName: document.getElementById("timer-ex-name"),
    btnTimerAdd: document.getElementById("btn-timer-add"),
    btnTimerToggle: document.getElementById("btn-timer-toggle"),
    btnTimerStop: document.getElementById("btn-timer-stop"),
    btnWeekOverview: document.getElementById("btn-week-overview"),
    btnSettings: document.getElementById("btn-settings"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    toast: document.getElementById("toast")
  };

  // --- Helpers for daily log ---
  function getDayInfo(weekdayKey) {
    return weekDates[weekdayKey];
  }

  function ensureDailyLog(dateKey) {
    if (!state.dailyLogs[dateKey]) {
      state.dailyLogs[dateKey] = {
        programOverride: null,
        sets: {},
        completedProgramId: null,
        proteinG: 0,
        habits: { surplus: false, creatine: false, sleep: false }
      };
    }
    const log = state.dailyLogs[dateKey];
    if (!log.sets) log.sets = {};
    if (!log.habits) log.habits = { surplus: false, creatine: false, sleep: false };
    if (typeof log.proteinG !== "number") log.proteinG = 0;
    return log;
  }

  function getEffectiveProgramId(weekdayKey) {
    const info = getDayInfo(weekdayKey);
    const log = state.dailyLogs[info.dateKey];
    if (log && log.programOverride) {
      return log.programOverride;
    }
    return state.schedule[weekdayKey] || "rest";
  }

  function getActiveOption(ex) {
    const preferredId = state.preferredVariant[ex.id];
    return ex.options.find((o) => o.id === preferredId) || ex.options[0];
  }

  function ensureExerciseSetLogs(log, ex) {
    if (!Array.isArray(log.sets[ex.id]) || log.sets[ex.id].length !== ex.sets) {
      const existing = Array.isArray(log.sets[ex.id]) ? log.sets[ex.id] : [];
      const arr = [];
      for (let i = 0; i < ex.sets; i++) {
        arr.push(
          existing[i] || {
            done: false,
            weight: "",
            reps: ""
          }
        );
      }
      log.sets[ex.id] = arr;
    }
    return log.sets[ex.id];
  }

  function countCompletedWorkouts() {
    return Object.values(state.dailyLogs).filter((l) => Boolean(l && l.completedProgramId)).length;
  }

  // --- Audio chime for rest timer ---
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
        gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.2);
      });
    } catch (_err) {
      // Ignore audio errors when blocked by browser autoplay policy
    }
  }

  // --- Toast ---
  let toastTimeout = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2800);
  }

  // --- Timer controls ---
  function startRestTimer(seconds, exerciseName) {
    clearInterval(timerState.intervalId);
    timerState.remainingSec = seconds;
    timerState.running = true;
    timerState.exerciseName = exerciseName || "Between sets";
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
        showToast(`Rest done — hit your next set of ${timerState.exerciseName}!`);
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
    el.timerClock.textContent = formatDuration(timerState.remainingSec);
    el.timerExName.textContent = timerState.remainingSec === 0
      ? `Ready for ${timerState.exerciseName}`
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
      const info = getDayInfo(wd.key);
      const programId = getEffectiveProgramId(wd.key);
      const isRest = programId === "rest" || !DATA.WORKOUT_PROGRAMS[programId];
      const log = state.dailyLogs[info.dateKey];
      const isCompleted = Boolean(log && log.completedProgramId);
      const isToday = wd.key === todayWeekdayKey;
      const isSelected = wd.key === selectedWeekdayKey;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = [
        "day-tab",
        isSelected ? "is-selected" : "",
        isToday ? "is-today" : "",
        isRest ? "is-rest" : "",
        isCompleted ? "is-completed" : ""
      ].filter(Boolean).join(" ");

      const focusLabel = isRest ? "Rest Day" : DATA.WORKOUT_PROGRAMS[programId].shortName;
      btn.innerHTML = `
        <div class="day-tab-top">
          <span class="day-tab-name">${escapeHtml(wd.short)}</span>
          ${isToday ? '<span class="day-tab-today">Today</span>' : ""}
        </div>
        <span class="day-tab-focus">${escapeHtml(focusLabel)}</span>
      `;
      btn.addEventListener("click", () => {
        selectedWeekdayKey = wd.key;
        renderAll();
      });
      el.weekStripGrid.appendChild(btn);
    });
  }

  // --- Render Main Day Column ---
  function renderDayColumn() {
    const info = getDayInfo(selectedWeekdayKey);
    const log = ensureDailyLog(info.dateKey);
    const programId = getEffectiveProgramId(selectedWeekdayKey);
    const program = DATA.WORKOUT_PROGRAMS[programId];
    const isToday = selectedWeekdayKey === todayWeekdayKey;

    el.heroDayBadge.textContent = isToday ? "TODAY'S PLAN" : `${info.weekday.full.toUpperCase()} PLAN`;
    el.heroDayBadge.className = isToday ? "badge badge-accent" : "badge badge-sky";
    el.heroDateLabel.textContent = formatReadableDate(info.date);

    if (!program) {
      // Rest day view
      const restTip = DATA.REST_DAY_TIPS[selectedWeekdayKey] || {
        title: "Recovery & Lean Bulk Day",
        subtitle: "Muscles grow outside the gym—keep protein and sleep steady.",
        checklist: [
          "Walk 7,000–10,000 light steps for blood flow.",
          `Hit your ${state.proteinGoalG} g protein target and stay in a slight surplus.`,
          "Get 7–9 hours of sleep."
        ]
      };

      el.heroWorkoutTitle.textContent = restTip.title;
      el.heroWorkoutSubtitle.textContent = restTip.subtitle;
      el.heroMetaRow.innerHTML = `
        <span class="meta-pill"><strong>Type:</strong> Rest &amp; Recovery</span>
        <span class="meta-pill"><strong>Protein Target:</strong> ${state.proteinGoalG} g</span>
        <span class="meta-pill"><strong>Steps:</strong> 7,000–10,000</span>
        ${!isToday ? '<button type="button" class="chip-btn" id="btn-jump-today-rest">← Back to Today</button>' : ""}
      `;
      const jumpTodayRestBtn = document.getElementById("btn-jump-today-rest");
      if (jumpTodayRestBtn) {
        jumpTodayRestBtn.addEventListener("click", () => {
          selectedWeekdayKey = todayWeekdayKey;
          renderAll();
        });
      }
      updateProgressRing(1, 1, "REST");

      el.exerciseList.classList.add("hidden");
      el.exerciseList.innerHTML = "";
      el.workoutFooter.classList.add("hidden");
      el.restDayCard.classList.remove("hidden");

      const overrideButtons = Object.values(DATA.WORKOUT_PROGRAMS)
        .map(
          (prog) =>
            `<button type="button" class="btn btn-ghost" data-override-prog="${escapeHtml(prog.id)}">Do ${escapeHtml(prog.shortName)} Today</button>`
        )
        .join("");

      el.restDayCard.innerHTML = `
        <h3>What to focus on today</h3>
        <p>${escapeHtml(restTip.subtitle)}</p>
        <ul class="rest-checklist">
          ${restTip.checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ul>
        <div class="rest-override-box">
          <h4>Going to the gym anyway?</h4>
          <div class="rest-override-actions">${overrideButtons}</div>
        </div>
      `;

      el.restDayCard.querySelectorAll("[data-override-prog]").forEach((btn) => {
        btn.addEventListener("click", () => {
          log.programOverride = btn.getAttribute("data-override-prog");
          saveState();
          renderAll();
          showToast("Loaded workout for this day.");
        });
      });
      return;
    }

    // Workout day view
    el.restDayCard.classList.add("hidden");
    el.exerciseList.classList.remove("hidden");
    el.workoutFooter.classList.remove("hidden");

    el.heroWorkoutTitle.textContent = program.title;
    el.heroWorkoutSubtitle.textContent = program.subtitle;

    const hasOverride = Boolean(log.programOverride);
    const focusTagsHtml = program.focusTags
      .map((tag) => `<span class="meta-pill"><strong>Focus:</strong> ${escapeHtml(tag)}</span>`)
      .join("");
    el.heroMetaRow.innerHTML = `
      <span class="meta-pill"><strong>Est. Time:</strong> ${escapeHtml(program.duration)}</span>
      <span class="meta-pill"><strong>Exercises:</strong> ${program.exercises.length}</span>
      ${focusTagsHtml}
      ${!isToday ? '<button type="button" class="chip-btn" id="btn-jump-today">← Back to Today</button>' : ""}
      ${hasOverride ? '<button type="button" class="chip-btn chip-muted" id="btn-revert-rest">Revert to Rest Day</button>' : ""}
    `;

    const jumpTodayBtn = document.getElementById("btn-jump-today");
    if (jumpTodayBtn) {
      jumpTodayBtn.addEventListener("click", () => {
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

    // Render exercise cards
    el.exerciseList.innerHTML = "";
    let totalSets = 0;
    let doneSets = 0;

    program.exercises.forEach((ex, idx) => {
      const activeOption = getActiveOption(ex);
      const setLogs = ensureExerciseSetLogs(log, ex);
      const completedCount = setLogs.filter((s) => s.done).length;
      const exComplete = completedCount === ex.sets;
      totalSets += ex.sets;
      doneSets += completedCount;

      const hist = state.exerciseHistory[ex.id];
      const isSwapOpen = expandedSwaps.has(ex.id);
      const repRangeLabel = `${ex.sets} sets × ${ex.repMin}–${ex.repMax} reps`;
      const restLabel = ex.restSec >= 60
        ? `${Math.floor(ex.restSec / 60)}m${ex.restSec % 60 ? ` ${ex.restSec % 60}s` : ""}`
        : `${ex.restSec}s`;

      // Check if prior session hit top of rep range for progression nudge
      const isFromToday = Boolean(hist && hist.dateKey === info.dateKey);
      const readyToLevelUp = Boolean(hist && !isFromToday && Number(hist.reps) >= ex.repMax);

      const card = document.createElement("article");
      card.className = `exercise-card${exComplete ? " is-complete" : ""}`;

      const swapOptionsHtml = ex.options
        .map((opt) => {
          const activeClass = opt.id === activeOption.id ? "is-active" : "";
          return `
            <button type="button" class="swap-option-btn ${activeClass}" data-ex-id="${escapeHtml(ex.id)}" data-opt-id="${escapeHtml(opt.id)}">
              <strong>${escapeHtml(opt.name)}</strong>
              <span>${escapeHtml(opt.equipment)}</span>
            </button>
          `;
        })
        .join("");

      const historyPrefix = isFromToday ? "Logged today" : "Last";
      const lastHistoryHtml = hist
        ? `<span class="ex-history-text">${historyPrefix} (${escapeHtml(hist.optionName)}): <strong>${escapeHtml(hist.weight)} kg × ${escapeHtml(hist.reps)}</strong></span>`
        : `<span class="ex-history-text">First time logging — start smooth and aim for <strong>${ex.repMin}–${ex.repMax} reps</strong>.</span>`;

      const levelUpHtml = readyToLevelUp
        ? `<span class="badge badge-amber">Hit top reps last time — try +2–2.5 kg</span>`
        : "";

      const setBoxesHtml = setLogs
        .map((s, sIdx) => {
          const placeholderW = hist && hist.weight ? hist.weight : "kg";
          const placeholderR = hist && hist.reps ? hist.reps : String(ex.repMin);
          return `
            <div class="set-box ${s.done ? "is-done" : ""}">
              <button type="button" class="set-check-btn" data-toggle-set="${escapeHtml(ex.id)}:${sIdx}" aria-pressed="${s.done}">
                <span class="set-check-circle">${s.done ? "✓" : ""}</span>
                <span>Set ${sIdx + 1}</span>
              </button>
              <div class="set-inputs">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  class="set-input"
                  aria-label="Set ${sIdx + 1} weight in kg"
                  placeholder="${escapeHtml(placeholderW)}"
                  value="${escapeHtml(s.weight)}"
                  data-set-field="weight"
                  data-ex-id="${escapeHtml(ex.id)}"
                  data-set-idx="${sIdx}"
                />
                <span class="set-sep">×</span>
                <input
                  type="number"
                  step="1"
                  min="0"
                  class="set-input"
                  aria-label="Set ${sIdx + 1} reps"
                  placeholder="${escapeHtml(placeholderR)}"
                  value="${escapeHtml(s.reps)}"
                  data-set-field="reps"
                  data-ex-id="${escapeHtml(ex.id)}"
                  data-set-idx="${sIdx}"
                />
              </div>
            </div>
          `;
        })
        .join("");

      card.innerHTML = `
        <div class="ex-header">
          <div>
            <div class="ex-index-row">
              <span class="ex-number">EXERCISE ${idx + 1}</span>
              <span class="ex-muscle-tag">${escapeHtml(ex.muscle)}</span>
              <span class="ex-eq-badge">${escapeHtml(activeOption.equipment)}</span>
            </div>
            <h3 class="ex-title">${escapeHtml(activeOption.name)}</h3>
            <div class="ex-prescription">
              <span><strong>${escapeHtml(repRangeLabel)}</strong></span>
              <span>•</span>
              <span>Rest: <strong>${escapeHtml(restLabel)}</strong></span>
              <span>•</span>
              <span>${completedCount}/${ex.sets} sets done</span>
            </div>
          </div>
          <div class="ex-header-actions">
            <button type="button" class="swap-toggle-btn" data-swap-toggle="${escapeHtml(ex.id)}" aria-expanded="${isSwapOpen}">
              ⇄ Swap (${ex.options.length})
            </button>
            <button type="button" class="chip-btn" data-start-rest="${ex.restSec}" data-ex-name="${escapeHtml(activeOption.name)}">
              ⏱ ${escapeHtml(restLabel)}
            </button>
          </div>
        </div>

        <div class="ex-cue-box">
          <strong>Form &amp; Frame Cue:</strong> ${escapeHtml(activeOption.cue)} <em>(${escapeHtml(ex.note)})</em>
        </div>

        <div class="ex-swap-panel ${isSwapOpen ? "" : "hidden"}" id="swap-panel-${escapeHtml(ex.id)}">
          <p class="swap-panel-title">Choose your preferred Free Weight / Machine variation (saved for future weeks):</p>
          <div class="swap-options-grid">${swapOptionsHtml}</div>
        </div>

        <div class="ex-history-row">
          ${lastHistoryHtml}
          ${levelUpHtml}
        </div>

        <div class="ex-sets-grid">${setBoxesHtml}</div>
      `;

      // Wire events inside card
      card.querySelector(`[data-swap-toggle="${ex.id}"]`).addEventListener("click", () => {
        if (expandedSwaps.has(ex.id)) {
          expandedSwaps.delete(ex.id);
        } else {
          expandedSwaps.add(ex.id);
        }
        renderDayColumn();
      });

      card.querySelector(`[data-start-rest]`).addEventListener("click", () => {
        startRestTimer(ex.restSec, activeOption.name);
      });

      card.querySelectorAll(".swap-option-btn").forEach((optBtn) => {
        optBtn.addEventListener("click", () => {
          const optId = optBtn.getAttribute("data-opt-id");
          state.preferredVariant[ex.id] = optId;
          expandedSwaps.delete(ex.id);
          saveState();
          renderDayColumn();
          const chosen = ex.options.find((o) => o.id === optId);
          showToast(`Swapped to ${chosen ? chosen.name : "alternative"}.`);
        });
      });

      card.querySelectorAll("[data-toggle-set]").forEach((setBtn) => {
        setBtn.addEventListener("click", () => {
          const sIdx = Number(setBtn.getAttribute("data-toggle-set").split(":")[1]);
          const targetSet = setLogs[sIdx];
          targetSet.done = !targetSet.done;

          // Auto-fill from previous set or history when checking off quickly
          if (targetSet.done) {
            const prevSet = sIdx > 0 ? setLogs[sIdx - 1] : null;
            if (!targetSet.weight) {
              if (prevSet && prevSet.weight) targetSet.weight = prevSet.weight;
              else if (hist && hist.weight) targetSet.weight = hist.weight;
            }
            if (!targetSet.reps) {
              if (prevSet && prevSet.reps) targetSet.reps = prevSet.reps;
              else if (hist && hist.reps) targetSet.reps = hist.reps;
              else targetSet.reps = String(ex.repMin);
            }
            updateExerciseHistoryFromDay(ex, activeOption, setLogs, info.dateKey);
            startRestTimer(ex.restSec, activeOption.name);
          }

          saveState();
          renderAll();
        });
      });

      card.querySelectorAll("[data-set-field]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const sIdx = Number(inp.getAttribute("data-set-idx"));
          const field = inp.getAttribute("data-set-field");
          setLogs[sIdx][field] = inp.value.trim();
          if (setLogs[sIdx].done) {
            updateExerciseHistoryFromDay(ex, activeOption, setLogs, info.dateKey);
          }
          saveState();
        });
      });

      el.exerciseList.appendChild(card);
    });

    // Update ring & footer
    updateProgressRing(doneSets, totalSets);
    const isCompleted = Boolean(log.completedProgramId === program.id);
    if (isCompleted) {
      el.footerStatusTitle.textContent = "Session completed! Great work.";
      el.footerStatusSub.textContent = "Eat your post-workout meal and hit your protein target.";
      el.btnFinishWorkout.textContent = "Completed ✓";
    } else if (doneSets === totalSets && totalSets > 0) {
      el.footerStatusTitle.textContent = "All sets checked off!";
      el.footerStatusSub.textContent = "Hit Finish Workout to lock in this session and save PRs.";
      el.btnFinishWorkout.textContent = "Finish Workout";
    } else {
      el.footerStatusTitle.textContent = `${doneSets} of ${totalSets} sets logged`;
      el.footerStatusSub.textContent = "Tap any Set to check it off and start your rest timer.";
      el.btnFinishWorkout.textContent = "Finish Workout";
    }
  }

  function updateExerciseHistoryFromDay(ex, activeOption, setLogs, dateKey) {
    const doneWithData = setLogs.filter((s) => s.done && s.weight !== "" && s.reps !== "");
    if (doneWithData.length === 0) return;

    // Store the best/heaviest completed set (or last completed set)
    let best = doneWithData[0];
    doneWithData.forEach((s) => {
      const w = parseFloat(s.weight) || 0;
      const bw = parseFloat(best.weight) || 0;
      const r = parseInt(s.reps, 10) || 0;
      const br = parseInt(best.reps, 10) || 0;
      if (w > bw || (w === bw && r >= br)) {
        best = s;
      }
    });

    state.exerciseHistory[ex.id] = {
      optionId: activeOption.id,
      optionName: activeOption.name,
      weight: best.weight,
      reps: best.reps,
      dateKey
    };
  }

  function updateProgressRing(done, total, customLabel) {
    const circumference = 2 * Math.PI * 32; // ~201.06
    const ratio = total > 0 ? Math.min(1, done / total) : 0;
    const offset = circumference * (1 - ratio);
    el.progressRingCircle.style.strokeDashoffset = offset.toFixed(2);

    if (customLabel) {
      el.ringPercent.textContent = customLabel;
      el.ringSets.textContent = "Recovery";
    } else {
      const pct = Math.round(ratio * 100);
      el.ringPercent.textContent = `${pct}%`;
      el.ringSets.textContent = `${done}/${total} sets`;
    }
  }

  // --- Render Sidebar ---
  function renderSidebar() {
    // Use today's real dateKey for daily nutrition/habits
    const todayLog = ensureDailyLog(todayDateKey);
    const goal = state.proteinGoalG || 160;
    const currentProtein = Math.max(0, todayLog.proteinG || 0);
    const pct = Math.min(100, Math.round((currentProtein / goal) * 100));

    el.proteinBadge.textContent = `${currentProtein} / ${goal}g`;
    el.proteinDisplay.textContent = `${currentProtein} g / ${goal} g`;
    el.proteinMeterFill.style.width = `${pct}%`;
    el.proteinProgressbar.setAttribute("aria-valuemax", String(goal));
    el.proteinProgressbar.setAttribute("aria-valuenow", String(currentProtein));

    el.habitList.querySelectorAll("input[data-habit]").forEach((cb) => {
      const key = cb.getAttribute("data-habit");
      cb.checked = Boolean(todayLog.habits[key]);
    });

    // Weight Sparkline
    const entries = state.weightLog;
    const latestKg = entries.length > 0 ? entries[entries.length - 1].kg : state.startWeightKg;
    el.latestWeightBadge.textContent = `${Number(latestKg).toFixed(1)} kg`;
    renderWeightSparkline(entries);

    // Tip
    const tips = DATA.TALL_COACH_TIPS;
    const safeIdx = Math.abs(state.tipIndex || 0) % tips.length;
    el.coachTipText.textContent = tips[safeIdx];

    // Streak pill
    const totalCompleted = countCompletedWorkouts();
    el.streakLabel.textContent = totalCompleted === 1
      ? "1 workout logged"
      : `${totalCompleted} workouts logged`;
  }

  function renderWeightSparkline(entries) {
    const svg = el.weightSparkline;
    svg.innerHTML = "";

    const pointsSource = entries.length >= 2
      ? entries.slice(-12)
      : [{ dateKey: "Start", kg: state.startWeightKg }, ...entries];

    if (pointsSource.length < 2) {
      el.sparklineCaption.textContent = `Baseline: ${state.startWeightKg.toFixed(1)} kg. Log your morning weight 1–2x/week.`;
      svg.innerHTML = `<line x1="8" y1="38" x2="272" y2="38" stroke="#252e42" stroke-dasharray="4 4" stroke-width="2" />`;
      return;
    }

    const weights = pointsSource.map((p) => Number(p.kg));
    const minW = Math.min(...weights) - 0.5;
    const maxW = Math.max(...weights) + 0.5;
    const span = Math.max(1, maxW - minW);

    const w = 280;
    const h = 76;
    const padX = 12;
    const padY = 12;

    const coords = pointsSource.map((pt, i) => {
      const x = padX + (i / (pointsSource.length - 1)) * (w - padX * 2);
      const y = h - padY - ((Number(pt.kg) - minW) / span) * (h - padY * 2);
      return { x, y, kg: Number(pt.kg), dateKey: pt.dateKey };
    });

    const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const circles = coords
      .map((c, idx) => {
        const fill = idx === coords.length - 1 ? "#b4f74a" : "#38bdf8";
        return `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.5" fill="${fill}" />`;
      })
      .join("");

    svg.innerHTML = `
      <polyline fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePoints}" />
      ${circles}
    `;

    const firstKg = weights[0];
    const lastKg = weights[weights.length - 1];
    const diff = (lastKg - firstKg).toFixed(1);
    const sign = Number(diff) > 0 ? "+" : "";
    el.sparklineCaption.textContent = `${pointsSource.length} entries • Net change: ${sign}${diff} kg`;
  }

  // --- Modals ---
  function openModal(title, bodyHtml, onMount) {
    el.modalTitle.textContent = title;
    el.modalBody.innerHTML = bodyHtml;
    el.modalBackdrop.classList.remove("hidden");
    if (typeof onMount === "function") onMount();
  }

  function closeModal() {
    el.modalBackdrop.classList.add("hidden");
    el.modalBody.innerHTML = "";
  }

  function openWeekOverviewModal() {
    const sections = Object.values(DATA.WORKOUT_PROGRAMS)
      .map((prog) => {
        const listItems = prog.exercises
          .map((ex) => {
            const active = getActiveOption(ex);
            const alts = ex.options
              .filter((o) => o.id !== active.id)
              .map((o) => o.name)
              .join(" / ");
            return `<li><strong>${escapeHtml(active.name)}</strong> (${ex.sets}×${ex.repMin}–${ex.repMax}) <span style="color:var(--text-muted)">— Alts: ${escapeHtml(alts)}</span></li>`;
          })
          .join("");
        return `
          <div class="week-overview-item">
            <h4>${escapeHtml(prog.shortName)} — ${escapeHtml(prog.title)}</h4>
            <p>${escapeHtml(prog.subtitle)}</p>
            <ul>${listItems}</ul>
          </div>
        `;
      })
      .join("");

    openModal("Full 4-Day Split Overview", sections);
  }

  function openSettingsModal() {
    const programChoices = [
      { id: "rest", label: "Rest & Recovery" },
      ...Object.values(DATA.WORKOUT_PROGRAMS).map((p) => ({
        id: p.id,
        label: `${p.shortName} (${p.title})`
      }))
    ];

    const scheduleRows = DATA.WEEKDAYS.map((wd) => {
      const current = state.schedule[wd.key] || "rest";
      const opts = programChoices
        .map(
          (c) =>
            `<option value="${escapeHtml(c.id)}" ${c.id === current ? "selected" : ""}>${escapeHtml(c.label)}</option>`
        )
        .join("");
      return `
        <div class="schedule-row">
          <strong>${escapeHtml(wd.full)}</strong>
          <select data-sched-day="${wd.key}">${opts}</select>
        </div>
      `;
    }).join("");

    const html = `
      <div class="modal-section">
        <h3 style="margin:0 0 8px;font-size:0.98rem;">Weekly Workout Days</h3>
        <p style="margin:0 0 12px;font-size:0.82rem;color:var(--text-muted);">
          Shift your 4 training days to any weekdays that match your schedule.
        </p>
        ${scheduleRows}
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="btn-save-schedule">Save Schedule</button>
          <button type="button" class="btn btn-ghost" id="btn-default-schedule">Reset Default (Mon/Tue/Thu/Fri)</button>
        </div>
      </div>

      <div class="modal-section">
        <h3 style="margin:0 0 8px;font-size:0.98rem;">Targets &amp; Backup</h3>
        <div class="schedule-row">
          <label for="inp-protein-goal"><strong>Protein (g/day)</strong></label>
          <input type="number" id="inp-protein-goal" value="${state.proteinGoalG}" min="80" max="300" style="background:var(--bg-input);border:1px solid var(--border);border-radius:8px;padding:7px 10px;" />
        </div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-save-protein">Update Target</button>
          <button type="button" class="btn btn-ghost" id="btn-export-json">Export Backup (JSON)</button>
          <label class="btn btn-ghost" style="cursor:pointer;">
            Import Backup
            <input type="file" id="inp-import-json" accept="application/json" class="hidden" />
          </label>
          <button type="button" class="btn btn-ghost" id="btn-wipe-all" style="color:var(--danger);">Reset All Data</button>
        </div>
      </div>
    `;

    openModal("Schedule & Settings", html, () => {
      document.getElementById("btn-save-schedule").addEventListener("click", () => {
        el.modalBody.querySelectorAll("[data-sched-day]").forEach((sel) => {
          const dayKey = Number(sel.getAttribute("data-sched-day"));
          state.schedule[dayKey] = sel.value;
        });
        saveState();
        renderAll();
        closeModal();
        showToast("Weekly schedule updated.");
      });

      document.getElementById("btn-default-schedule").addEventListener("click", () => {
        state.schedule = { ...DATA.DEFAULT_SCHEDULE };
        saveState();
        renderAll();
        closeModal();
        showToast("Reset to Mon / Tue / Thu / Fri split.");
      });

      document.getElementById("btn-save-protein").addEventListener("click", () => {
        const val = parseInt(document.getElementById("inp-protein-goal").value, 10);
        if (val >= 80 && val <= 300) {
          state.proteinGoalG = val;
          saveState();
          renderSidebar();
          showToast(`Protein goal updated to ${val} g/day.`);
        }
      });

      document.getElementById("btn-export-json").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `frame-gym-backup-${todayDateKey}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });

      document.getElementById("inp-import-json").addEventListener("change", (ev) => {
        const file = ev.target.files && ev.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const imported = JSON.parse(String(reader.result));
            if (!imported || typeof imported !== "object" || !imported.schedule) {
              throw new Error("Invalid backup format");
            }
            const base = createDefaultState();
            state = {
              ...base,
              ...imported,
              schedule: { ...base.schedule, ...(imported.schedule || {}) },
              preferredVariant: imported.preferredVariant && typeof imported.preferredVariant === "object" ? imported.preferredVariant : {},
              exerciseHistory: imported.exerciseHistory && typeof imported.exerciseHistory === "object" ? imported.exerciseHistory : {},
              dailyLogs: imported.dailyLogs && typeof imported.dailyLogs === "object" ? imported.dailyLogs : {},
              weightLog: Array.isArray(imported.weightLog) ? imported.weightLog : [],
              proteinGoalG: Number(imported.proteinGoalG) >= 80 && Number(imported.proteinGoalG) <= 300 ? Number(imported.proteinGoalG) : base.proteinGoalG
            };
            saveState();
            renderAll();
            closeModal();
            showToast("Backup restored successfully.");
          } catch (_err) {
            showToast("Invalid JSON backup file.");
          }
        };
        reader.readAsText(file);
      });

      document.getElementById("btn-wipe-all").addEventListener("click", () => {
        if (window.confirm("Reset all logged workouts, swaps, and weight history?")) {
          state = createDefaultState();
          saveState();
          renderAll();
          closeModal();
          showToast("All data reset.");
        }
      });
    });
  }

  // --- Global Event Listeners ---
  function bindGlobalEvents() {
    // Protein quick add
    document.querySelectorAll("[data-protein]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = parseInt(btn.getAttribute("data-protein"), 10) || 0;
        const todayLog = ensureDailyLog(todayDateKey);
        todayLog.proteinG = Math.max(0, (todayLog.proteinG || 0) + delta);
        saveState();
        renderSidebar();
      });
    });

    // Daily habits
    el.habitList.querySelectorAll("input[data-habit]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const key = cb.getAttribute("data-habit");
        const todayLog = ensureDailyLog(todayDateKey);
        todayLog.habits[key] = cb.checked;
        saveState();
      });
    });

    // Weight logging
    function logWeight() {
      const val = parseFloat(el.weightInput.value);
      if (Number.isNaN(val) || val < 40 || val > 200) {
        showToast("Enter a valid weight in kg (e.g. 83.4).");
        return;
      }
      const rounded = Math.round(val * 10) / 10;
      const existingIdx = state.weightLog.findIndex((e) => e.dateKey === todayDateKey);
      if (existingIdx >= 0) {
        state.weightLog[existingIdx].kg = rounded;
      } else {
        state.weightLog.push({ dateKey: todayDateKey, kg: rounded });
      }
      el.weightInput.value = "";
      saveState();
      renderSidebar();
      showToast(`Logged ${rounded.toFixed(1)} kg for today.`);
    }

    el.btnLogWeight.addEventListener("click", logWeight);
    document.getElementById("weight-form").addEventListener("submit", (e) => {
      e.preventDefault();
      logWeight();
    });

    // Coach tip cycle
    el.btnNextTip.addEventListener("click", () => {
      state.tipIndex = ((state.tipIndex || 0) + 1) % DATA.TALL_COACH_TIPS.length;
      saveState();
      renderSidebar();
    });

    // Clear / Finish workout
    el.btnResetDay.addEventListener("click", () => {
      const info = getDayInfo(selectedWeekdayKey);
      const log = ensureDailyLog(info.dateKey);
      log.sets = {};
      log.completedProgramId = null;
      saveState();
      renderAll();
      showToast("Cleared sets for this day.");
    });

    el.btnFinishWorkout.addEventListener("click", () => {
      const info = getDayInfo(selectedWeekdayKey);
      const log = ensureDailyLog(info.dateKey);
      const programId = getEffectiveProgramId(selectedWeekdayKey);
      const program = DATA.WORKOUT_PROGRAMS[programId];
      if (!program) return;

      // Save latest exercise history from completed sets
      program.exercises.forEach((ex) => {
        const setLogs = ensureExerciseSetLogs(log, ex);
        const activeOption = getActiveOption(ex);
        updateExerciseHistoryFromDay(ex, activeOption, setLogs, info.dateKey);
      });

      log.completedProgramId = program.id;
      saveState();
      renderAll();
      showToast(`${program.shortName} logged! Great session.`);
    });

    // Timer bar controls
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

    // Modals
    el.btnWeekOverview.addEventListener("click", openWeekOverviewModal);
    el.btnSettings.addEventListener("click", openSettingsModal);
    el.btnCloseModal.addEventListener("click", closeModal);
    el.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === el.modalBackdrop) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.modalBackdrop.classList.contains("hidden")) {
        closeModal();
      }
    });
  }

  function renderAll() {
    renderWeekStrip();
    renderDayColumn();
    renderSidebar();
  }

  // --- Init ---
  bindGlobalEvents();
  renderAll();
})();
