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
      l.vehicles.forEach(v => S.veh.push({ id: v.id, line: l, off: v.offset_s, doorFault: new Set(), key: null, warned: false }));
    });
    S.eq = {}; sens.equipment_sensors.forEach(e => S.eq[e.id] = Object.assign({ ok: true }, e));
    S.types = sens.event_types;
    S.on = fn => S.subs.push(fn);
    S.emit = (type, d) => {
      const T = S.types[type], e = Object.assign({ t: S.t, type, severity: T.severity, push: T.push, vibrate: T.vibrate }, d);
      e.msg = T.text.replace(/\{(\w+)\}/g, (_, k) => e[k] !== undefined ? e[k] : (k === 'station_name' && e.station ? S.st[e.station].name : ''));
      S.subs.forEach(fn => fn(e)); return e;
    };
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
    S.doors = (v, n) => { const w = S.where(v); if (v.doorFault.has(n)) return 'fault'; return w.state === 'dwell' && w.rem > 0 ? 'open' : 'closed'; };
    S.eta = id => {
      const out = [];
      S.veh.forEach(v => {
        const l = v.line, i = l.stations.indexOf(id); if (i < 0) return;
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
      S.emit(ok ? 'vehicle.door_restored' : 'vehicle.door_fault', { vehicle: vid, line: v.line.id, door: n }); };
    S.step = dt => {
      S.t += dt;
      if (S.chaos) {
        if (Math.random() < dt / 45) { const k = Object.keys(S.eq), id = k[Math.random() * k.length | 0]; S.setEquip(id, !S.eq[id].ok); }
        if (Math.random() < dt / 60) { const v = S.veh[Math.random() * S.veh.length | 0], n = 1 + (Math.random() * v.line.doors | 0); S.setDoor(v.id, n, v.doorFault.has(n)); }
      }
      S.veh.forEach(v => {
        const w = S.where(v), key = w.state + (w.at || w.from), l = v.line;
        if (key !== v.key) {
          if (v.key !== null) S.emit(w.state === 'dwell' ? 'vehicle.arrived' : 'vehicle.departed', { vehicle: v.id, line: l.id, station: w.at || w.from });
          v.key = key; v.warned = false;
        }
        if (w.state === 'move' && !v.warned && w.rem <= 20) { v.warned = true; S.emit('vehicle.approaching', { vehicle: v.id, line: l.id, station: w.to, eta_s: Math.round(w.rem) }); }
      });
    };
    S.step(0);
  }
  return DokoSim;
});
