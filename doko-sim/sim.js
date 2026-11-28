/* DokoSim: pure simulation, no DOM. Works in browser (window.DokoSim) and Node (require). */
(function (root, f) { if (typeof module === 'object') module.exports = f(); else root.DokoSim = f(); })(this, function () {
  const ease = p => p * p * (3 - 2 * p);
  function DokoSim(net, sens) {
    const S = this;
    S.t = 0; S.chaos = false; S.subs = [];
    S.st = {}; net.stations.forEach(s => S.st[s.id] = s);
    S.lines = {}; S.veh = [];
    net.lines.forEach(l => {
      l.len = [0];
      for (let i = 1; i < l.shape.length; i++) l.len.push(l.len[i - 1] + Math.hypot(l.shape[i][0] - l.shape[i - 1][0], l.shape[i][1] - l.shape[i - 1][1]));
      l.cycle = 2 * (l.dwell_s + l.travel_s);
      S.lines[l.id] = l;
      l.vehicles.forEach(v => S.veh.push({ id: v.id, line: l, off: v.offset_s, doorFault: new Set(), key: null, warned: false, broken: false }));
    });
    S.eq = {}; sens.equipment_sensors.forEach(e => S.eq[e.id] = Object.assign({ ok: true }, e));
    S.types = sens.event_types; S.tpl = sens.message_templates || {}; S.mv = sens.message_vocab || {};
    S.closed = {};
    S.on = fn => S.subs.push(fn);
    S.emit = (type, d) => {
      const T = S.types[type], e = Object.assign({ t: S.t, type, severity: T.severity, push: T.push, vibrate: T.vibrate }, d);
      e.msg = T.text.replace(/\{(\w+)\}/g, (_, k) => e[k] !== undefined ? e[k] : (k === 'station_name' && e.station ? S.st[e.station].name : ''));
      S.subs.forEach(fn => fn(e)); return e;
    };
    /* Station display/announcement messages about vehicles, built from sensors.json message_templates.
     Each one is a station.message event; the server keeps the active ones (see server/API.md). */
  S.say = (name, st, v, x) => {
    const T = S.tpl[name], s = S.st[st], l = v.line, di = l.stations.indexOf(st);
    if (!T || !s || di < 0 || !S.types['station.message']) return;
    const V = (S.mv.modes || {})[l.mode] || {}, dest = S.st[l.stations[1 - di]], vi = Math.max(0, l.vehicles.findIndex(q => q.id === v.id));
    const plat = s.platforms[vi % s.platforms.length], pw = (S.mv.platform_words || {});
    const vars = { line_en: l.name, line_el: (V.name_el || l.mode) + ' ' + l.id, dest_en: dest.name, dest_el: dest.name_el, station_en: s.name, station_el: s.name_el,
      platform: plat, platform_el: plat.replace(/^\w+/, m => pw[m] || m), safety_en: V.safety_en || '', safety_el: V.safety_el || '', vehicle: v.id,
      reason_en: x.reason || '', reason_el: (S.mv.reasons_el || {})[x.reason] || x.reason || '', eta_s: x.eta_s, next_min: x.next_min, door: x.door };
    const fill = t => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] !== undefined ? vars[k] : '').replace(/\s+/g, ' ').trim();
    S.emit('station.message', { station: st, vehicle: v.id, line: l.id, topic: T.topic, severity: T.severity, text: fill(T.en), text_el: fill(T.el),
      platform: plat, destination: dest.id, ttl_s: T.ttl_s != null ? T.ttl_s : l.dwell_s, door: x.door });
  };
  S.unsay = (st, v, topic, door) => { if (S.types['station.message_cleared']) S.emit('station.message_cleared', { station: st, vehicle: v.id, line: v.line.id, topic, door }); };
  S.where = v => {
      const l = v.line, d = l.dwell_s, T = l.travel_s, c = l.cycle, ph = (((S.t + v.off) % c) + c) % c;
      const A = l.stations[0], B = l.stations[1];
      if (ph < d) return { state: 'dwell', at: A, rem: d - ph, ph };
      if (ph < d + T) return { state: 'move', from: A, to: B, p: (ph - d) / T, rem: d + T - ph, ph };
      if (ph < 2 * d + T) return { state: 'dwell', at: B, rem: 2 * d + T - ph, ph };
      return { state: 'move', from: B, to: A, p: (ph - 2 * d - T) / T, rem: c - ph, ph };
    };
    S.xy = (v, w) => {
      const l = v.line; if (w.state === 'dwell') { const s = S.st[w.at]; return [s.x, s.y]; }
      let f = ease(w.p); if (w.from === l.stations[1]) f = 1 - f;
      const L = f * l.len[l.len.length - 1]; let i = 1; while (i < l.len.length - 1 && l.len[i] < L) i++;
      const u = (L - l.len[i - 1]) / (l.len[i] - l.len[i - 1]);
      return [l.shape[i - 1][0] + u * (l.shape[i][0] - l.shape[i - 1][0]), l.shape[i - 1][1] + u * (l.shape[i][1] - l.shape[i - 1][1])];
    };
    S.doors = (v, n) => { const w = S.where(v); if (v.doorFault.has(n)) return 'fault'; return w.state === 'dwell' && !S.closed[w.at] && w.rem > 0 ? 'open' : 'closed'; };
    S.eta = id => {
      if (S.closed[id]) return [];
      const out = [];
      S.veh.forEach(v => {
        const l = v.line, i = l.stations.indexOf(id); if (i < 0 || v.broken) return;
        const w = S.where(v), tgt = i === 0 ? 0 : l.dwell_s + l.travel_s;
        const here = w.state === 'dwell' && w.at === id;
        out.push({ vehicle: v.id, line: l.id, dest: S.st[l.stations[1 - i]].name, eta: here ? 0 : (tgt - w.ph + l.cycle) % l.cycle, here });
      });
      return out.sort((a, b) => a.eta - b.eta);
    };
    S.setEquip = (id, ok) => { const e = S.eq[id]; if (e.ok === ok) return; e.ok = ok;
      S.emit(ok ? 'station.equipment_restored' : 'station.equipment_fault', { station: e.station, equipment: id, label: e.label }); };
    S.setDoor = (vid, n, ok) => { const v = S.veh.find(x => x.id === vid); if (v.doorFault.has(n) === !ok) return;
      ok ? v.doorFault.delete(n) : v.doorFault.add(n);
      S.emit(ok ? 'vehicle.door_restored' : 'vehicle.door_fault', { vehicle: vid, line: v.line.id, door: n });
      v.line.stations.forEach(st => S.say(ok ? 'door_restored' : 'door_fault', st, v, { door: n })); };
    S.setStation = (id, open, reason) => {
      if (!!S.closed[id] === !open) return;
      if (open) delete S.closed[id]; else S.closed[id] = reason || 'unspecified';
      S.emit(open ? 'station.reopened' : 'station.closed', { station: id, reason: open ? undefined : S.closed[id] });
    };
    S.setVehicle = (vid, ok, reason) => {
      const v = S.veh.find(x => x.id === vid); if (v.broken === !ok) return;
      v.broken = !ok; const w = S.where(v);
      S.emit(ok ? 'vehicle.recovered' : 'vehicle.breakdown', { vehicle: vid, line: v.line.id, station: w.at, reason: ok ? undefined : (reason || 'unspecified') });
      v.line.stations.forEach(st => { if (ok) S.say('recovered', st, v, {}); else { S.unsay(st, v, 'arrival'); S.say('breakdown', st, v, { reason: reason || 'unspecified' }); } });
    };
    const pick = a => a[Math.random() * a.length | 0];
    const chaos2 = dt => {
      Object.keys(S.st).forEach(id => { if (S.closed[id]) { if (Math.random() < dt / 40) S.setStation(id, true); } else if (Math.random() < dt / 1200) S.setStation(id, false, pick(['power failure', 'flooding', 'security incident', 'signal failure'])); });
      S.veh.forEach(v => { if (v.broken) { if (Math.random() < dt / 45) S.setVehicle(v.id, true); } else if (Math.random() < dt / 1200) S.setVehicle(v.id, false, pick(['engine fault', 'brake fault', 'power loss', 'signal failure'])); });
    };
    S.step = dt => {
      S.t += dt;
      S.veh.forEach(v => { if (v.broken) v.off -= dt; });   // a broken vehicle stands still
      if (S.chaos) {
        chaos2(dt);
        if (Math.random() < dt / 45) { const k = Object.keys(S.eq), id = k[Math.random() * k.length | 0]; S.setEquip(id, !S.eq[id].ok); }
        if (Math.random() < dt / 60) { const v = S.veh[Math.random() * S.veh.length | 0], n = 1 + (Math.random() * v.line.doors | 0); S.setDoor(v.id, n, v.doorFault.has(n)); }
      }
      S.veh.forEach(v => {
        const w = S.where(v), key = w.state + (w.at || w.from), l = v.line;
        if (key !== v.key) {
          if (v.key !== null && !S.closed[w.at || w.from]) {
            const st = w.at || w.from;
            S.emit(w.state === 'dwell' ? 'vehicle.arrived' : 'vehicle.departed', { vehicle: v.id, line: l.id, station: st });
            if (w.state === 'dwell') S.say('arrived', st, v, {});
            else { const nx = S.eta(st).find(a => a.line === l.id && a.vehicle !== v.id); S.say(nx ? 'departed' : 'departed_no_next', st, v, { next_min: nx && Math.max(1, Math.ceil(nx.eta / 60)) }); }
          }
          v.key = key; v.warned = false;
        }
        if (w.state === 'move' && !v.broken && !v.warned && w.rem <= 20) { v.warned = true; if (!S.closed[w.to]) { S.emit('vehicle.approaching', { vehicle: v.id, line: l.id, station: w.to, eta_s: Math.round(w.rem) }); S.say('approaching', w.to, v, { eta_s: Math.round(w.rem) }); } }
      });
    };
    S.step(0);
  }
  return DokoSim;
});
