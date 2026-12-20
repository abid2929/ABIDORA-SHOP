/* Abidora Shop data layer.
   On cPanel it talks to api.php (orders saved on the server).
   Where api.php is missing (GitHub Pages demo) it keeps everything in this browser only. */
(function(){
  'use strict';
  var LS = {
    get: function(k, d){ try{ var v = localStorage.getItem('abd_' + k); return v ? JSON.parse(v) : d; }catch(e){ return d; } },
    set: function(k, v){ try{ localStorage.setItem('abd_' + k, JSON.stringify(v)); }catch(e){} }
  };
  var mode = null; // 'server' | 'demo'

  function api(action, body){
    var opt = body ? { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body), credentials:'same-origin' }
                   : { credentials:'same-origin', cache:'no-store' };
    return fetch('api.php?a=' + encodeURIComponent(action), opt).then(function(r){
      var ct = r.headers.get('content-type') || '';
      if (ct.indexOf('json') < 0) throw new Error('no-api');
      return r.json();
    }).then(function(j){ if (j && j.ok === false) { var e = new Error(j.error || 'error'); e.api = j; throw e; } return j; });
  }

  function detect(){
    if (mode) return Promise.resolve(mode);
    if (location.protocol === 'file:') { mode = 'demo'; return Promise.resolve(mode); }
    return api('ping').then(function(){ mode = 'server'; return mode; }, function(){ mode = 'demo'; return mode; });
  }

  function loadDefaults(){
    return fetch('data/catalog.json', { cache:'no-store' }).then(function(r){ return r.json(); });
  }

  function demoCatalog(){
    return loadDefaults().then(function(def){
      var over = LS.get('products', {}), set = LS.get('settings', {});
      def.products = def.products.map(function(p){ return Object.assign({}, p, over[p.id] || {}); });
      def.settings = Object.assign({}, def.settings, set);
      return def;
    });
  }

  function orderId(){
    var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; };
    return 'ABD-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  window.Store = {
    LS: LS,
    mode: function(){ return mode; },
    detect: detect,
    defaults: loadDefaults,
    catalog: function(){
      return detect().then(function(m){
        if (m === 'server') return api('catalog').then(function(j){ return j.data; });
        return demoCatalog();
      });
    },
    placeOrder: function(order){
      return detect().then(function(m){
        if (m === 'server') return api('order', order).then(function(j){ return j.id; });
        var id = orderId(), list = LS.get('orders', []);
        list.unshift(Object.assign({ id:id, time:new Date().toISOString(), status:'new' }, order));
        LS.set('orders', list);
        return id;
      });
    },
    addLead: function(lead){
      return detect().then(function(m){
        if (m === 'server') return api('lead', lead);
        var list = LS.get('leads', []);
        list.unshift(Object.assign({ time:new Date().toISOString() }, lead));
        LS.set('leads', list);
        return { ok:true };
      });
    },
    api: api
  };
})();
