const assert = require("node:assert")
const fs = require("node:fs")
const path = require("node:path")
const src = fs.readFileSync(path.join(__dirname, "..", "ControlModel.js"), "utf8").replace(".pragma library", "")
const m = {}
new Function("module", src)(m)
const C = m.exports

assert.strictEqual(C.moveCommand(-1, 0, 16), "/usr/bin/wlrctl pointer move -16 0")
assert.strictEqual(C.moveCommand(0, 1, 16), "/usr/bin/wlrctl pointer move 0 16")
assert.strictEqual(C.dragMoveCommand(1, 0, 8), "/usr/bin/ydotool mousemove -x 8 -y 0")
assert.strictEqual(C.dragMoveCommand(0, -1, 8), "/usr/bin/ydotool mousemove -x 0 -y -8")
assert.strictEqual(C.scrollCommand(15, 0), "/usr/bin/wlrctl pointer scroll 15 0")
assert.strictEqual(C.scrollCommand(0, -30), "/usr/bin/wlrctl pointer scroll 0 -30")
assert.strictEqual(C.clickCommand("left"), "/usr/bin/wlrctl pointer click left")
assert.strictEqual(C.clickCommand("right"), "/usr/bin/wlrctl pointer click right")
assert.strictEqual(C.clickCommand("middle"), "/usr/bin/wlrctl pointer click middle")
assert.strictEqual(C.clickCommand("double"), "/usr/bin/wlrctl pointer click left && /usr/bin/wlrctl pointer click left")
assert.strictEqual(C.holdCommand(true), "/usr/bin/ydotool click 0x40")
assert.strictEqual(C.holdCommand(false), "/usr/bin/ydotool click 0x80")
assert.strictEqual(C.SUBMAP_CONTROL, "mouseless-control")
assert.strictEqual(C.SUBMAP_DRAG, "mouseless-drag")
assert.strictEqual(C.SUBMAP_SCROLL, "mouseless-scroll")
console.log("control-model ok")

const keys = (binds) => binds.map((b) => b.keys)
const ctrl = C.controlBinds()
const drag = C.dragBinds()
const scroll = C.scrollBinds()

// Every essential action has a layout-independent key (Russian layout).
for (const k of ["Left", "Right", "Up", "Down", "Return", "space", "Tab", "Escape", "Insert", "Home", "Prior", "Next"])
  assert.ok(keys(ctrl).includes(k), "control must bind " + k)
// Letter aliases are extras, not the only way in.
for (const k of ["h", "j", "k", "l", "u", "d", "v", "c"])
  assert.ok(keys(ctrl).includes(k), "control must alias " + k)
// Shift+arrows stay with the app for native text selection.
assert.ok(!keys(ctrl).concat(keys(drag)).some((k) => k.startsWith("SHIFT + ") && /Left|Right|Up|Down/.test(k)))
// Movement repeats; clicks do not.
assert.strictEqual(ctrl.find((b) => b.keys === "Left").repeat, true)
assert.strictEqual(ctrl.find((b) => b.keys === "Return").repeat, undefined)
// Drag is entered by a Lua function that presses first, then switches submap.
const press = ctrl.find((b) => b.keys === "v")
assert.strictEqual(press.cmd, C.holdCommand(true))
assert.strictEqual(press.submap, C.SUBMAP_DRAG)
const ins = ctrl.find((b) => b.keys === "Insert")
assert.strictEqual(ins.cmd, press.cmd)
assert.strictEqual(ins.submap, press.submap)
// The centre bind is resolved at press time, not baked at definition time.
assert.strictEqual(ctrl.find((b) => b.keys === "Home").centre, true)
assert.strictEqual(ctrl.find((b) => b.keys === "c").centre, true)
// Releasing always happens before leaving the drag submap.
const esc = drag.find((b) => b.keys === "Escape")
assert.strictEqual(esc.cmd, C.holdCommand(false))
assert.strictEqual(esc.submap, "reset")
assert.deepStrictEqual(drag.find((b) => b.keys === "v"), { keys: "v", cmd: C.holdCommand(false), submap: C.SUBMAP_CONTROL })
// Drag movement goes through ydotool, on the same device that holds the button.
assert.ok(drag.find((b) => b.keys === "Left").cmd.startsWith("/usr/bin/ydotool mousemove"))
// Scroll mode returns to control.
assert.deepStrictEqual(scroll.find((b) => b.keys === "Tab"), { keys: "Tab", submap: C.SUBMAP_CONTROL })
assert.ok(scroll.find((b) => b.keys === "j").repeat)
console.log("control-binds ok")

const withYdo = C.submapsLua({ ydotool: true })
const noYdo = C.submapsLua({ ydotool: false })
// One definition per submap, in one guarded chunk.
assert.ok(withYdo.startsWith("if _G.mouseless_submaps_defined then return end\n"))
assert.ok(withYdo.indexOf('hl.define_submap("mouseless-control"') < withYdo.indexOf('hl.define_submap("mouseless-drag"'))
assert.ok(withYdo.indexOf('hl.define_submap("mouseless-drag"') < withYdo.indexOf('hl.define_submap("mouseless-scroll"'))
// Repeat flag only where asked.
// Repeat flag only where asked (scroll does repeat Return, so scope to control).
const controlLua = withYdo.slice(withYdo.indexOf('hl.define_submap("mouseless-control"'), withYdo.indexOf('hl.define_submap("mouseless-drag"'))
assert.ok(controlLua.includes('hl.bind("Left", hl.dsp.exec_cmd("/usr/bin/wlrctl pointer move -16 0"), { repeating = true })'))
assert.ok(!controlLua.includes('hl.bind("Return", hl.dsp.exec_cmd("/usr/bin/wlrctl pointer click left"), { repeating = true })'))
// Centre is resolved when pressed against the active monitor, never baked in.
assert.ok(withYdo.includes('hl.bind("Home", function() local m = hl.get_active_monitor(); if m then hl.dispatch(hl.dsp.cursor.move({x = m.x + math.floor(m.width / 2), y = m.y + math.floor(m.height / 2)})) end end)'))
assert.ok(!withYdo.includes("x=960"))
// Pressing drag is a function: press, then submap (one line, so `end)` lines
// below are exactly the submap closers).
assert.ok(withYdo.includes('hl.bind("v", function() hl.dispatch(hl.dsp.exec_cmd("/usr/bin/ydotool click 0x40")); hl.dispatch(hl.dsp.submap("mouseless-drag")) end)'))
// Without ydotool there is no ydotool text anywhere and drag is inert.
assert.ok(!noYdo.includes("ydotool"))
assert.ok(!noYdo.includes('hl.define_submap("mouseless-drag"'))
assert.ok(noYdo.includes('hl.bind("v", hl.dsp.no_op())'))
assert.ok(noYdo.includes('hl.bind("Insert", hl.dsp.no_op())'))
// Balanced blocks: three define_submap opens, three closes.
assert.strictEqual((withYdo.match(/hl\.define_submap\(/g) || []).length, 3)
assert.strictEqual((withYdo.match(/^end\)$/gm) || []).length, 3)
assert.ok(withYdo.endsWith("end)"))
console.log("control-lua ok")
