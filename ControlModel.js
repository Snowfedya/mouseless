.pragma library
// Pointer command builders and submap text for Mouseless control mode.
// No Qt imports so it runs under node for tests.

// Absolute paths only: every command is executed by Hyprland or the shell.
var HYPRCTL = "/usr/bin/hyprctl"
var WLRCTL = "/usr/bin/wlrctl"
var YDOTOOL = "/usr/bin/ydotool"

var SUBMAP_CONTROL = "mouseless-control"
var SUBMAP_DRAG = "mouseless-drag"
var SUBMAP_SCROLL = "mouseless-scroll"

var MOVE_STEP = 16
var FAST_STEP = 64
var DRAG_STEP = 8
var DRAG_FAST_STEP = 32
var SCROLL_STEP = 15

function moveCommand(dx, dy, step) {
  return WLRCTL + " pointer move " + (dx * step) + " " + (dy * step)
}

// Relative move through ydotool: the same virtual device that holds the
// button during a drag, so the implicit grab follows the motion.
function dragMoveCommand(dx, dy, step) {
  return YDOTOOL + " mousemove -x " + (dx * step) + " -y " + (dy * step)
}

function scrollCommand(dy, dx) {
  return WLRCTL + " pointer scroll " + dy + " " + dx
}

function clickCommand(button) {
  if (button === "double") return WLRCTL + " pointer click left && " + WLRCTL + " pointer click left"
  return WLRCTL + " pointer click " + button
}

// Left button bitmask: 0x40 is down, 0x80 is up (see `ydotool click --help`).
function holdCommand(down) {
  return YDOTOOL + " click " + (down ? "0x40" : "0x80")
}

// Arrow first (works in any layout), vim letter as an alias.
var DIRECTIONS = [
  { key: "Left", alias: "h", dx: -1, dy: 0 },
  { key: "Right", alias: "l", dx: 1, dy: 0 },
  { key: "Up", alias: "k", dx: 0, dy: -1 },
  { key: "Down", alias: "j", dx: 0, dy: 1 }
]

function movementBinds(build, step, fastStep) {
  var binds = []
  for (var i = 0; i < DIRECTIONS.length; i++) {
    var d = DIRECTIONS[i]
    binds.push({ keys: d.key, cmd: build(d.dx, d.dy, step), repeat: true })
    binds.push({ keys: d.alias, cmd: build(d.dx, d.dy, step), repeat: true })
    binds.push({ keys: "CTRL + " + d.key, cmd: build(d.dx, d.dy, fastStep), repeat: true })
    binds.push({ keys: "CTRL + " + d.alias, cmd: build(d.dx, d.dy, fastStep), repeat: true })
  }
  return binds
}

// Bind shape: { keys, cmd?, repeat?, submap?, cursor? }. See bindLua for how
// each field renders.
function controlBinds() {
  var binds = movementBinds(moveCommand, MOVE_STEP, FAST_STEP)
  var clickKeys = ["Return", "space"]
  for (var i = 0; i < clickKeys.length; i++) {
    var k = clickKeys[i]
    binds.push({ keys: k, cmd: clickCommand("left") })
    binds.push({ keys: "SHIFT + " + k, cmd: clickCommand("right") })
    binds.push({ keys: "CTRL + " + k, cmd: clickCommand("middle") })
    binds.push({ keys: "ALT + " + k, cmd: clickCommand("double") })
  }
  binds.push({ keys: "Prior", cmd: scrollCommand(-SCROLL_STEP, 0), repeat: true })
  binds.push({ keys: "Next", cmd: scrollCommand(SCROLL_STEP, 0), repeat: true })
  binds.push({ keys: "u", cmd: scrollCommand(-SCROLL_STEP, 0), repeat: true })
  binds.push({ keys: "d", cmd: scrollCommand(SCROLL_STEP, 0), repeat: true })
  binds.push({ keys: "v", cmd: holdCommand(true), submap: SUBMAP_DRAG })
  binds.push({ keys: "Insert", cmd: holdCommand(true), submap: SUBMAP_DRAG })
  // Coordinates are placeholders: submapsLua fills in the focused screen centre.
  binds.push({ keys: "Home", cursor: { x: 0, y: 0 } })
  binds.push({ keys: "c", cursor: { x: 0, y: 0 } })
  binds.push({ keys: "Tab", submap: SUBMAP_SCROLL })
  binds.push({ keys: "Escape", submap: "reset" })
  return binds
}

function dragBinds() {
  var binds = movementBinds(dragMoveCommand, DRAG_STEP, DRAG_FAST_STEP)
  binds.push({ keys: "v", cmd: holdCommand(false), submap: SUBMAP_CONTROL })
  binds.push({ keys: "Insert", cmd: holdCommand(false), submap: SUBMAP_CONTROL })
  binds.push({ keys: "Return", cmd: holdCommand(false), submap: SUBMAP_CONTROL })
  binds.push({ keys: "Escape", cmd: holdCommand(false), submap: "reset" })
  return binds
}

function scrollBinds() {
  var st = SCROLL_STEP
  var binds = [
    { keys: "Up", cmd: scrollCommand(-st, 0), repeat: true },
    { keys: "Down", cmd: scrollCommand(st, 0), repeat: true },
    { keys: "Left", cmd: scrollCommand(0, -st), repeat: true },
    { keys: "Right", cmd: scrollCommand(0, st), repeat: true },
    { keys: "k", cmd: scrollCommand(-st, 0), repeat: true },
    { keys: "j", cmd: scrollCommand(st, 0), repeat: true },
    { keys: "h", cmd: scrollCommand(0, -st), repeat: true },
    { keys: "l", cmd: scrollCommand(0, st), repeat: true },
    { keys: "SHIFT + Up", cmd: scrollCommand(-st * 4, 0), repeat: true },
    { keys: "SHIFT + Down", cmd: scrollCommand(st * 4, 0), repeat: true },
    { keys: "SHIFT + Left", cmd: scrollCommand(0, -st * 4), repeat: true },
    { keys: "SHIFT + Right", cmd: scrollCommand(0, st * 4), repeat: true },
    { keys: "SHIFT + k", cmd: scrollCommand(-st * 4, 0), repeat: true },
    { keys: "SHIFT + j", cmd: scrollCommand(st * 4, 0), repeat: true },
    { keys: "Prior", cmd: scrollCommand(-st * 20, 0), repeat: true },
    { keys: "Next", cmd: scrollCommand(st * 20, 0), repeat: true },
    { keys: "Return", cmd: clickCommand("left"), repeat: true },
    { keys: "SHIFT + Return", cmd: clickCommand("right"), repeat: true },
    { keys: "CTRL + Return", cmd: clickCommand("middle"), repeat: true },
    { keys: "Escape", submap: "reset" },
    { keys: "space", submap: "reset" },
    { keys: "Tab", submap: SUBMAP_CONTROL }
  ]
  return binds
}

// ---- Lua rendering ----

function luaString(s) {
  return '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"'
}

// Render one bind. A bind with both a command and a submap runs the command
// first (e.g. press the button) and then switches submap, on one line so that
// `end)` lines in the output are exactly the submap closers.
function bindLua(bind) {
  if (bind.cmd && bind.submap) {
    return "hl.bind(" + luaString(bind.keys) + ", function() "
      + "hl.dispatch(hl.dsp.exec_cmd(" + luaString(bind.cmd) + ")); "
      + "hl.dispatch(hl.dsp.submap(" + luaString(bind.submap) + ")) end)"
  }
  if (bind.cursor) {
    var x = Math.round(Number(bind.cursor.x)) || 0
    var y = Math.round(Number(bind.cursor.y)) || 0
    return "hl.bind(" + luaString(bind.keys) + ", hl.dsp.cursor.move({x=" + x + ", y=" + y + "}))"
  }
  if (bind.submap) return "hl.bind(" + luaString(bind.keys) + ", hl.dsp.submap(" + luaString(bind.submap) + "))"
  if (bind.cmd)
    return "hl.bind(" + luaString(bind.keys) + ", hl.dsp.exec_cmd(" + luaString(bind.cmd) + ")"
      + (bind.repeat ? ", { repeating = true }" : "") + ")"
  return "hl.bind(" + luaString(bind.keys) + ", hl.dsp.no_op())"
}

function submapBlock(name, binds) {
  var lines = ["hl.define_submap(" + luaString(name) + ", function()"]
  for (var i = 0; i < binds.length; i++) lines.push("  " + bindLua(binds[i]))
  lines.push("end)")
  return lines.join("\n")
}

// The whole set of submaps in one guarded chunk: re-entering the mode must
// not stack duplicate binds, and a Hyprland config reload clears both the
// global and the binds.
function submapsLua(opts) {
  opts = opts || {}
  var ydotool = opts.ydotool === true
  var centerX = Math.round(Number(opts.centerX)) || 0
  var centerY = Math.round(Number(opts.centerY)) || 0
  var control = []
  var binds = controlBinds()
  for (var i = 0; i < binds.length; i++) {
    var b = binds[i]
    if (b.cursor) control.push({ keys: b.keys, cursor: { x: centerX, y: centerY } })
    else if (!ydotool && (b.keys === "v" || b.keys === "Insert")) control.push({ keys: b.keys })
    else control.push(b)
  }
  var blocks = [submapBlock(SUBMAP_CONTROL, control)]
  if (ydotool) blocks.push(submapBlock(SUBMAP_DRAG, dragBinds()))
  blocks.push(submapBlock(SUBMAP_SCROLL, scrollBinds()))
  return "if _G.mouseless_submaps_defined then return end\n"
    + "_G.mouseless_submaps_defined = true\n"
    + blocks.join("\n")
}

if (typeof module !== "undefined") module.exports = {
  HYPRCTL: HYPRCTL, WLRCTL: WLRCTL, YDOTOOL: YDOTOOL,
  SUBMAP_CONTROL: SUBMAP_CONTROL, SUBMAP_DRAG: SUBMAP_DRAG, SUBMAP_SCROLL: SUBMAP_SCROLL,
  MOVE_STEP: MOVE_STEP, FAST_STEP: FAST_STEP, DRAG_STEP: DRAG_STEP, DRAG_FAST_STEP: DRAG_FAST_STEP, SCROLL_STEP: SCROLL_STEP,
  moveCommand: moveCommand, dragMoveCommand: dragMoveCommand, scrollCommand: scrollCommand,
  clickCommand: clickCommand, holdCommand: holdCommand,
  controlBinds: controlBinds, dragBinds: dragBinds, scrollBinds: scrollBinds,
  bindLua: bindLua, submapsLua: submapsLua
}
