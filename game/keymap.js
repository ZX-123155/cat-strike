(function () {
  'use strict';
  const definitions = [
    ['forward', '前进', 'KeyW'], ['back', '后退', 'KeyS'],
    ['left', '左移', 'KeyA'], ['right', '右移', 'KeyD'],
    ['turnLeft', '向左转', 'ArrowLeft'], ['turnRight', '向右转', 'ArrowRight'],
    ['fire', '开火', 'KeyJ'], ['aim', '瞄准', 'KeyF'],
    ['reload', '换弹', 'KeyR'],
    ['jump', '跳跃', 'Space'], ['use', '安放 / 拆除', 'KeyE'],
    ['hero', '觉醒 / 技能', 'KeyH'], ['shop', '商店', 'KeyB'],
    ['pause', '暂停', 'KeyP'], ['primary', '主武器', 'Digit1'],
    ['secondary', '副武器', 'Digit2'], ['melee', '近战武器', 'Digit3'],
    ['lookUp', '抬头', 'KeyI'], ['lookDown', '低头', 'KeyK'], ['level', '视角回正', 'KeyL']
  ];
  const labels = Object.assign(Object.create(null), {
    Space: '空格', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ShiftLeft: '左Shift', ShiftRight: '右Shift'
  });
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') labels['Key' + letter] = letter;
  for (let n = 0; n <= 9; n++) {
    labels['Digit' + n] = String(n);
    labels['Numpad' + n] = '小键' + n;
  }
  const names = Object.create(null);
  for (const [id, title] of definitions) names[id] = title;
  const ids = Object.keys(names);
  let active, actions;
  function name(code) {
    return typeof code === 'string' && labels[code] || '';
  }
  function defaults() {
    const map = {};
    for (const [id, , code] of definitions) map[id] = code;
    return map;
  }
  // 只接受完整的键位快照。读取字段描述符，避免执行不可信的属性访问器。
  function snapshot(map, fields = ids) {
    try {
      if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
      if (Object.getOwnPropertyNames(map).length !== fields.length ||
          Object.getOwnPropertySymbols(map).length) return null;
      const result = {}, used = new Set();
      for (const id of fields) {
        const item = Object.getOwnPropertyDescriptor(map, id);
        if (!item || !item.enumerable || !name(item.value) || used.has(item.value)) return null;
        result[id] = item.value;
        used.add(item.value);
      }
      return result;
    } catch (e) { return null; }
  }
  function apply(map) {
    const next = snapshot(map);
    if (!next) return false;
    const reverse = Object.assign(Object.create(null), {
      ArrowUp: 'forward', ArrowDown: 'back', ShiftLeft: 'holdAim', ShiftRight: 'holdAim'
    });
    // 主绑定优先，方向键和 Shift 的副功能仅在该键未被占用时生效。
    for (const [id] of definitions) reverse[next[id]] = id;
    active = next;
    actions = reverse;
    return true;
  }
  // 1.0 和 1.3 都有 20 个动作，按完整字段区分。原枪种的非默认绑定按槽位继承。
  const oldSlots = { primary: ['rifle', 'mg', 'sniper'], secondary: ['pistol'], melee: ['knife'] };
  const oldCodes = { pistol:'Digit1', rifle:'Digit2', mg:'Digit3', sniper:'Digit4', knife:'Digit5' };
  const legacy = ids.filter(id => !oldSlots[id]).concat('cycle', Object.keys(oldCodes));
  const firstVersion = legacy.filter(id => !['lookUp','lookDown','level'].includes(id));
  function migrate(map) {
    const current = snapshot(map);
    if (current) return current;
    const old = snapshot(map, legacy) || snapshot(map, firstVersion);
    if (!old) return null;
    const next = {}, used = new Set();
    for (const id of ids) {
      const source = oldSlots[id] ? oldSlots[id].find(k => old[k] !== oldCodes[k]) : id;
      if (source && old[source]) {
        next[id] = old[source];
        used.add(next[id]);
      }
    }
    // 先分配所有仍空闲的默认键，再为受冲突影响的动作选备用键。
    for (const [id, , preferred] of definitions) {
      if (next[id] || used.has(preferred)) continue;
      next[id] = preferred;
      used.add(preferred);
    }
    for (const id of ids) if (!next[id]) {
      next[id] = Object.keys(labels).find(k=>k.startsWith('Key') && k!=='KeyQ' && !used.has(k));
      used.add(next[id]);
    }
    return snapshot(next);
  }
  function assign(map, id, code) {
    const next = snapshot(map);
    if (!next || typeof id !== 'string' || !names[id]) return { ok: false, message: '无效的按键设置' };
    if (!name(code)) return { ok: false, message: code === 'Escape' ? 'Esc 固定用于返回' : '不支持这个按键' };
    const old = next[id];
    if (old === code) return { ok: true, message: names[id] + ' 已是 ' + name(code) };
    const other = Object.keys(next).find(key => next[key] === code);
    try {
      if (!Object.getOwnPropertyDescriptor(map, id).writable ||
          (other && !Object.getOwnPropertyDescriptor(map, other).writable)) {
        return { ok: false, message: '按键设置不可修改' };
      }
      map[id] = code;
      if (other) map[other] = old;
    } catch (e) { return { ok: false, message: '按键设置不可修改' }; }
    return { ok: true, message: other ? '已交换' + names[id] + '与' + names[other] + '的按键' :
      names[id] + ' 已设为 ' + name(code) };
  }
  apply(defaults());
  window.Keymap = {
    defaults, current: () => Object.assign({}, active), valid: map => !!snapshot(map), migrate,
    name, assign, apply, key: id => typeof id === 'string' && names[id] ? name(active[id]) : '',
    action: code => typeof code === 'string' && actions[code] || '',
    rows: () => definitions.map(([id, title]) => ({ id, name: title, code: active[id], label: name(active[id]) }))
  };
}());
