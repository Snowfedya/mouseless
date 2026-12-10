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

if (typeof module !== "undefined") module.exports = {
  HYPRCTL: HYPRCTL, WLRCTL: WLRCTL, YDOTOOL: YDOTOOL,
  SUBMAP_CONTROL: SUBMAP_CONTROL, SUBMAP_DRAG: SUBMAP_DRAG, SUBMAP_SCROLL: SUBMAP_SCROLL,
  MOVE_STEP: MOVE_STEP, FAST_STEP: FAST_STEP, DRAG_STEP: DRAG_STEP, DRAG_FAST_STEP: DRAG_FAST_STEP, SCROLL_STEP: SCROLL_STEP,
  moveCommand: moveCommand, dragMoveCommand: dragMoveCommand, scrollCommand: scrollCommand,
  clickCommand: clickCommand, holdCommand: holdCommand,
  controlBinds: controlBinds, dragBinds: dragBinds, scrollBinds: scrollBinds
}
