/* 评分引擎：与 App 中 lib/models.dart 的 scoreScale / hasCriticalFlag 逐行对应。
 * 同时支持浏览器(window.Scoring)与 Node(require) 调用，便于自动化对拍验证。 */
(function (root) {
  'use strict';

  function findInterpretation(list, value) {
    if (!list || !list.length) return null;
    for (var i = 0; i < list.length; i++) {
      if (value >= list[i].min && value <= list[i].max) return list[i];
    }
    return list[list.length - 1];
  }

  function scoreScale(scale, answers) {
    var total = 0;
    var i, a, item;
    for (i = 0; i < scale.items.length; i++) {
      item = scale.items[i];
      if (!item.countInTotal) continue;           // 如 SDQ 亲社会题不计入困难总分
      a = answers[i];
      if (a === undefined || a === null || a < 0 || a >= item.options.length) continue;
      total += item.options[a].score;
    }

    var interp = findInterpretation(scale.interpretations, total);
    var subScores = null;
    if (scale.subScales && scale.subScales.length) {
      subScores = [];
      for (var s = 0; s < scale.subScales.length; s++) {
        var ss = scale.subScales[s];
        var subTotal = 0;
        for (var k = 0; k < ss.itemIds.length; k++) {
          var idx = scale.items.findIndex(function (it) { return it.id === ss.itemIds[k]; });
          if (idx < 0 || idx >= answers.length) continue;
          var ans = answers[idx];
          if (ans === undefined || ans === null || ans < 0 || ans >= scale.items[idx].options.length) continue;
          subTotal += scale.items[idx].options[ans].score;
        }
        var si = findInterpretation(ss.interpretations, subTotal);
        subScores.push({
          name: ss.name,
          score: subTotal,
          level: si ? si.level : '',
          advice: si ? si.advice : ''
        });
      }
    }

    return {
      total: total,
      level: interp ? interp.level : '',
      advice: interp ? interp.advice : '',
      subScores: subScores
    };
  }

  function hasCriticalFlag(scale, answers) {
    var flags = scale.criticalItems || [];
    for (var i = 0; i < flags.length; i++) {
      var c = flags[i];
      var idx = scale.items.findIndex(function (it) { return it.id === c.itemId; });
      if (idx < 0 || idx >= answers.length) continue;
      var a = answers[idx];
      if (a === undefined || a === null || a < 0 || a >= scale.items[idx].options.length) continue;
      if (scale.items[idx].options[a].score >= c.minScore) return true;
    }
    return false;
  }

  var api = {scoreScale: scoreScale, hasCriticalFlag: hasCriticalFlag};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Scoring = api;
})(typeof window !== 'undefined' ? window : globalThis);
