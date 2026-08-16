const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const initialState = () => ({
  type: "fighting",
  matchNumber: "01",
  red: {
    name: "RED",
    score: 0,
    waza: 0,
    ippon: 0,
    perfect: 0,
    shido: 0,
    chui: 0,
    challenge: true,
    sections: [0, 0, 0]
  },
  blue: {
    name: "BLUE",
    score: 0,
    waza: 0,
    ippon: 0,
    perfect: 0,
    shido: 0,
    chui: 0,
    challenge: true,
    sections: [0, 0, 0],
    osaekomi: 0
  },
  advantage: { red: 0, blue: 0 },
  penalties: { red: 0, blue: 0 },
  timer: { running: false, remaining: 180 },
  medicalTimer: { running: false, remaining: 120 },
  osaekomi: { active: false, corner: null, remaining: 0 },
  winner: null,
  reason: null,
  startedAt: null
});

let state = initialState();

function opponent(corner) { return corner === "red" ? "blue" : "red"; }

function recomputeScore(corner) {
  const p = state[corner];
  const base = p.waza + p.ippon * 2 + p.perfect * 3;
  const penaltyAward = state[opponent(corner)].shido + state[opponent(corner)].chui * 3;
  p.score = base + penaltyAward;
}

function recomputeAll() {
  recomputeScore("red");
  recomputeScore("blue");
}

function broadcast() {
  recomputeAll();
  io.emit("state", state);
}

function endMatch(winner, reason) {
  state.winner = winner;
  state.reason = reason;
  state.timer.running = false;
  state.medicalTimer.running = false;
  state.osaekomi.active = false;
  broadcast();
}

function checkFightingRules(corner) {
  const p = state[corner];
  if (p.chui >= 2) return endMatch(opponent(corner), "2 CHUI — automatic win");
  if (p.sections.every(v => v >= 2)) return endMatch(corner, "FULL IPPON — Parts 1, 2 & 3");
}

function addFightingScore(corner, kind, section) {
  const p = state[corner];
  if (["waza", "ippon", "perfect"].includes(kind)) {
    p[kind]++;
    if (Number.isInteger(section) && section >= 0 && section < 3) {
      p.sections[section] = Math.max(p.sections[section], kind === "waza" ? 1 : kind === "ippon" ? 2 : 3);
    }
  }
  checkFightingRules(corner);
}

function checkNewazaRules(corner) {
  if (state.penalties[corner] >= 4) {
    state[corner].score = 50;
    state[opponent(corner)].score = 0;
    return endMatch(opponent(corner), "4th PENALTY — automatic win (50-0)");
  }
}

function setDuration() {
  state.timer.remaining = state.type === "fighting" ? 180 : 300;
}

function reset() {
  state = initialState();
  setDuration();
}

io.on("connection", socket => {
  socket.emit("state", state);

  socket.on("setType", type => {
    if (!["fighting", "newaza"].includes(type)) return;
    state.type = type;
    state.winner = null;
    state.reason = null;
    state.timer.running = false;
    setDuration();
    broadcast();
  });

  socket.on("setNames", names => {
    if (names?.red) state.red.name = String(names.red).slice(0, 32);
    if (names?.blue) state.blue.name = String(names.blue).slice(0, 32);
    broadcast();
  });

  socket.on("setMatchNumber", n => {
    state.matchNumber = String(n || "01").slice(0, 12);
    broadcast();
  });

  socket.on("timer", payload => {
    if (typeof payload === 'string') {
      const action = payload;
      if (action === "toggle") state.timer.running = !state.timer.running;
      if (action === "reset") { state.timer.running = false; setDuration(); }
    } else if (typeof payload === 'object') {
      const { action, value } = payload;
      if (action === "set") {
        state.timer.running = false;
        state.timer.remaining = Math.max(0, value);
      }
    }
    broadcast();
  });

  socket.on("medical", action => {
    if (action === "toggle") state.medicalTimer.running = !state.medicalTimer.running;
    if (action === "reset") { state.medicalTimer.running = false; state.medicalTimer.remaining = 120; }
    broadcast();
  });

  socket.on("score", ({ corner, kind, section }) => {
    if (!["red", "blue"].includes(corner) || state.winner) return;
    const p = state[corner];

    if (state.type === "fighting") {
      if (["waza", "ippon", "perfect"].includes(kind)) {
        addFightingScore(corner, kind, section);
      }
      if (kind === "shido") {
        p.shido++;
        if (p.shido >= 3) {
          p.shido -= 3;
          p.chui++;
        }
        checkFightingRules(corner);
      }
      if (kind === "chui") {
        p.chui++;
        checkFightingRules(corner);
      }
    } else {
      if (["two", "three", "four"].includes(kind)) p.score += Number(kind);
      if (kind === "advantage") state.advantage[corner]++;
      if (kind === "penalty") {
        state.penalties[corner]++;
        const n = state.penalties[corner];
        if (n === 2) state.advantage[opponent(corner)]++;
        if (n === 3) state[opponent(corner)].score += 2;
        if (n >= 4) checkNewazaRules(corner);
      }
    }
    broadcast();
  });

  socket.on("removeScore", ({ corner, kind, section }) => {
    if (!["red", "blue"].includes(corner) || state.winner) return;

    if (state.type === "fighting") {
      const p = state[corner];
      if (["waza", "ippon", "perfect"].includes(kind)) {
        if (p[kind] > 0) p[kind]--;
        // For visual sections, we cannot easily undo the max tracking, but it doesn't affect score calculation anymore.
      } else if (kind === "shido") {
        if (p.shido > 0) p.shido--;
        else if (p.chui > 0) {
          p.chui--;
          p.shido = 2;
        }
      } else if (kind === "chui") {
        if (p.chui > 0) p.chui--;
      }
    } else {
      if (kind === "advantage") {
        if (state.advantage[corner] > 0) state.advantage[corner]--;
      } else if (kind === "penalty") {
        if (state.penalties[corner] > 0) state.penalties[corner]--;
        // Reversing penalty effects is complex; a full reset may be safer in production Newaza mistakes,
        // but basic decrement provided.
      } else {
        // generic point deduction
        state[corner].score = Math.max(0, state[corner].score - 1);
      }
    }
    broadcast();
  });

  socket.on("osaekomi", ({ action, corner }) => {
    if (state.type !== "fighting" || state.winner) return;
    if (action === "start" && ["red", "blue"].includes(corner)) {
      state.osaekomi = { active: true, corner, remaining: 15 };
    } else if (action === "stop") {
      if (state.osaekomi.active) {
        const c = state.osaekomi.corner;
        const elapsed = 15 - state.osaekomi.remaining;

        if (elapsed >= 10 && elapsed <= 14) {
          state.timer.running = false;
          addFightingScore(c, "waza", 0);
        }
      }
      state.osaekomi = { active: false, corner: null, remaining: 0 };
    }
    broadcast();
  });

  socket.on("challenge", corner => {
    if (!["red", "blue"].includes(corner) || state.winner) return;
    if (!state[corner].challenge) return;
    state[corner].challenge = false;
    broadcast();
  });

  socket.on("submission", corner => {
    if (state.type !== "newaza" || !["red", "blue"].includes(corner) || state.winner) return;
    endMatch(corner, "SUBMISSION");
  });

  socket.on("winner", corner => {
    if (!["red", "blue"].includes(corner)) return;
    endMatch(corner, "OPERATOR DECISION");
  });

  socket.on("reset", () => { reset(); broadcast(); });
});

setInterval(() => {
  let changed = false;

  if (state.timer.running && state.timer.remaining > 0) {
    state.timer.remaining--;
    changed = true;
    if (state.timer.remaining <= 0) {
      state.timer.running = false;
      if (state.type === "fighting" || state.type === "newaza") {
        const winner = state.red.score === state.blue.score
          ? null
          : state.red.score > state.blue.score ? "red" : "blue";
        if (winner) {
          state.winner = winner;
          state.reason = "TIME";
        }
      }
    }
  }

  if (state.medicalTimer.running && state.medicalTimer.remaining > 0) {
    state.medicalTimer.remaining--;
    changed = true;
    if (state.medicalTimer.remaining <= 0) {
      state.medicalTimer.running = false;
    }
  }

  if (state.osaekomi.active && state.osaekomi.remaining > 0) {
    state.osaekomi.remaining--;
    changed = true;
    if (state.osaekomi.remaining <= 0) {
      const c = state.osaekomi.corner;
      state.timer.running = false;
      addFightingScore(c, "ippon", 2);
      state.osaekomi = { active: false, corner: null, remaining: 0 };
    }
  }

  if (changed) broadcast();
}, 1000);

server.listen(PORT, () => console.log(`Jiu-Jitsu Scoring System running on http://localhost:${PORT}`));
