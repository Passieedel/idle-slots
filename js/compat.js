// Small fill-ins for older Android WebViews (Chrome 69 to 72, e.g. a Galaxy S8 that never updated its WebView).
// Plain ES5 on purpose, so it runs even where the game scripts would not.
(function () {
  if (!Object.fromEntries) {
    Object.fromEntries = function (list) {
      var out = {};
      Array.prototype.forEach.call(Array.from(list), function (kv) { out[kv[0]] = kv[1]; });
      return out;
    };
  }
  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, 'flat', { configurable: true, writable: true, value: function (depth) {
      var d = depth === undefined ? 1 : Number(depth) || 0;
      var flat = function (arr, n) {
        return arr.reduce(function (acc, x) { return acc.concat(Array.isArray(x) && n > 0 ? flat(x, n - 1) : [x]); }, []);
      };
      return flat(this, d);
    } });
  }
  if (!Array.prototype.flatMap) {
    Object.defineProperty(Array.prototype, 'flatMap', { configurable: true, writable: true, value: function (fn, self) {
      return Array.prototype.map.call(this, fn, self).flat(1);
    } });
  }
})();
