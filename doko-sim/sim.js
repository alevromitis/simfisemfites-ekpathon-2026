/* DokoSim: pure simulation, no DOM. Works in browser (window.DokoSim) and Node (require). */
(function (create) {
  const DokoSim = create();
  if (typeof window === 'object') window.DokoSim = DokoSim;
  if (typeof module === 'object') module.exports = DokoSim;
})(function () {
  const ease = p => p * p * (3 - 2 * p);
  function DokoSim(net, sens) {
    const S = this;
    S.t = 0; S.chaos = false; S.subs = [];
    S.st = {}; net.stations.forEach(s => S.st[s.id] = s);
    S.lines = {}; S.veh = [];
    net.lines.forEach(l => {
      const order = l.stations.map((_, index) => index);
      const last = order.length - 1;
      const shuttle = [...order, ...order.slice(1, -1).reverse()];
      let cursor = 0, time = 0;
      l.paths = order.slice(1).map(index => {
        const stop = S.st[l.stations[index]], start = S.st[l.stations[index - 1]];
        const end = l.shape.findIndex(([x, y], point) => point > cursor && x === stop.x && y === stop.y);
        const points = end < 0 ? [[start.x, start.y], [stop.x, stop.y]] : l.shape.slice(cursor, end + 1);
        if (end >= 0) cursor = end;
        const lengths = [0];
        for (let i = 1; i < points.length; i++) {
          lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
        }
        return { points, lengths };
      });
      l.visits = shuttle.map((index, i) => {
        const previous = shuttle[(i + shuttle.length - 1) % shuttle.length], next = shuttle[(i + 1) % shuttle.length];
        const path = Math.min(index, next), dwell = time, move = dwell + l.dwell_s;
        time = move + (l.travel_between_s?.[path] ?? l.travel_s);
        return { dwell, move, end: time, at: l.stations[index], next: l.stations[next], path, forward: index < next,
          destination: l.stations[index < next ? last : 0], arrivalDestination: l.stations[previous < index ? last : 0] };
      });
      l.cycle = time;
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
     Each one is a station.message event; the server keeps the active ones (see API.md). */
  S.say = (name, st, v, x) => {
    const T = S.tpl[name], s = S.st[st], l = v.line, di = l.stations.indexOf(st);
    if (!T || !s || di < 0 || !S.types['station.message']) return;
    const V = (S.mv.modes || {})[l.mode] || {}, dest = S.st[S.where(v).destination];
    const platformIndex = dest.id === l.stations[0] ? 1 : 0;
    const plat = l.mode === 'metro' ? s.platforms[platformIndex % s.platforms.length] : 'Stop', pw = (S.mv.platform_words || {});
    const vars = { line_en: l.name, line_el: l.name_el || (V.name_el || l.mode) + ' ' + l.id, dest_en: dest.name, dest_el: dest.name_el, station_en: s.name, station_el: s.name_el,
      platform: plat, platform_el: plat.replace(/^\w+/, m => pw[m] || m), safety_en: V.safety_en || '', safety_el: V.safety_el || '', vehicle: v.id,
      reason_en: x.reason || '', reason_el: (S.mv.reasons_el || {})[x.reason] || x.reason || '', eta_s: x.eta_s, next_min: x.next_min, door: x.door };
    const fill = t => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] !== undefined ? vars[k] : '').replace(/\s+/g, ' ').trim();
    S.emit('station.message', { station: st, vehicle: v.id, line: l.id, topic: T.topic, severity: T.severity, text: fill(T.en), text_el: fill(T.el),
      platform: plat, destination: dest.id, ttl_s: T.ttl_s != null ? T.ttl_s : l.dwell_s, door: x.door });
  };
  S.unsay = (st, v, topic, door) => { if (S.types['station.message_cleared']) S.emit('station.message_cleared', { station: st, vehicle: v.id, line: v.line.id, topic, door }); };
  S.where = v => {
      const l = v.line, ph = ((S.t + v.off) % l.cycle + l.cycle) % l.cycle;
      const visit = l.visits.find(item => ph < item.end);
      if (ph < visit.move) return { state: 'dwell', at: visit.at, rem: visit.move - ph, ph,
        destination: visit.destination, arrivalDestination: visit.arrivalDestination };
      return { state: 'move', from: visit.at, to: visit.next, p: (ph - visit.move) / (visit.end - visit.move),
        rem: visit.end - ph, ph, path: visit.path, forward: visit.forward, destination: visit.destination };
    };
    S.xy = (v, w) => {
      if (w.state === 'dwell') { const s = S.st[w.at]; return [s.x, s.y]; }
      const { points, lengths } = v.line.paths[w.path];
      const progress = w.forward ? ease(w.p) : 1 - ease(w.p);
      const distance = progress * lengths[lengths.length - 1];
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < distance) i++;
      const fraction = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
      return [points[i - 1][0] + fraction * (points[i][0] - points[i - 1][0]),
        points[i - 1][1] + fraction * (points[i][1] - points[i - 1][1])];
    };
    S.doors = (v, n) => { const w = S.where(v); if (v.doorFault.has(n)) return 'fault'; return w.state === 'dwell' && !S.closed[w.at] && w.rem > 0 ? 'open' : 'closed'; };
    S.eta = id => {
      if (S.closed[id]) return [];
      const out = [];
      S.veh.forEach(v => {
        const l = v.line;
        if (v.broken || !l.stations.includes(id)) return;
        const w = S.where(v), here = w.state === 'dwell' && w.at === id;
        let eta = here ? 0 : Infinity, destination = w.destination;
        if (!here) for (const visit of l.visits) {
          if (visit.at !== id) continue;
          const wait = (visit.dwell - w.ph + l.cycle) % l.cycle;
          if (wait < eta) { eta = wait; destination = visit.arrivalDestination; }
        }
        out.push({ vehicle: v.id, line: l.id, dest: S.st[destination].name, eta, here });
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
            const arriving = w.state === 'dwell';
            S.emit(arriving ? 'vehicle.arrived' : 'vehicle.departed', { vehicle: v.id, line: l.id, station: st,
              destination: arriving ? w.arrivalDestination : w.destination });
            if (arriving) S.say('arrived', st, v, {});
            else { const nx = S.eta(st).find(a => a.line === l.id && a.vehicle !== v.id); S.say(nx ? 'departed' : 'departed_no_next', st, v, { next_min: nx && Math.max(1, Math.ceil(nx.eta / 60)) }); }
          }
          v.key = key; v.warned = false;
        }
        if (w.state === 'move' && !v.broken && !v.warned && w.rem <= 20) { v.warned = true; if (!S.closed[w.to]) { S.emit('vehicle.approaching', { vehicle: v.id, line: l.id, station: w.to, destination: w.destination, eta_s: Math.round(w.rem) }); S.say('approaching', w.to, v, { eta_s: Math.round(w.rem) }); } }
      });
    };
    S.step(0);
  }
  return DokoSim;
});
