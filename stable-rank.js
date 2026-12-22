(function (root) {
  "use strict";

  function clean(value) {
    var text = String(value == null ? "" : value).trim();
    return typeof text.normalize === "function" ? text.normalize("NFC") : text;
  }

  function displayKey(player, occurrence) {
    return JSON.stringify([clean(player && player.name), clean(player && player.team), occurrence]);
  }

  function score(player, field) {
    var value = Number(player && player[field]);
    return Number.isFinite(value) ? value : 0;
  }

  function sort(players, scoreField, previousOrder) {
    var occurrences = new Map();
    var prior = previousOrder instanceof Map ? previousOrder : new Map();
    var rows = (Array.isArray(players) ? players : []).map(function (player, index) {
      var base = JSON.stringify([clean(player && player.name), clean(player && player.team)]);
      var occurrence = occurrences.get(base) || 0;
      occurrences.set(base, occurrence + 1);
      return { player: player, index: index, key: displayKey(player, occurrence) };
    });

    rows.sort(function (a, b) {
      var scoreDiff = score(b.player, scoreField) - score(a.player, scoreField);
      if (scoreDiff !== 0) return scoreDiff;

      var previousA = prior.get(a.key);
      var previousB = prior.get(b.key);
      if (previousA !== undefined && previousB !== undefined) return previousA - previousB;
      if (previousA !== undefined) return -1;
      if (previousB !== undefined) return 1;
      return a.index - b.index;
    });

    return rows;
  }

  function orderMap(rows) {
    return new Map((rows || []).map(function (row, index) {
      return [row.key, index];
    }));
  }

  var api = Object.freeze({ sort: sort, orderMap: orderMap });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.DawriStableRank = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
