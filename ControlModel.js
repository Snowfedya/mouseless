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

if (typeof module !== "undefined") module.exports = {
  HYPRCTL: HYPRCTL, WLRCTL: WLRCTL, YDOTOOL: YDOTOOL,
  SUBMAP_CONTROL: SUBMAP_CONTROL, SUBMAP_DRAG: SUBMAP_DRAG, SUBMAP_SCROLL: SUBMAP_SCROLL,
  MOVE_STEP: MOVE_STEP, FAST_STEP: FAST_STEP, DRAG_STEP: DRAG_STEP, DRAG_FAST_STEP: DRAG_FAST_STEP, SCROLL_STEP: SCROLL_STEP,
  moveCommand: moveCommand, dragMoveCommand: dragMoveCommand, scrollCommand: scrollCommand,
  clickCommand: clickCommand, holdCommand: holdCommand
}
