// 使用发布脚本和最小事件环境，验证改键会实际改变战斗输入。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const scripts = ['keymap.js', 'input.js'].map(file => new vm.Script(
  fs.readFileSync(path.join(__dirname, '..', 'game', file), 'utf8'), { filename: file }));
function game() {
  const handlers = {}, commands = [];
  const listen = (type, callback) => { handlers[type] = callback; };
  const node = {
    addEventListener: listen, querySelectorAll: () => [], closest: () => null,
    classList: { toggle() {}, remove() {}, add() {} }, firstElementChild: { style: {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    clientWidth: 100, contains: () => false
  };
  const context = vm.createContext({
    document: { getElementById: () => node },
    addEventListener: listen, matchMedia: () => ({ matches: false }),
    PointerEvent: function PointerEvent() {}, performance: { now: () => 500 },
    PadLayout: { rightHandStick: () => false },
    Sim: { weapons: { pistol: { mag: 15 }, knife: { mag: 0 }, rifle: { mag: 30 } } }
  });
  context.window = context;
  for (const script of scripts) script.runInContext(context);
  const { Keymap: keys, Controls: controls } = context;
  const state = { player: { weapon: 'pistol', owned: ['knife', 'pistol', 'rifle'] },
    playing: true, phase: 'fight', canHero: false };
  controls.bind({ playing: () => state.playing, state: () => state, command: cmd => commands.push(cmd) });
  controls.resize(960, 540, false);
  function down(code, flags = {}) {
    const event = { code, cancelable: true, preventDefault() { this.defaultPrevented = true; }, ...flags };
    handlers.keydown(event);
    return event;
  }
  const up = code => handlers.keyup({ code });
  function tap(code) { down(code); up(code); }
  const read = () => controls.read(1 / 60);
  return { keys, controls, commands, handlers, state, down, up, tap, read, node };
}

test('23 个动作都有名称、独占键码和标签，默认、当前与界面草稿彼此隔离', () => {
  const { keys } = game();
  const ids = ['forward', 'back', 'left', 'right', 'turnLeft', 'turnRight', 'fire', 'aim', 'reload',
    'cycle', 'jump', 'use', 'hero', 'shop', 'pause', 'pistol', 'rifle', 'mg', 'sniper', 'knife','lookUp','lookDown','level'];
  const rows = keys.rows();
  assert.deepEqual(Array.from(rows, r => r.id), ids);
  assert.deepEqual(Object.keys(keys.defaults()), ids);
  assert.equal(new Set(Object.values(keys.current())).size, ids.length);
  assert.ok(keys.valid(keys.defaults()));
  for (const row of rows) {
    assert.ok(row.name && row.label);
    assert.equal(row.code, keys.defaults()[row.id]);
    assert.equal(row.label, keys.key(row.id));
    assert.equal(keys.name(row.code), row.label);
    assert.equal(keys.action(row.code), row.id);
  }
  rows[0].code = 'KeyK';
  keys.current().forward = 'KeyZ';
  keys.defaults().forward = 'KeyG';
  assert.equal(keys.key('forward'), 'W');
  assert.equal(keys.key('jump'), '空格');
  assert.equal(keys.name('Numpad7'), '小键7');
});

test('冲突自动交换，确认前不影响战斗，确认后不跟随草稿变动', () => {
  const { keys, tap, read } = game();
  const draft = keys.current();
  const result = keys.assign(draft, 'reload', 'KeyJ');
  assert.ok(result.ok);
  assert.match(result.message, /交换/);
  assert.equal(draft.fire, 'KeyR');
  assert.equal(draft.reload, 'KeyJ');
  tap('KeyJ');
  assert.ok(read().fire);
  assert.ok(keys.apply(draft));
  draft.fire = 'KeyX';
  tap('KeyJ');
  const first = read();
  assert.ok(first.reload && !first.fire);
  tap('KeyR');
  assert.ok(read().fire);
  assert.equal(keys.key('fire'), 'R');
  assert.equal(keys.rows().find(x => x.id === 'reload').label, 'J');
  assert.ok(keys.apply(keys.defaults()));
  assert.equal(keys.key('fire'), 'J');
});

test('未知、缺失、重复、保留键、异常访问器与无效存档一律拒绝，当前配置不变', () => {
  const { keys } = game();
  const draft = keys.current(), before = keys.current();
  for (const code of ['Escape', 'ControlLeft', 'AltRight', 'Tab', 'KeyAA', 'Digit12', 'F5',
    'Numpad00', 'constructor', '__proto__', null, 1, ['KeyX']]) {
    assert.equal(keys.name(code), '');
    assert.equal(keys.assign(draft, 'forward', code).ok, false);
  }
  assert.equal(keys.assign(draft, '__proto__', 'KeyX').ok, false);
  assert.equal(keys.assign(Object.freeze(keys.current()), 'fire', 'KeyR').ok, false);
  assert.deepEqual(draft, before);
  const missing = keys.current();
  delete missing.pause;
  const accessor = keys.current();
  Object.defineProperty(accessor, 'fire', { get() { throw new Error('不应执行访问器'); } });
  const invalid = [null, {}, [], 'text', false, missing, accessor,
    { ...before, fire: 'Escape' }, { ...before, extra: 'KeyZ' }, { ...before, fire: before.reload },
    { ...before, fire: 3 }, { ...before, [Symbol('extra')]: 'KeyK' }, Object.create(before)];
  for (const map of invalid) {
    assert.equal(keys.valid(map), false);
    assert.equal(keys.apply(map), false);
    assert.deepEqual(keys.current(), before);
  }
});

test('方向副键和按住瞄准仅在未占用时生效，双方向移动保持单位速度', () => {
  const { keys, down, up, read, controls } = game();
  down('KeyW'); down('ArrowUp'); down('KeyD');
  let i = read();
  assert.ok(Math.abs(Math.hypot(i.forward, i.right) - 1) < 1e-8);
  assert.equal(i.forward, i.right);
  up('KeyD'); up('KeyW');
  assert.equal(read().forward, 1);
  down('ArrowDown');
  assert.equal(read().forward, 0);
  controls.reset();
  down('ShiftRight');
  assert.ok(read().aim);
  up('ShiftRight');
  assert.equal(read().aim, false);
  const draft = keys.current();
  keys.assign(draft, 'fire', 'ArrowUp');
  keys.assign(draft, 'jump', 'ShiftLeft');
  keys.apply(draft);
  down('ArrowUp'); down('ShiftLeft');
  i = read();
  assert.ok(i.fire && i.jump && !i.aim && i.forward === 0);
  assert.equal(read().jump, false);
  controls.reset();
  down('KeyJ'); down('Space');
  i = read();
  assert.ok(!i.jump && !i.fire);
  down('ShiftRight');
  assert.ok(read().aim);
});

test('逐项改为数字小键盘后，23 个动作均由实时绑定触发', () => {
  for (const { id } of game().keys.rows()) {
    const { keys, down, read, commands } = game();
    const draft = keys.current();
    assert.ok(keys.assign(draft, id, 'Numpad6').ok);
    assert.ok(keys.apply(draft));
    down('Numpad6');
    const i = read();
    if (id === 'forward' || id === 'back') assert.equal(i.forward, id === 'forward' ? 1 : -1);
    else if (id === 'left' || id === 'right') assert.equal(i.right, id === 'left' ? -1 : 1);
    else if (id === 'turnLeft' || id === 'turnRight') assert.equal(Math.sign(i.turn), id === 'turnLeft' ? -1 : 1);
    else if (id === 'lookUp' || id === 'lookDown') assert.equal(Math.sign(i.tilt), id === 'lookUp' ? 1 : -1);
    else if (id === 'pause' || id === 'shop') assert.deepEqual(commands, [id]);
    else if (id === 'cycle') assert.equal(i.switchTo, 'rifle');
    else if (['pistol', 'rifle', 'mg', 'sniper', 'knife'].includes(id)) assert.equal(i.switchTo, id);
    else assert.ok(i[id], id);
  }
});

test('单击开火保留一帧，持续按住和松开正确，键盘重复事件不反复切换', () => {
  const { tap, down, up, read, controls, state } = game();
  tap('KeyJ');
  assert.ok(read().fire);
  assert.equal(read().fire, false);
  down('KeyJ');
  assert.ok(read().fire && read().fire);
  up('KeyJ');
  assert.equal(read().fire, false);
  down('KeyF'); down('KeyF', { repeat: true });
  assert.ok(read().aim);
  state.player.weapon = 'knife';
  assert.equal(read().aim, false);
  state.canHero = true;
  down('KeyE');
  const i = read();
  assert.ok(i.use && i.hero);
  assert.equal(read().hero, false);
  controls.reset();
  assert.equal(read().use, false);
});

test('Esc 固定返回，拦截后的编辑按键、组合键和暂停态均不会触发战斗', () => {
  const { down, tap, read, commands, state } = game();
  for (const flag of ['defaultPrevented', 'isComposing', 'ctrlKey', 'altKey', 'metaKey']) {
    down('KeyJ', { [flag]: true });
    down('KeyB', { [flag]: true });
  }
  assert.equal(read().fire, false);
  assert.deepEqual(commands, []);
  state.playing = false;
  tap('KeyJ'); tap('Space'); tap('KeyP'); tap('Escape'); tap('KeyB');
  const i = read();
  assert.ok(!i.fire && !i.jump);
  assert.deepEqual(commands, ['back', 'shop']);
});

test('旧版 20 键配置按空位扩充至 23 项，原来分配给 I/K/L 的键保持不变', () => {
  const { keys }=game(), old=keys.defaults();
  delete old.lookUp;delete old.lookDown;delete old.level;
  assert.equal(keys.migrate(old).lookDown,'KeyK');
  Object.assign(old,{fire:'KeyI',cycle:'KeyK',use:'KeyL'});
  const expanded=keys.migrate(old);
  assert.equal(new Set(Object.values(expanded)).size,23);
  for(const [id,binding] of Object.entries(old))assert.equal(expanded[id],binding);
  assert.equal(keys.apply(expanded),true);
  assert.equal(keys.action('KeyL'),'use');
  assert.equal(keys.migrate({...old,pistol:'KeyL'}),null);
  assert.equal(keys.migrate({...old,fake:'KeyJ'}),null);
});

test('改键不影响鼠标左右键拖动、短按射击与滚轮切枪', () => {
  const { keys, handlers, node, read } = game();
  const draft = keys.current();
  keys.assign(draft, 'fire', 'KeyK');
  keys.assign(draft, 'cycle', 'KeyL');
  keys.apply(draft);
  const e = { pointerId: 1, pointerType: 'mouse', target: node, clientX: 500, clientY: 250 };
  handlers.pointerdown({ ...e, button: 2 });
  handlers.pointermove({ ...e, clientX: 650, buttons: 2 });
  const i = read();
  assert.ok(!i.fire && i.turn > 0);
  handlers.pointermove({ ...e, clientX: 600, buttons: 3 });
  assert.ok(read().fire);
  handlers.pointerup(e);
  handlers.pointerdown({ ...e, button: 0 });
  handlers.pointerup(e);
  assert.ok(read().fire);
  assert.equal(read().fire, false);
  handlers.wheel({ deltaY: -1 });
  assert.equal(read().switchTo, 'knife');
});

test('同时使用触摸摇杆、触摸开火和自定义键盘移动时，速度正常且可独立松开', () => {
  const { keys, handlers, node, read, down, up } = game();
  const draft = keys.current();
  keys.assign(draft, 'forward', 'KeyZ');
  keys.assign(draft, 'fire', 'KeyG');
  keys.apply(draft);
  const stick = { pointerId: 1, pointerType: 'touch', target: node, clientX: 50, clientY: 50 };
  const button = { dataset: { act: 'fire' }, classList: node.classList };
  const fire = { ...stick, pointerId: 2, target: { closest: () => button }, clientX: 800 };
  handlers.pointerdown(stick);
  handlers.pointermove({ ...stick, clientX: 120 });
  handlers.pointerdown(fire);
  down('KeyZ');
  let i = read();
  assert.ok(i.fire && i.forward > 0 && i.right > 0);
  assert.ok(Math.abs(Math.hypot(i.forward, i.right) - 1) < 1e-8);
  handlers.pointerup(stick);
  i = read();
  assert.ok(i.fire && i.forward === 1 && i.right === 0);
  handlers.pointerup(fire);
  up('KeyZ');
  i = read();
  assert.ok(!i.fire && !i.forward && !i.right);
});
