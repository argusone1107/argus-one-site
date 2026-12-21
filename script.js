(() => {
  // Fixed values from the saved sketch; its design controls stay off the page.
  const settings = { length: 1872, wobble: 6, jitter: 0.6, weight: 14, gray: 10, displayScale: 1.2, growMs: 9000, holdMs: 10000 };
  new p5((p) => {
    let trail = [], visible = 0, started = 0, phase = 'growth', phaseAt = 0, seedWobble = 0;
    const activeTrailLength = () => Math.round(settings.length * (p.windowWidth <= 700 ? 0.7 : 1));
    function generateTrail() {
      trail = [];
      const length = activeTrailLength();
      const margin = 19 + settings.weight / 2;
      const scale = settings.displayScale;
      const baseMinX = 10 + margin, baseMaxX = p.width - 10 - margin;
      const baseMinY = 10 + margin, baseMaxY = p.height - 10 - margin;
      const minX = p.width / 2 + (baseMinX - p.width / 2) / scale;
      const maxX = p.width / 2 + (baseMaxX - p.width / 2) / scale;
      const minY = p.height / 2 + (baseMinY - p.height / 2) / scale;
      const maxY = p.height / 2 + (baseMaxY - p.height / 2) / scale;
      let x = p.random(minX + 30, maxX - 30);
      let y = p.random(minY + 30, maxY - 30);
      let angle = p.random(p.TWO_PI);
      const stepSize = 2.6;
      const angleMemory = [];
      seedWobble = p.random(1000);
      for (let i = 0; i < length; i++) {
        trail.push({ x, y, progress: i / length });
        const n = p.noise(seedWobble + i * .02);
        const drift = p.map(n, 0, 1, -1, 1) * settings.wobble * .035;
        const fracture = (p.random() - .5) * settings.jitter * .7;
        let antiLoop = 0;
        if (angleMemory.length > 10) {
          const average = angleMemory.reduce((a, b) => a + b, 0) / angleMemory.length;
          antiLoop = (angle - average) * -.12;
        }
        angle += drift + fracture + antiLoop;
        angleMemory.push(angle);
        if (angleMemory.length > 18) angleMemory.shift();
        let nextX = x + p.cos(angle) * stepSize;
        let nextY = y + p.sin(angle) * stepSize;
        if (nextX < minX || nextX > maxX) {
          angle = p.PI - angle;
          nextX = x + p.cos(angle) * stepSize;
          nextY = y + p.sin(angle) * stepSize;
        }
        if (nextY < minY || nextY > maxY) {
          angle = -angle;
          nextX = x + p.cos(angle) * stepSize;
          nextY = y + p.sin(angle) * stepSize;
        }
        if (i > 30) {
          for (let j = 0; j < i - 20; j += 4) {
            if (p.dist(nextX, nextY, trail[j].x, trail[j].y) < settings.weight * .9) {
              angle += p.random(-1.2, 1.2);
              nextX = x + p.cos(angle) * stepSize;
              nextY = y + p.sin(angle) * stepSize;
              break;
            }
          }
        }
        x = p.constrain(nextX, minX, maxX);
        y = p.constrain(nextY, minY, maxY);
      }
      visible = 1; started = p.millis(); phase = 'growth';
    }
    function drawTrail(count, alpha = 255) {
      p.push();
      p.translate(p.width / 2, p.height / 2);
      p.scale(settings.displayScale);
      p.translate(-p.width / 2, -p.height / 2);
      p.noFill(); p.stroke(settings.gray, alpha); p.strokeCap(p.ROUND); p.strokeJoin(p.ROUND);
      for (let i = 0; i < count - 1; i++) {
        const a = trail[i], b = trail[i + 1], t = Math.pow(a.progress, 1.6);
        const weight = p.map(t, 0, 1, settings.weight * .15, settings.weight);
        a.diameter = Math.max(.8, weight + p.map(p.noise(i * .03), 0, 1, -weight * .12, weight * .12));
        p.strokeWeight(a.diameter);
        p.line(a.x, a.y, b.x, b.y);
      }
      p.pop();
    }
    function pointHitsTrail(x, y) {
      // Undo the centre-based scale used by drawTrail.
      const scale = settings.displayScale;
      x = p.width / 2 + (x - p.width / 2) / scale;
      y = p.height / 2 + (y - p.height / 2) / scale;
      const padding = 10 / scale;
      for (let i = 1; i < visible; i++) {
        const a = trail[i - 1], b = trail[i], dx = b.x - a.x, dy = b.y - a.y;
        const t = p.constrain(((x-a.x)*dx + (y-a.y)*dy) / (dx*dx + dy*dy || 1), 0, 1);
        if (p.dist(x, y, a.x+t*dx, a.y+t*dy) <= a.diameter / 2 + padding) return true;
      }
      return false;
    }
    p.setup = () => {
      const canvas = p.createCanvas(p.windowWidth, p.windowHeight);
      canvas.elt.id = 'generative-layer';
      canvas.position(0, 0);
      canvas.style('position', 'fixed'); canvas.style('inset', '0'); canvas.style('z-index', '2'); canvas.style('pointer-events', 'none');
      p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
      generateTrail();
      // Capture the click before the underlying image can toggle colour or navigate.
      window.addEventListener('click', (event) => {
        if (event.detail === 0 || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        if (event.target.closest?.('a:not(.work-card), button, input, select, textarea')) return;
        if (phase === 'fade' || phase === 'waiting-next') return;
        const rect = canvas.elt.getBoundingClientRect();
        const x = (event.clientX - rect.left) * p.width / rect.width;
        const y = (event.clientY - rect.top) * p.height / rect.height;
        if (!pointHitsTrail(x, y)) return;
        event.preventDefault();
        event.stopPropagation();
        phase = 'fade';
        phaseAt = p.millis();
      }, true);
    };
    p.draw = () => {
      p.clear();
      if (phase === 'growth') {
        visible = Math.min(trail.length, Math.max(1, Math.floor((p.millis() - started) / settings.growMs * trail.length)));
        if (visible >= trail.length) { phase = 'hold'; started = p.millis(); }
      } else if (phase === 'hold' && p.millis() - started >= settings.holdMs) {
        phase = 'waiting';
      }
      if (phase === 'fade') {
        const alpha = p.map(p.millis() - phaseAt, 0, 950, 255, 0, true);
        drawTrail(Math.min(visible, trail.length), alpha);
        if (p.millis() - phaseAt > 950) { phase = 'waiting-next'; phaseAt = p.millis(); }
      } else if (phase !== 'waiting-next') {
        drawTrail(visible);
      } else if (p.millis() - phaseAt > 2500) {
        generateTrail();
      }
    };
    p.windowResized = () => { p.resizeCanvas(p.windowWidth, p.windowHeight); generateTrail(); };
  });
})();
