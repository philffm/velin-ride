// "Try it": the real browser display of Velin Ride (velin-demo/, built from this repo by tools/build_site.py) in a picture
// of an e-reader case, riding a made-up route. It plays by itself while in view; a tap on a step or on the screen hands
// over to the visitor. The steps and their scenes are in the page (data-scenes, data-ms).
(function () {
  var stage = document.getElementById('vl-stage'), frame = document.getElementById('vl-frame')
  var buttons = Array.prototype.slice.call(document.querySelectorAll('.vl-demo-steps button'))
  if (!stage || !frame || !buttons.length) return

  var steps = buttons.map(function (b) {
    var ms = {}
    if (b.dataset.ms) { var p = b.dataset.ms.split(':'); ms[p[0]] = +p[1] }
    return { scenes: b.dataset.scenes.split(','), ms: ms }
  })
  var at = 0, sub = 0, timer, held = false   // held: the visitor took over, so scrolling back does not start it again

  // The display sits on the screen of the case picture (grip on the left). The picture is a perspective view, so the
  // frame is tilted onto the screen's four corners, given in the picture's own pixels.
  var IMG_W = 507, QUAD = [[48, 102], [394, 73], [396, 592], [46, 607]], W = 402, H = 544
  function fit() {
    var k = stage.clientWidth / IMG_W
    var q = QUAD.map(function (p) { return [p[0] * k, p[1] * k] })
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1]
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3
    var det = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / det, h = (dx1 * dy3 - dx3 * dy1) / det
    frame.style.transform = 'matrix3d(' + [(x1 - x0 + g * x1) / W, (y1 - y0 + g * y1) / W, 0, g / W, (x3 - x0 + h * x3) / H, (y3 - y0 + h * y3) / H, 0, h / H, 0, 0, 1, 0, x0, y0, 0, 1].join(',') + ')'
  }

  function mark() {
    buttons.forEach(function (b, i) { if (i === at) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current') })
  }
  function show() {
    if (frame.contentWindow) frame.contentWindow.postMessage({ velinDemo: 'show', scene: steps[at].scenes[sub] }, location.origin)
  }
  // how long the picture on show stays: the moving map longer than the rest
  function stay(usual) { return steps[at].ms[steps[at].scenes[sub]] || usual }
  function next() {
    if (++sub >= steps[at].scenes.length) { sub = 0; at = (at + 1) % steps.length; mark() }
    show(); play()
  }
  function play() { clearTimeout(timer); timer = setTimeout(next, stay(3500)) }
  function pause() { clearTimeout(timer) }
  // a step shows its pictures once, then stays on the last
  function pick(i) {
    held = true; pause(); at = i; sub = 0; mark(); show()
    var on = function () { if (sub + 1 < steps[i].scenes.length) timer = setTimeout(function () { sub++; show(); on() }, stay(3000)) }
    on()
  }

  buttons.forEach(function (b, i) { b.addEventListener('click', function () { pick(i) }) })
  addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.velinDemo === 'touched') { held = true; pause() } })
  frame.addEventListener('load', show)
  fit()
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else addEventListener('resize', fit)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return
  new IntersectionObserver(function (es) { if (!es[0].isIntersecting) pause(); else if (!held) play() }, { threshold: 0.5 }).observe(frame)
})()

// the road between the film and the demo: a wave as wide as the window, with the stops on it
;(function () {
  var road = document.querySelector('.vl-road')
  if (!road) return
  var rider = road.querySelector('.vl-rider'), pois = road.querySelectorAll('.vl-poi')
  function y(x, w) { return 200 + 18 * Math.sin(2 * Math.PI * (x - w / 2) / 640) }
  function lay() {
    var w = road.clientWidth, d = '', x
    for (x = -60; x <= w + 72; x += 12) d += (d ? 'L' : 'M') + x + ' ' + y(x, w).toFixed(1)
    road.querySelectorAll('path[class]').forEach(function (p) { p.setAttribute('d', d) })
    rider.style.offsetPath = 'path("' + d + '")'
    var span = Math.min(w, 1180), left = (w - span) / 2
    road.querySelectorAll('.vl-tree').forEach(function (t, i) {
      var at = left + span * (i + 1) / pois.length
      t.style.left = at + 'px'; t.style.top = y(at, w) - 44 + 'px'
    })
    pois.forEach(function (b, i) {
      var at = left + span * (i + 0.5) / pois.length
      b.style.left = at + 'px'; b.style.top = y(at, w) - 36 + 'px'
    })
  }
  // the why of a stop is a small bubble that sits on it
  pois.forEach(function (b) {
    var tip = document.getElementById(b.getAttribute('popovertarget'))
    tip.addEventListener('toggle', function (e) {
      if (e.newState !== 'open') return
      var r = b.getBoundingClientRect(), mid = r.left + r.width / 2
      var width = tip.offsetWidth, max = document.documentElement.clientWidth
      var left = Math.max(12, Math.min(mid - width / 2, max - 12 - width))
      tip.style.left = left + scrollX + 'px'
      tip.style.top = r.top + scrollY - tip.offsetHeight - 12 + 'px'
      tip.style.setProperty('--vl-tip', Math.max(20, Math.min(mid - left, width - 20)) + 'px')
    })
  })
  lay()
  addEventListener('resize', function () {
    lay()
    document.querySelectorAll('.vl-why:popover-open').forEach(function (t) { t.hidePopover() })
  })
})()
