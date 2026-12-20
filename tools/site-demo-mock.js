// The phone of the demo: answers what the display would ask Velin, from made-up rides. Nothing leaves the page.
// The page around it picks a ride with postMessage({ velinDemo: 'show', scene }); a tap here tells it to stop playing.
window.VelinDemo = (function () {
  var name = 'ready', state, since = 0
  function copy(o) { return JSON.parse(JSON.stringify(o)) }
  // night mode follows sunset at the destination: put it where it is noon (or, for the night ride, midnight) right now
  function sun(s, night) {
    if (s.dest_lon == null) return
    var d = new Date(), h = d.getUTCHours() + d.getUTCMinutes() / 60
    var noon = (((-15 * (h - 12) + 180) % 360) + 360) % 360 - 180
    s.dest_lat = 0; s.dest_lon = night ? (((noon + 360) % 360) - 180) : noon
  }
  // The moving ride: a made-up route through a made-up grid, in metres (x east, y north), ridden faster than life so
  // that something happens while you watch. 'nav', 'map' and 'climb' are views of the same ride.
  var ROUTE = [[0, 0], [0, 220], [200, 220], [200, 460], [420, 460]], PACE = 20   // metres a second
  var TURNS = [['TURN_RIGHT', 'Kastanienallee'], ['TURN_LEFT', 'Oderberger Straße'], ['TURN_RIGHT', 'Bernauer Straße'], ['GO_STRAIGHT', 'Tempelhofer Feld']]
  var POIS = [['water', 45, 150], ['cafe', 110, 250], ['toilets', 150, 520]]
  // a town's worth of streets: the ones the route takes are main roads, the others bend a little
  var STREETS = [], XS = [-200, -135, -70, 0, 62, 128, 200, 268, 345, 420, 492, 560, 628], YS = [-200, -130, -62, 14, 82, 150, 220, 298, 378, 460, 528, 600, 672]
  XS.forEach(function (x, i) {
    var main = x === 0 || x === 200 || x === 420, w = main ? 0 : (i % 2 ? 9 : -7)
    STREETS.push({ major: main, p: [[x, -240], [x + w, 40], [x - w, 330], [x, 720]] })
  })
  YS.forEach(function (y, i) {
    var main = y === 220 || y === 460, w = main ? 0 : (i % 2 ? -8 : 10)
    STREETS.push({ major: main, p: [[-260, y], [-40, y + w], [300, y - w], [700, y]] })
  })
  STREETS.push({ major: false, p: [[-260, -40], [-60, 120], [110, 330], [330, 520], [520, 700]] })
  var AHEAD = 240   // how much of the route the map gets, so it stays close up
  var LEG = ROUTE.slice(1).map(function (p, i) { return Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1]) })
  var TOTAL = LEG.reduce(function (a, b) { return a + b }, 0), rideSince = 0
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches
  function riding(n) { return n === 'nav' || n === 'map' || n === 'climb' }
  function pointAt(d) {
    var i = 0
    while (i < LEG.length - 1 && d > LEG[i]) d -= LEG[i++]
    var a = ROUTE[i], b = ROUTE[i + 1], f = d / LEG[i]   // before the start and past the end: straight on
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
  }
  function metres(m) { return m >= 1000 ? [(m / 1000).toFixed(1), 'km'] : [String(Math.max(10, Math.round(m / 10) * 10)), 'm'] }
  function move(s) {
    var d = still ? 0 : ((Date.now() - rideSince) / 1000 * PACE) % TOTAL
    var pos = pointAt(d), back = pointAt(d - 15), ahead = pointAt(d + 15)   // the heading turns softly through a corner
    var h = Math.atan2(ahead[0] - back[0], ahead[1] - back[1]), sin = Math.sin(h), cos = Math.cos(h)
    function rel(p) { var x = p[0] - pos[0], y = p[1] - pos[1]; return [Math.round(x * cos - y * sin), Math.round(x * sin + y * cos)] }
    var i = 0, end = LEG[0]
    while (i < LEG.length - 1 && d >= end) end += LEG[++i]
    var turn = TURNS[i], dist = metres(end - d), goal = metres(8400 - d)
    s.turn = s.car_direction = turn[0]
    s.next_street = turn[1]
    s.current_street = i ? TURNS[i - 1][1] : 'Schönhauser Allee'
    s.dist_to_turn = dist.join(' '); s.dist_to_turn_value = dist[0]; s.dist_to_turn_unit = dist[1]
    s.dist_to_target = goal.join(' ')
    s.completion_percent = 42.5 + d / 84
    s.speed_kmh = 17 + Math.round(Math.sin(d / 60))
    s.heading = (h * 180 / Math.PI + 360) % 360
    s.pois = POIS.map(function (p) {
      var at = rel([p[1], p[2]])
      return { kind: p[0], dist_m: Math.round(Math.hypot(at[0], at[1]) / 10) * 10, dir: Math.round(Math.atan2(at[0], at[1]) * 180 / Math.PI), at: at }
    })
    if (!s.path) return
    var rest = [], sum = 0
    LEG.forEach(function (l, k) { sum += l; if (sum > d && sum < d + AHEAD) rest.push(rel(ROUTE[k + 1])) })
    rest.push(rel(pointAt(Math.min(TOTAL, d + AHEAD))))
    s.path.points = [rel(pointAt(d - 40)), [0, 0]].concat(rest)
    s.path.turn = i < LEG.length - 1 && end - d < AHEAD ? rel(ROUTE[i + 1]) : null
    s.path.streets = STREETS.map(function (l) { return { major: l.major, p: l.p.map(rel) } })
  }
  function set(n) {
    if (!window.VELIN_SCENES[n]) return
    if (riding(n) && !riding(name)) rideSince = Date.now()
    name = n; state = copy(window.VELIN_SCENES[n]); since = Date.now()
    sun(state, n === 'night')
  }
  function fresh() {
    state.updated_ms = Date.now()
    if (state.sos && state.sos.phase === 'countdown') {
      var left = 8 - Math.floor((Date.now() - since) / 1000)
      if (left <= 0) set('sossent'), state.updated_ms = Date.now(); else state.sos.left = left
    }
    if (state.sos && state.sos.phase === 'sent') state.sos.sent_at = since
    var s = copy(state)
    if (riding(name)) move(s)
    return s
  }
  function command(a) {
    if (a === 'sos/start') set('soscountdown')
    else if (a === 'sos/now') set('sossent')
    else if (a === 'sos/cancel' || a === 'sos/stop') set('map')
    else if (/^(route|place|dock|bike\/go)\//.test(a)) set('map')
    else if (a === 'places') set('places')
    else if (/^(call|message|msg|reply)/.test(a)) set('map')
    else if (/^media\/(toggle|play|pause)/.test(a) && state.media) state.media.playing = !state.media.playing
  }
  // the display's own open screens (lists, questions) close when another ride is picked
  function reset() {
    skip = ''; bikeOpen = false; placesUntil = 0; appsUntil = 0; askUntil = 0; placeAsk = ''; dockAsk = ''; arrowView = false; shown = ''
    Ride.pan.x = Ride.pan.y = 0
  }
  set('ready')
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.velinDemo !== 'show') return
    reset(); set(e.data.scene)
    if (name === 'places') placesUntil = Date.now() + 3600000   // the list is one of the display's own screens
    if (window.velin) poll()
  })
  addEventListener('pointerdown', function () { parent.postMessage({ velinDemo: 'touched' }, location.origin) }, true)
  return {
    req: function (method, path) {
      if (method === 'POST') command(path.slice(1))
      return fresh()
    }
  }
})()
