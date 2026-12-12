/* The atlas shark's ASCII specimen, projected from profile into a top view. */
(() => {
  const columns = [
    "x", "x;xx        xxx", "x;++xx  xxx+x", "x+--//x//-+",
    "+--/xxx/-x", "x-//xxx/x", "x-/xxxx", "x/xxx",
    "x//xx", "x////x", "x-///x", "x----x",
    "x----x", "x----x", "x---++", "----++x",
    "x----++x", "x///--+x", "x////-+x", "//x//-+x xx",
    "x/xxx/--+;:x", "x/xxx//-+;;x", "x/xxx//-+;;", "-/xxx//-++x",
    "x-/////--++x", "x--////-++x", "++-///--++x", "x++-----++;x",
    "x++----++;;:", "x++---++;;::", "x++----++;:::x", "x+-----++;:::x",
    "x--///-++;::,x", "x-////--+;::,x", "--/////-+;:::x", "x-//xxx/-+;;::x",
    "x-//xxx/--+;::x", "x-//xxx//-+;;;x", "x1-/xxx//-+;;;x    x", "x;+-//x//--++;;    xx",
    "x::;2-/////--++;x  x//x", "x,::;+--///--++;;x x-//x", "x:,::;3+-----++;;;;x-//x", "x:::::;++----++;;;;;+-//x",
    "x;;::xx;4+----+;;:::;+--/", "xxxxx   x+----++;::::;;+-x", "x5----++;:::::;+-", "x--/--++;::,::;+x",
    "x-///--+;::,::;x", "x/////-+;:::::x", "/xx//-+;;:::x", "/xxx/-++;:::x",
    "xxxx//-+;;;;x", "xxxx//-+;;;;x", "xxxx//-++;;;", "x////--++;;+",
    "x///--++;;+x", "x//--++;;;+x", "x----+;;;;;x", "x---++;;:;;x",
    "--++;;:::;x", "--++;:::::x", "--++;:: ::x", "x-++;: ,::x",
    "x--+; :, :x", "x/-+;:::::x", "x/-+;;::::x", "x/--+;:::;x",
    "//-+;;;;;x", "x/-+;;;;+x", "x--++;;++x", "x-++;;++-",
    "-++;;++x", "x+o;;;+x", "x;;;;;+x", "x;:::;+x",
    "::::;;", "x::::x", "x:,::x", "x,:x",
    "xx", "xx",
  ];

  const outline = [
    [0, .008], [.04, .031], [.09, .014], [.17, .022], [.28, .037], [.42, .056],
    [.56, .068], [.68, .076], [.79, .063], [.89, .047], [.96, .024], [1, .005],
  ];
  const palette = [
    ['#f4b72e', '#97650e'], ['#ee7848', '#b3542d'], ['#df5172', '#b03f63'],
    ['#ab63bb', '#854c99'], ['#6e9aff', '#4a6aa5'],
  ];
  const cream = ['#eee4e1', '#504a4c'];
  const violet = ['#b5afdb', '#67597f'];
  const eye = ['#ff995c', '#b85025'];
  const fullTurn = Math.PI * 2;
  const quarterEllipse = .55228475;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const randomBetween = (min, max) => min + (max - min) * Math.random();

  function smoothstep(start, end, value) {
    const position = clamp((value - start) / (end - start), 0, 1);
    return position * position * (3 - 2 * position);
  }

  function halfWidth(fromTail) {
    const index = outline.findIndex(([position]) => position >= fromTail);
    if (index === 0) return outline[0][1];
    const [start, narrow] = outline[index - 1];
    const [end, wide] = outline[index];
    return narrow + (wide - narrow) * (fromTail - start) / (end - start);
  }

  const sections = columns.map((column, index) => {
    const fromTail = index / (columns.length - 1);
    const width = halfWidth(fromTail);
    const fin = smoothstep(.395, .485, fromTail) * (1 - smoothstep(.485, .642, fromTail));
    const cells = Array.from(column, (character, row) => {
      if (character === ' ') return null;
      const across = column.length === 1 ? 0 : 2 * row / (column.length - 1) - 1;
      const tip = smoothstep(.48, 1, Math.abs(across)) * fin;
      const accent = palette[Number(character) - 1];
      return {
        glyph: accent ? '+' : character,
        accent: Boolean(accent),
        ink: accent || (character === 'o' ? eye : 'x/'.includes(character) ? cream : violet),
        lane: across * width + Math.sign(across) * .095 * tip,
        sweep: .061 * tip,
      };
    }).filter(Boolean);
    return { fromNose: 1 - fromTail, width, cells };
  });

  // Both swimmers are built from the same cross sections. Load the longer swim only near Contact.
  const contact = document.querySelector('.contact__shark');
  if (contact && 'IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import('./contact-shark.js')
        .then(module => module.startSwim(contact, sections))
        .catch(error => console.error(error));
    }, { rootMargin: '400px' });
    near.observe(contact);
  }

  function makeRoute(width, height, {turn, reverse, drift}) {
    const length = turn ? clamp(width * .38, 124, 228) : clamp(width * .35, 136, 318);
    const offscreen = length * 1.22;
    const upper = height * (.29 + drift);
    const lower = height * (.78 + drift);
    const turnX = width * .64;
    const turnY = (upper + lower) / 2;
    const radiusX = Math.min(width * .23, length * .41);
    const tangentX = radiusX * quarterEllipse;
    const tangentY = (lower - upper) * .5 * quarterEllipse;
    const start = [-length * .12, turn ? upper + height * .11 : height * (.69 + drift)];
    const curves = turn ? [
      [start, [width * .18, upper + height * .11], [width * .32, upper], [turnX, upper]],
      [[turnX, upper], [turnX + tangentX, upper], [turnX + radiusX, turnY - tangentY], [turnX + radiusX, turnY]],
      [[turnX + radiusX, turnY], [turnX + radiusX, turnY + tangentY], [turnX + tangentX, lower], [turnX, lower]],
      [[turnX, lower], [width * .36, lower], [width * .08, lower - height * .08], [-offscreen, lower - height * .08]],
    ] : [
      [start, [width * .12, height * (.72 + drift)], [width * .21, height * (.59 - drift)], [width * .42, height * (.61 - drift)]],
      [[width * .42, height * (.61 - drift)], [width * .63, height * (.63 - drift)], [width * .79, height * (.77 + drift)], [width + offscreen, height * (.68 + drift)]],
    ];

    // Sample by travelled distance so short curve segments do not accelerate the head.
    const points = [{x: reverse ? width - start[0] : start[0], y: start[1], distance: 0}];
    for (const curve of curves) {
      for (let step = 1; step <= 60; step++) {
        const t = step / 60;
        const back = 1 - t;
        const weights = [back ** 3, 3 * back ** 2 * t, 3 * back * t ** 2, t ** 3];
        const x = curve.reduce((sum, point, index) => sum + point[0] * weights[index], 0);
        const y = curve.reduce((sum, point, index) => sum + point[1] * weights[index], 0);
        const previous = points.at(-1);
        const mappedX = reverse ? width - x : x;
        points.push({x: mappedX, y, distance: previous.distance + Math.hypot(mappedX - previous.x, y - previous.y)});
      }
    }

    function pointAt(distance) {
      let first = 0;
      let last = points.length - 1;
      while (last - first > 1) {
        const middle = Math.floor((first + last) / 2);
        if (points[middle].distance <= distance) first = middle;
        else last = middle;
      }
      const start = points[first];
      const end = points[last];
      const ratio = (distance - start.distance) / (end.distance - start.distance);
      return {x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio};
    }

    function at(distance) {
      const position = pointAt(distance);
      const before = pointAt(distance - 2);
      const after = pointAt(distance + 2);
      const dx = after.x - before.x;
      const dy = after.y - before.y;
      const span = Math.hypot(dx, dy);
      return {...position, tx: dx / span, ty: dy / span};
    }

    return {width, height, length, distance: points.at(-1).distance, at};
  }

  function advance(swimmer, seconds) {
    const {route, distance, pace} = swimmer;
    const before = route.at(distance - route.length * .13);
    const ahead = route.at(distance + route.length * .13);
    const bend = Math.abs(Math.atan2(before.tx * ahead.ty - before.ty * ahead.tx, before.tx * ahead.tx + before.ty * ahead.ty));
    const turnEffort = smoothstep(.18, .96, bend);
    const cadence = .5 + .5 * Math.sin(swimmer.age * .76 + swimmer.rhythm);
    const targetEffort = .20 + .25 * cadence + .48 * turnEffort;
    swimmer.effort += (targetEffort - swimmer.effort) * (1 - Math.exp(-seconds * 2.4));
    swimmer.phase += seconds * fullTurn * (.37 + .35 * swimmer.effort);
    // The stronger tail beat bends the body first and feeds forward speed gradually.
    const targetSpeed = pace * (.86 + .28 * swimmer.effort) * (1 - .25 * turnEffort);
    swimmer.speed += (targetSpeed - swimmer.speed) * (1 - Math.exp(-seconds * 1.55));
    swimmer.distance += seconds * route.length * swimmer.speed;
    swimmer.age += seconds;
  }

  function frameFor(swimmer, still) {
    const {route, distance, phase, effort} = swimmer;
    const centre = route.at(distance - route.length * .48);
    const opacity = still ? 1 : smoothstep(0, .40, swimmer.age) * (1 - smoothstep(route.distance - route.length * .4, route.distance, distance));
    return {route, distance, phase, effort, centre, length: route.length, opacity};
  }

  function drawWake(ctx, frame) {
    const {route, distance, length, opacity} = frame;
    const tail = distance - length;
    const spacing = length * .055;
    const newest = Math.floor(tail / spacing);
    ctx.fillStyle = '#9b91d2';
    for (let index = newest; index > newest - 7; index--) {
      const gap = (tail - index * spacing) / length;
      const point = route.at(index * spacing);
      const side = Math.sin(index * 2.18) * length * (.02 + gap * .22);
      ctx.globalAlpha = opacity * .26 * (1 - smoothstep(.03, .41, gap));
      ctx.fillText(index % 3 ? '.' : ':', point.x - point.ty * side, point.y + point.tx * side);
    }
  }

  function draw(ctx, frame, width, height, surface, darkPage) {
    const {route, distance, length, phase, effort, opacity} = frame;
    const fontSize = Math.max(3.9, length / 46);
    const amplitude = .048 + .072 * effort;
    ctx.save();
    ctx.font = `500 ${fontSize}px Menlo, Monaco, Consolas, monospace`;
    drawWake(ctx, frame);
    ctx.globalAlpha = opacity * .97;
    let eyePosition;
    for (const {fromNose, cells} of sections) {
      // Each section follows the head's former position and banks along its own tangent.
      const spine = route.at(distance - fromNose * length);
      if (spine.x < -length * .2 || spine.x > width + length * .2) continue;
      const angle = phase - 4.8 * fromNose;
      const envelope = fromNose ** 2 * (.38 + .62 * fromNose);
      const derivative = fromNose * (.76 + 1.86 * fromNose);
      const bend = length * amplitude * envelope * Math.sin(angle);
      const slope = amplitude * (derivative * Math.sin(angle) - 4.8 * envelope * Math.cos(angle));
      const normalLength = Math.hypot(1, slope);
      const normalX = (-spine.ty + spine.tx * slope) / normalLength;
      const normalY = (spine.tx + spine.ty * slope) / normalLength;
      for (const {glyph, ink, lane, sweep} of cells) {
        const x = spine.x - spine.ty * bend + length * (lane * normalX - sweep * spine.tx);
        const y = spine.y + spine.tx * bend + length * (lane * normalY - sweep * spine.ty);
        const color = ink[Number(!darkPage && y / height < surface(x / width))];
        if (glyph === 'o') {
          eyePosition = {x, y, color};
        } else {
          ctx.fillStyle = color;
          ctx.fillText(glyph, x, y);
        }
      }
    }
    if (eyePosition) {
      ctx.font = `700 ${fontSize * 1.14}px Menlo, Monaco, Consolas, monospace`;
      ctx.fillStyle = eyePosition.color;
      ctx.fillText('o', eyePosition.x, eyePosition.y);
    }
    ctx.restore();
  }

  window.createBentosIdent = () => {
    const setting = new URLSearchParams(location.search).get('shark');
    const preview = setting === 'turn' || setting === 'pass';
    const wait = () => randomBetween(45, 100);
    let remaining = preview ? .4 : Math.random() < .12 ? randomBetween(1.6, 3.2) : wait();
    let lastElapsed, swimmer, stillFrame;

    function reset() {
      lastElapsed = undefined;
      swimmer = undefined;
      if (preview) remaining = .4;
    }

    function start(width, height) {
      const style = {
        turn: preview ? setting === 'turn' : Math.random() < .27,
        reverse: !preview && Math.random() < .5,
        drift: preview ? 0 : randomBetween(-.055, .055),
      };
      const pace = preview ? .64 : randomBetween(.55, .70);
      return {style, route: makeRoute(width, height, style), pace, speed: pace, distance: 0,
        effort: .37, phase: 1.25, rhythm: preview ? 0 : randomBetween(0, fullTurn), age: 0};
    }

    return {
      reset,
      sample(elapsed, visible, width, height, still) {
        if (!visible) {
          reset();
          return null;
        }
        const seconds = lastElapsed === undefined ? 0 : Math.min(.09, (elapsed - lastElapsed) / 1000);
        lastElapsed = elapsed;
        if (still) {
          if (!preview) return null;
          if (!stillFrame || stillFrame.route.width !== width || stillFrame.route.height !== height) {
            const pose = start(width, height);
            pose.distance = pose.route.distance * (pose.style.turn ? .46 : .50);
            stillFrame = frameFor(pose, true);
          }
          return stillFrame;
        }
        if (!swimmer) {
          remaining -= seconds;
          if (remaining > 0) return null;
          swimmer = start(width, height);
          remaining = preview ? Infinity : wait();
        }
        if (swimmer.route.width !== width || swimmer.route.height !== height) {
          const progress = swimmer.distance / swimmer.route.distance;
          swimmer.route = makeRoute(width, height, swimmer.style);
          swimmer.distance = swimmer.route.distance * progress;
        }
        advance(swimmer, seconds);
        if (swimmer.distance >= swimmer.route.distance) {
          swimmer = undefined;
          return null;
        }
        return frameFor(swimmer, false);
      },
      draw,
    };
  };
})();
