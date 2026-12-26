// 定向靶场只补足刷新费用，实际商店照常抽签、扣费。正常通关测试禁止使用此辅助函数。
'use strict';
const assert = require('node:assert/strict');
module.exports = function buyInRange(s, id) {
  const {Sim, Growth, Market} = window;
  const balance = s.player.money;
  for (let i = 0; i < 500; i++) {
    const card = Market.items(s).find(o => o.id === id && !o.sold);
    if (card) {
      assert(!card.disabled, id + ' 不可购');
      const message = Sim.buy(s, id);
      assert.equal(s.player.money, balance - card.price, id + ' 价格不符');
      assert(Market.items(s).find(o => o.id === id).sold);
      return message;
    }
    s.player.money += Growth.refreshCost(s);
    assert.equal(Sim.buy(s,'refresh'), '商品已刷新');
    assert.equal(s.player.money,balance);
  }
  assert.fail('500 批未能刷到 '+id);
};
