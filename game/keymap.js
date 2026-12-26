(function () {
  'use strict';
  const definitions = [
    ['forward', '前进', 'KeyW'], ['back', '后退', 'KeyS'],
    ['left', '左移', 'KeyA'], ['right', '右移', 'KeyD'],
    ['turnLeft', '向左转', 'ArrowLeft'], ['turnRight', '向右转', 'ArrowRight'],
    ['fire', '开火', 'KeyJ'], ['aim', '瞄准', 'KeyF'],
    ['reload', '换弹', 'KeyR'], ['cycle', '切换武器', 'KeyQ'],
    ['jump', '跳跃', 'Space'], ['use', '安放 / 拆除', 'KeyE'],
    ['hero', '变身英雄', 'KeyH'], ['shop', '商店', 'KeyB'],
    ['pause', '暂停', 'KeyP'], ['pistol', '手枪', 'Digit1'],
    ['rifle', '步枪', 'Digit2'], ['mg', '机枪', 'Digit3'],
    ['sniper', '狙击枪', 'Digit4'], ['knife', '小刀', 'Digit5']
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
  function snapshot(map) {
    try {
      if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
      if (Object.getOwnPropertyNames(map).length !== definitions.length ||
          Object.getOwnPropertySymbols(map).length) return null;
      const result = {}, used = new Set();
      for (const [id] of definitions) {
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
    defaults, current: () => Object.assign({}, active), valid: map => !!snapshot(map),
    name, assign, apply, key: id => typeof id === 'string' && names[id] ? name(active[id]) : '',
    action: code => typeof code === 'string' && actions[code] || '',
    rows: () => definitions.map(([id, title]) => ({ id, name: title, code: active[id], label: name(active[id]) }))
  };
}());
