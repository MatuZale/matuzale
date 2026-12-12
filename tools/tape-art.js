// Executed by the development print script inside Chromium, never on a visitor’s device.
export async function printSleeves(assets) {
  const W = 184,
    H = 328,
    D = 45;
  const stock = [
    [
      'kodlab',
      '02',
      'KODLAB',
      'LEARNING LAB',
      '#1b1922',
      '#fff0d2',
      ['#ffbd23', '#f5792d', '#e24747', '#bb3965', '#337fc0', '#47ab99'],
    ],
    [
      'bentos',
      '01',
      'BENTOS',
      'OCEAN SIGNAL',
      '#061641',
      '#edfaff',
      ['#b7f830', '#65e8c1', '#2caccf', '#3d7bef', '#183d95'],
    ],
    [
      'agent',
      '03',
      'AGENT CONTROL',
      'WORKFLOW SYSTEM',
      '#21182b',
      '#f4e3c4',
      ['#f6af65', '#f36b86', '#d74394', '#934987', '#474191'],
    ],
    [
      'art',
      '05',
      'ATTRACTORS',
      'CHAOS ON TAPE',
      '#f4e6c6',
      '#191621',
      ['#ffc238', '#ef8234', '#e94458', '#b63d9a', '#623daf'],
    ],
    [
      'spacewar',
      '04',
      'SPACEWAR!',
      'ARCADE / 1962',
      '#171b2c',
      '#ffe1b3',
      ['#ffc167', '#ed855d', '#d96763', '#a25789', '#7455ac'],
      248,
      13,
    ],
    [
      'cold',
      '06',
      'COLDCHAIN',
      'TEMPERATURE DATA',
      '#e0f0df',
      '#07344b',
      ['#fe895a', '#ffd95e', '#80e1b4', '#40b7d0', '#2775aa'],
      202,
      40,
    ],
    [
      'finance',
      '07',
      'FINANCE',
      'DATA / PYTHON',
      '#153932',
      '#f6eccb',
      ['#f8bc54', '#ed8a38', '#d3583b', '#98b977', '#40a691'],
      251,
      12,
    ],
    [
      'cloud',
      '08',
      'STUDENT DATA',
      'CLOUD / ML',
      '#f9e9c4',
      '#25253d',
      ['#e8ae23', '#ed7c33', '#cd424c', '#914179', '#446799'],
      107,
      60,
    ],
    [
      'sound',
      '09',
      'PENDULUM',
      'SOUND / CANVAS',
      '#171e38',
      '#f4e8cc',
      ['#f39e82', '#ffbe65', '#eb795b', '#4ea8b1', '#4183bf'],
      137,
      98,
    ],
    [
      'nbody',
      '10',
      'N-BODY',
      'GRAVITY SIMULATION',
      '#191923',
      '#ffe8cb',
      ['#ffc965', '#ed9e57', '#e2705c', '#be5064', '#803d6e'],
      256,
      11,
    ],
    [
      'orbitals',
      '11',
      'ORBITALS',
      'WAVEFUNCTION ATLAS',
      '#09152b',
      '#f4e8cb',
      ['#fa873b', '#e75533', '#9d3e51', '#4871ac', '#3db6cd'],
      254,
      11,
    ],
    [
      'physics',
      '12',
      'PHYSICS LAB',
      'INTERACTIVE SCIENCE',
      '#f1dc9f',
      '#28263b',
      ['#d96f58', '#e69d57', '#bb5272', '#85578a', '#39334d'],
      240,
      26,
    ],
    [
      'quantum',
      '13',
      'QUANTUM',
      'RESEARCH ARCHIVE',
      '#e9e4e6',
      '#3b3151',
      ['#eea267', '#d16c71', '#ad6083', '#815480', '#54416c'],
      213,
      18,
    ],
    [
      'ww',
      '14',
      'WW',
      'DOCUMENT FLOW',
      '#102e2e',
      '#f2d69f',
      ['#f3c477', '#dc9454', '#996747', '#649575', '#3c7162'],
      249,
      10,
    ],
    [
      'box-field',
      '15',
      'BOX FIELD STUDIO',
      'FIXED / MERGED CELLS',
      '#18171d',
      '#fcf0d9',
      ['#f4b72e', '#ee7848', '#df5172', '#ab63bb', '#6e9aff'],
      255,
      9,
    ],
    [
      'nori',
      '16',
      'NORI LAGUNA',
      'EVOLVING AQUARIUM',
      '#233c3c',
      '#f9e7b9',
      ['#ebb95d', '#e17d49', '#b2573f', '#3e817a', '#254962'],
    ],
  ].map(([id, ch, title, tag, paper, ink, bands, fold, span]) => ({
    id,
    ch,
    title,
    tag,
    paper,
    ink,
    bands,
    fold,
    span,
  }));
  const pics = {};
  await Promise.all(
    Object.entries(assets).map(async ([name, src]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      pics[name] = img;
    })
  );
  function press(tape, face) {
    const { id, ch, title, tag, paper, ink, bands } = tape;
    const w = face === 'spine' ? D : W;
    const canvas = document.createElement('canvas');
    const dpi = face === 'spine' || face === 'tape' ? 2 : 3;
    canvas.width = w * dpi;
    canvas.height = H * dpi;
    const c = canvas.getContext('2d', { willReadFrequently: true });
    c.scale(dpi, dpi);
    const rect = (x, y, w, h, fill) => {
      c.fillStyle = fill;
      c.fillRect(x, y, w, h);
    };
    const outline = (x, y, w, h, col = ink, line = 0.75) => {
      c.strokeStyle = col;
      c.lineWidth = line;
      c.strokeRect(x, y, w, h);
    };
    const dot = (x, y, r, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    };
    function text(s, x, y, size, color = ink, weight = 800, track = 0, length = 0, mono = false) {
      c.save();
      c.font =
        weight +
        ' ' +
        size +
        'px ' +
        (mono
          ? 'Menlo,Consolas,monospace'
          : weight >= 900
            ? '"Arial Black",Arial,Helvetica,sans-serif'
            : 'Arial,Helvetica,sans-serif');
      c.fillStyle = color;
      if ('letterSpacing' in c) c.letterSpacing = track + 'px';
      c.translate(x, y);
      if (length) c.scale(length / c.measureText(s).width, 1);
      c.fillText(s, 0, 0);
      c.restore();
    }
    function VHS(x, y, width, col = ink) {
      outline(x + 0.6, y + 0.6, width - 1.2, width * 0.495 - 1.2, col, 1.05);
      text('VHS', x + 2.25, y + width * 0.399, width * 0.417, col, 900, -0.6, width - 4.1);
    }
    function code(x, y, width, h, col = ink) {
      let i = 0;
      const str = '1101010110001011' + (+ch + 1024).toString(2) + '0100110101100110001110010100110101011';
      for (const bit of str) {
        if (bit === '1') rect(x + (width * i) / str.length, y, width / str.length + 0.08, h, col);
        i++;
      }
    }
    function stripe(x, y, w, h) {
      bands.forEach((v, i) => rect(x, y + (h * i) / bands.length, w, h / bands.length + 0.1, v));
    }
    function grid(spacing, col) {
      for (let x = 0; x <= w; x += spacing) rect(x, 0, 0.4, H, col);
      for (let y = 0; y <= H; y += spacing) rect(0, y, w, 0.4, col);
    }
    function line(s, col, lw) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.stroke(new Path2D(s));
    }
    function label(y, col = ink) {
      rect(10, y, 164, 0.75, col);
      text('TM / VIDEO LIBRARY', 10, y + 10, 6.6, col, 800, 0.3);
      text('CAT.  TM-' + ch, 128, y + 10, 6.4, col, 700, 0.15, 46, true);
    }
    function globe(x, y, r, col) {
      c.strokeStyle = col;
      c.lineWidth = 0.85;
      for (const i of [1, 0.75, 0.34]) {
        c.beginPath();
        c.ellipse(x, y, r * i, r, 0, 0, Math.PI * 2);
        c.stroke();
      }
      for (const j of [-0.54, 0, 0.54]) {
        const s = Math.sqrt(1 - j * j) * r;
        rect(x - s, y + r * j - 0.4, 2 * s, 0.8, col);
      }
    }
    function kodlab() {
      VHS(11, 13, 35);
      text('TM / VIDEO LIBRARY', 53, 20, 7.3, ink, 800, 0.2, 86);
      text('PERSONAL ARCHIVE', 53, 29, 5.7, ink, 600, 1, 86);
      text('KODLAB', 8, 76, 45, ink, 900, -2.5, 162);
      rect(11, 83, 159, 1.3, ink);
      text(tag, 11, 96, 9.2, ink, 800, 1.5);
      text('VOL. 01', 117, 96, 7.4, ink, 700, 0.4, 34, true);
      // The six diagonal bands turn the corner onto the real spine.
      bands.forEach((b, i) => {
        const lift = 11.4 * i;
        line('M-3 ' + (205 + lift) + ' H19 L188 ' + (85 + lift), b, 10.6);
      });
      c.save();
      c.translate(61, 205);
      c.rotate(-0.617);
      rect(-16, -7, 68, 14, paper);
      text('TM • 02', -7, 3.8, 10, ink, 900, 0.3, 51);
      c.restore();
      text('T-120', 62, 287, 36, ink, 900, -1.7, 108);
      text('HIGH QUALITY VIDEO', 66, 298, 6.5, ink, 800, 1.1, 103);
      rect(10, 276, 40, 22, ink);
      text('HQ', 12, 294, 19, paper, 900, -1.2, 35);
      rect(10, 305, 164, 0.85, ink);
      text('VIDEO CASSETTE', 11, 317, 7, ink, 800, 0.48, 78);
      code(118, 309, 55, 9);
    }
    function bentos() {
      rect(0, 0, W, H, '#03164a');
      rect(0, 0, W, 28, '#b1ee32');
      VHS(11, 7, 28, paper);
      text('TM / VIDEO LIBRARY', 46, 17, 7.3, paper, 900, 0.15, 85);
      text('01', 151, 20, 16, paper, 900, -1, 22);
      c.drawImage(pics.logo, 5, 33, 160, 50.8);
      text(tag, 12, 95, 9, ink, 800, 2);
      rect(11, 101, 161, 0.8, '#87ffc9');
      c.save();
      c.beginPath();
      c.rect(0, 106, W, 151);
      c.clip();
      c.drawImage(pics.globe, -11, 11, 204, 296);
      c.restore();
      stripe(0, 250, W, 13);
      text('T-120', 8, 297, 36, ink, 900, -2, 111);
      text('HI-FI', 138, 281, 11, bands[0], 900, -0.35, 34);
      text('STEREO', 138, 292, 6.4, ink, 700, 0.7, 34);
      label(305, '#c7fc61');
    }
    function agent() {
      grid(8, '#ec8ba315');
      rect(11, 13, 161, 0.82, ink);
      rect(11, 16, 161, 0.55, ink);
      text('T-120', 8, 55, 40, ink, 900, -2.25, 117);
      globe(155, 39, 16.3, '#da9f7c');
      rect(11, 63, 161, 0.85, ink);
      stripe(11, 67, 61, 4);
      text('VIDEO CASSETTE', 92, 72, 7.2, ink, 800, 0.45, 79);
      for (let j = 0; j < 20; j++) {
        const color = 'hsl(' + (337 - j * 4) + ' 74% ' + (66 - j * 1.52) + '%)';
        for (let i = 0; i < 34; i++) {
          const x = (i - (j % 2) * 0.5) * 5.85;
          const y = 95 + j * 5.87 + Math.sin(0.038 * x - 0.14 * j) * 4;
          dot(x, y, 1.1 + 1.67 * (0.5 + 0.5 * Math.cos(j * 0.31 + x * 0.027)), color);
        }
      }
      // Four tracks from the project's original mixing console.
      rect(17, 117, 108, 66, '#271a31');
      outline(17, 117, 108, 66, ink, 0.88);
      [46, 88, 58, 101].forEach((x, i) => {
        const y = 132 + i * 12;
        rect(26, y, 89, 0.63, ink);
        dot(x, y, 5, paper);
        dot(x, y, 3.1, ['#ffa753', '#f668ae', '#68bddf', '#ffce71'][i]);
      });
      text('AGENT', 10, 245, 32, ink, 900, -1.8, 117);
      text('CONTROL', 9, 273, 32, ink, 900, -1.8, 162);
      text(tag, 11, 286, 8, ink, 700, 1.15);
      rect(11, 292, 161, 0.8, ink);
      VHS(142, 300, 30);
      text('TM / VIDEO LIBRARY', 11, 308, 7, ink, 800, 0.4);
      text('HIGH QUALITY  /  CH 03', 11, 316, 5.9, ink, 500, 0, 92, true);
    }
    function art() {
      rect(0, 0, W, H, paper);
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(W, 0);
      c.lineTo(W, 197);
      c.arcTo(W, 269, 112, 269, 72);
      c.lineTo(0, 269);
      c.clip();
      rect(0, 0, W, 269, '#110f20');
      c.drawImage(pics.attractor, -14, 83, 230, 177);
      c.restore();
      bands.forEach((v, i) => {
        const r = 56 + i * 4.6;
        line('M-3 ' + (196 + r) + ' H110 A' + r + ' ' + r + ' 0 0 0 ' + (110 + r) + ' 196 V-1', v, 4.92);
      });
      text('T-120', 8, 47, 44, paper, 900, -2.6, 137);
      rect(10, 55, 143, 12, paper);
      text('ULTRA COLOR', 15, 64, 7.8, ink, 900, 0.55, 78);
      text('05', 132, 64, 8, ink, 900, 0, 13);
      text(tag, 11, 80, 7.5, paper, 700, 1.2, 101);
      text('ATTRACTORS', 9, 297, 23, ink, 900, -1.4, 163);
      rect(11, 301, 161, 1, ink);
      text('TM / VIDEO LIBRARY', 11, 315, 7.6, ink, 900, 0.4, 98);
      VHS(145, 305, 27);
    }
    function nori() {
      rect(0, 0, W, H, '#8e9984');
      grid(12, '#233c3c75');
      rect(10, 13, 164, 68, paper);
      text('NORI', 15, 44, 34, ink, 900, -1.75, 98);
      text('LAGUNA', 15, 74, 34, ink, 900, -1.75, 150);
      VHS(134, 22, 31);
      rect(0, 90, 184, 177, paper);
      c.save();
      c.beginPath();
      c.rect(0, 91, 184, 171);
      c.clip();
      c.drawImage(pics.nori, -3, 19, 190, 275.5);
      c.drawImage(pics.fish, 17, 195, 96, 33.68);
      c.restore();
      stripe(0, 258, 184, 11);
      rect(0, 269, 184, 59, paper);
      text('T-120', 9, 300, 30, ink, 900, -1.6, 85);
      text('TM / HOME VIDEO', 103, 288, 6.45, ink, 900, 0.3, 69);
      text('AQUARIUM SERIES', 103, 298, 6.45, ink, 700, 0.4, 69);
      rect(11, 305, 161, 0.85, ink);
      text(tag, 11, 317, 7.3, ink, 700, 1.15);
      text('CH 16', 146, 317, 6, ink, 700, 0, 26, true);
    }
    // Each face meets its spine on the left. Keep the carrying bands at the
    // same elevation as the printed edge, even on the more pictorial covers.
    function plate(img, top, bottom, offset = 0, height = 267) {
      c.save();
      c.beginPath();
      c.rect(0, top, W, bottom - top);
      c.clip();
      c.drawImage(img, 0, offset, W, height);
      c.restore();
    }
    function head() {
      VHS(11, 12, 32);
      text('TM / VIDEO LIBRARY', 50, 21, 7.2, ink, 800, 0.18, 84);
      text('T-120', 144, 23, 11, ink, 900, -0.4, 29);
      rect(11, 34, 162, 0.95, ink);
    }
    function spacewar() {
      stripe(0, 0, W, 7);
      text('SPACE', 9, 46, 34, ink, 900, -1.7, 100);
      text('WAR!', 8, 83, 44, ink, 900, -2.5, 102);
      VHS(125, 22, 44, bands[0]);
      text('ARCADE', 126, 61, 9, ink, 800, 1, 44);
      text('1962', 126, 75, 12, bands[1], 900, 1, 44);
      plate(pics.spacewar, 89, 251, 14);
      stripe(0, 248, W, 13);
      text('T-120', 9, 297, 35, ink, 900, -1.5, 103);
      text('CH 04', 131, 284, 10, bands[0], 800, 0.4, 41, true);
      text('AV ONLY', 131, 297, 7.3, ink, 800, 0.3, 41);
      label(305);
    }
    function cold() {
      rect(0, 0, W, 35, ink);
      VHS(10, 9, 34, paper);
      text('COLDCHAIN', 50, 23, 18, paper, 900, -1, 122);
      text('T-120', 8, 83, 52, ink, 900, -3, 151);
      text(tag, 12, 97, 8, ink, 800, 1.6, 116);
      rect(0, 108, W, 155, '#0e334c');
      for (let x = 6; x < 174; x += 9) rect(x, 116, 0.42, 139, '#7ecaca55');
      for (let y = 116; y < 258; y += 9) rect(0, y, 175, 0.42, '#7ecaca55');
      bands.forEach((v, i) => {
        const y = 206 + i * 8;
        line('M-3 ' + y + ' H39 L77 ' + (y - 41) + ' H106 L146 ' + (y - 81) + ' H188', v, 7.6);
      });
      for (let j = 0; j <= 16; j++) {
        rect(10, 119 + 4 * j, j % 4 ? 4 : 11, 0.8, '#e1faff');
        if (!(j % 4)) text(String(20 - (j / 4) * 10), 25, 122 + 4 * j, 6.6, paper, 600, 0.15, 0, true);
      }
      text('°C', 41, 123, 7, paper, 800);
      rect(0, 260, W, 5, bands[0]);
      text('HQ', 9, 297, 29, ink, 900, -1.35, 46);
      text('SENSOR SERIES', 75, 285, 8.35, ink, 900, 0.95, 97);
      text('VIDEO CASSETTE', 75, 296, 7.1, ink, 700, 1.65, 97);
      label(305);
    }
    function finance() {
      grid(9.2, '#efe5bb14');
      head();
      text('FINANCE', 9, 70, 34, ink, 900, -1.7, 161);
      text(tag, 11, 84, 8, ink, 900, 0.8, 84, true);
      code(111, 77, 61, 8);
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = bands[i];
        c.lineWidth = 5;
        c.beginPath();
        c.arc(84, 171, 66 - i * 7, -0.5 * Math.PI, Math.PI * 0.5);
        c.stroke();
        rect(0, 234.5 - i * 7, 84, 5, bands[i]);
        rect(84, 102.5 + i * 7, 100, 5, bands[i]);
      }
      for (let i = 0; i < 6; i++) rect(11 + i * 12, 175 - i * 12, 8.5, 23 + i * 12, i === 5 ? ink : bands[i]);
      stripe(0, 251, W, 12);
      text('T-120', 9, 298, 36, ink, 900, -2, 106);
      text('STEREO', 126, 287, 8, ink, 800, 0.45, 46);
      text('VIDEO', 126, 297, 8, bands[1], 900, 1.15, 46);
      label(305);
    }
    function cloud() {
      grid(10, '#4e305316');
      rect(10, 12, 163, 68, ink);
      text('STUDENT', 14, 43, 31, paper, 900, -1.8, 151);
      text('DATA', 14, 72, 29, paper, 900, -1.45, 87);
      VHS(128, 49, 38, paper);
      text('COMPUTER VIDEO', 11, 96, 7.1, ink, 800, 0.75, 83);
      text(tag, 113, 96, 7, ink, 800, 0.4, 60, true);
      bands.forEach((v, i) => {
        const y = 112 + i * 12;
        line(
          'M-5 ' +
            y +
            ' H45 Q67 ' +
            y +
            ' 79 ' +
            (y + 18) +
            ' L110 ' +
            (y + 61) +
            ' Q122 ' +
            (y + 77) +
            ' 143 ' +
            (y + 77) +
            ' H188',
          v,
          10.6
        );
      });
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 8; i++) {
          if ((21 * i + 3 * j + i * j) % 7 > 2) rect(12 + i * 7, 200 + j * 8, 4, 5, ink);
        }
      rect(0, 251, W, 77, ink);
      text('T-120', 8, 296, 42, paper, 900, -2.8, 123);
      text('HQ', 139, 294, 19, paper, 900, -1.3, 32);
      label(304, paper);
    }
    function sound() {
      head();
      text('HI-FI', 8, 79, 47, ink, 900, -2.6, 107);
      text('STEREO', 121, 63, 10, bands[1], 900, 0.25, 51);
      text('T-120', 121, 78, 13, ink, 900, -0.4, 51);
      for (let i = 0; i < 24; i++) {
        const r = 31 + i * 4;
        c.strokeStyle = bands[Math.floor(i / 5)];
        c.lineWidth = 1.7;
        c.beginPath();
        c.arc(15, 107, r, 0, Math.PI * 0.5);
        c.stroke();
        rect(0, 107 + r - 0.85, 15, 1.7, c.strokeStyle);
        rect(15 + r, 91, 1.7, 16, c.strokeStyle);
      }
      for (let i = 0; i < 7; i++) {
        const a = 0.27 + i * 0.166,
          r = 123 - i * 13;
        const x = 15 + Math.cos(a) * r,
          y = 107 + Math.sin(a) * r;
        dot(x, y, 7.8, paper);
        dot(x, y, 5.25, ink);
      }
      text('PENDULUM', 9, 280, 29, ink, 900, -1.2, 162);
      text(tag, 11, 295, 8, bands[1], 900, 1.15);
      label(305);
    }
    function nbody() {
      head();
      text('N-BODY', 8, 79, 39, ink, 900, -1.9, 164);
      text(tag, 12, 94, 8, ink, 800, 1.35, 126);
      plate(pics.nbody, 102, 258, 8);
      stripe(0, 256, W, 11);
      text('T-120', 9, 299, 32, ink, 900, -1.72, 91);
      text('ULTRA COLOR', 108, 293, 8.2, bands[0], 900, 0.26, 64);
      label(305);
    }
    function orbitals() {
      plate(pics.orbitals, 0, 269, -3, 271);
      rect(0, 0, W, 27, '#eb7033');
      VHS(10, 6, 30, '#111a31');
      text('HYDROGEN / VOL. 01', 49, 17, 7.6, '#111a31', 900, 0.67, 122);
      text('ORBITALS', 9, 63, 32, ink, 900, -1.56, 163);
      rect(0, 234, W, 20, paper);
      text(tag, 12, 248, 7.3, ink, 900, 1.25, 143);
      stripe(0, 254, W, 11);
      text('T-120', 8, 299, 33, ink, 900, -1.8, 96);
      text('C++17', 122, 285, 10, bands[0], 900, 0.3, 49);
      text('OPENGL', 122, 298, 9, ink, 700, 0.9, 49);
      label(305);
    }
    function physics() {
      stripe(0, 0, W, 12);
      text('PHYSICS', 9, 56, 35, ink, 900, -2.05, 163);
      text('LAB', 9, 87, 32, ink, 900, -1.4, 64);
      VHS(131, 66, 40);
      text(tag, 11, 102, 7, ink, 800, 1.1, 107);
      plate(pics.physics, 108, 264, 16);
      rect(0, 255, W, 73, ink);
      text('T-120', 9, 297, 38, paper, 900, -1.8, 111);
      text('HQ', 132, 295, 23, paper, 900, -1.25, 39);
      label(305, paper);
    }
    function quantum() {
      rect(0, 0, W, 94, ink);
      VHS(11, 12, 34, paper);
      text('TM / VIDEO LIBRARY', 54, 23, 8, paper, 800, 0.8, 113);
      text('T-120', 8, 76, 51, paper, 900, -2.4, 144);
      stripe(0, 92, W, 14);
      plate(pics.quantum, 106, 237, 11);
      rect(11, 245, 162, 0.88, ink);
      text('QUANTUM', 9, 281, 33, ink, 900, -1.6, 163);
      text(tag, 12, 295, 8, ink, 800, 1.5);
      label(305);
    }
    function ww() {
      plate(pics.ww, 0, 263);
      text('WW', 9, 60, 54, ink, 900, -5, 98);
      VHS(128, 18, 42);
      text(tag, 11, 76, 9, ink, 800, 1.15);
      stripe(0, 249, W, 10);
      text('T-120', 10, 298, 38, ink, 900, -2.2, 115);
      code(135, 277, 36, 21);
      label(305);
    }
    function boxes() {
      plate(pics.box, 0, 268);
      text('BOX FIELD', 9, 36, 28, ink, 900, -1.43, 111);
      text('STUDIO', 10, 55, 17, ink, 900, 0.5, 82);
      text(tag, 11, 75, 7.7, ink, 700, 0.4);
      stripe(0, 255, W, 9);
      text('T-120', 9, 299, 33, ink, 900, -1.6, 95);
      VHS(133, 277, 39);
      label(305);
    }
    function back() {
      stripe(0, 0, W, 10);
      text('TM', 11, 42, 27, ink, 900, -2, 45);
      text('VIDEO LIBRARY', 64, 34, 8.35, ink, 900, 0.33, 82);
      text('PERSONAL ARCHIVE  /  ' + ch, 64, 43, 5.7, ink, 700, 0.22, 99, true);
      rect(11, 53, 162, 1, ink);
      const foldY = tape.fold ?? { kodlab: 199.7, bentos: 250, art: 252, nori: 258, agent: 205 }[id];
      const step = tape.span
        ? Math.min(tape.span / 5, 8)
        : { kodlab: 11.4, bentos: 2.6, art: 4.8, nori: 2.2, agent: 8 }[id];
      bands.forEach((v, i) => {
        line('M-5 ' + (67 + i * 5.7) + ' H45 L179 ' + (113 + i * 6.4) + ' H189', v, 4.7);
        rect(178, foldY + step * i, 6, step * 0.94, v);
      });
      text(title, 30, 185, 18, ink, 900, -0.75, Math.min(140, title.length * 19));
      text(tag, 31, 197, 7, ink, 700, 0.8, 121);
      text('RECORDING TIME', 31, 221, 7, ink, 800, 1);
      const x = 31;
      outline(x, 226, 139, 27, ink, 0.65);
      rect(x, 239, 139, 0.65, ink);
      ['SP', 'LP', 'EP'].forEach((s, i) => {
        const left = x + i * 46.33;
        if (i > 0) rect(left, 226, 0.65, 27, ink);
        text(s, left + 18, 235, 7.4, ink, 800, 0.15);
        text((i + 1) * 120 + ' MIN', left + 7, 248, 6.8, ink, 600, 0.12, 32, true);
      });
      rect(12, 265, 159, 0.8, ink);
      code(12, 280, 69, 21);
      text('TM  ' + ch + '  120', 12, 310, 6.3, ink, 600, 0.5, 68, true);
      VHS(131, 278, 39);
      text('T-120', 134, 310, 11, ink, 900, -0.6, 36);
    }
    function spine() {
      const col = id === 'art' ? paper : ink;
      if (id === 'art') rect(0, 0, D, 259, ink);
      if (['cold', 'physics', 'cloud', 'quantum'].includes(id)) rect(0, 0, D, 35, ink);
      if (id === 'orbitals') rect(0, 0, D, 35, '#eb7033');
      if (id === 'nori') {
        rect(0, 43, D, 205, '#e4d1a2');
        rect(0, 0, D, 38, '#526958');
      }
      if (id === 'bentos') rect(0, 0, D, 35, bands[0]);
      const top = ['bentos', 'cold', 'physics', 'cloud', 'quantum', 'orbitals'].includes(id) ? paper : col;
      VHS(6, 9, 33, top);
      if (id !== 'bentos') rect(0, 35, D, 1.6, bands[0]);
      c.save();
      c.translate(D, 0);
      c.rotate(Math.PI / 2);
      const side = id === 'nori' ? paper : col;
      const titleW = Math.min(id === 'cloud' ? 139 : id === 'sound' ? 124 : 145, Math.max(43, title.length * 14.5));
      text(title, 47, 26, 21, side, 900, -0.85, titleW);
      text(tag, 48, 36, 6.2, side, 700, 0.36, Math.min(Math.max(titleW, 60), 90));
      c.restore();
      if (id === 'kodlab') {
        rect(0, 199, D, 69, paper);
        bands.forEach((b, i) => rect(0, 199.7 + i * 11.4, D, 10.5, b));
      } else if (id === 'agent') {
        for (let j = 0; j < 9; j++)
          for (let i = 0; i < 10; i++) dot(i * 5 - 2 * (j % 2), 207 + j * 5, 2.4 - j * 0.13, bands[Math.floor(j / 2)]);
      } else if (id === 'sound') {
        for (let i = 0; i < 24; i++) rect(0, 176 + i * 3.2, D, 1.7, bands[Math.floor(i / 5)]);
      } else if (tape.fold) {
        stripe(0, id === 'cloud' ? 195 : tape.fold, D, tape.span);
      } else {
        stripe(0, id === 'art' ? 252 : id === 'bentos' ? 250 : 258, D, id === 'art' ? 24 : id === 'bentos' ? 13 : 11);
      }
      const formatY = id === 'art' ? 290 : 284;
      text('T-120', 4, formatY, 14, ink, 900, -0.65, 37);
      rect(5, formatY + 6, 35, 0.65, ink);
      text('TM', 5, 310, 12.5, ink, 900, -0.45, 20);
      text(ch, 28, 310, 10, ink, 700, -0.25, 12, true);
      rect(5, 315, 35, 0.65, ink);
    }
    function cassette() {
      rect(0, 0, W, H, '#171921');
      grid(3.55, '#48484855');
      rect(2, 2, 180, 324, '#202026');
      outline(2, 2, 180, 324, '#090a0d', 2);
      rect(7, 3, 33, 322, '#24252a');
      rect(9, 5, 1, 318, '#575656');
      rect(40, 2, 2, 324, '#07070a');
      for (let j of [9, 309]) for (let i = 0; i < 5; i++) rect(48, j + i * 2.5, 119, 1.2, '#0e0e10');
      for (let y of [81, 247]) {
        rect(52, y - 50, 115, 100, '#07070c');
        outline(52, y - 50, 115, 100, '#48484c');
        dot(110, y, 47, '#292425');
        dot(110, y, 44, '#141115');
        for (let r = 23; r < 43; r += 1.46) {
          c.strokeStyle = '#6b514636';
          c.lineWidth = 0.53;
          c.beginPath();
          c.arc(110, y, r, 0, Math.PI * 2);
          c.stroke();
        }
        dot(110, y, 22, '#acaa99');
        dot(110, y, 18, '#ece8d1');
        dot(110, y, 12, '#262831');
        for (let i = 0; i < 6; i++)
          dot(110 + 12 * Math.sin((i * Math.PI) / 3), y + 12 * Math.cos((i * Math.PI) / 3), 2.6, '#ccc9b8');
        const g = c.createLinearGradient(46, y - 44, 165, y + 28);
        g.addColorStop(0, '#e2edff27');
        g.addColorStop(0.26, '#d7eaff15');
        g.addColorStop(0.27, '#dae9ff03');
        g.addColorStop(1, '#ffffff14');
        rect(54, y - 48, 111, 96, g);
      }
      rect(51, 137, 118, 54, '#111115');
      rect(55, 141, 110, 46, '#e9dfc4');
      stripe(55, 141, 110, 6);
      text(title, 70, 166, 12, '#15141c', 900, -0.4, Math.min(87, title.length * 12));
      text('TM / CH ' + ch, 70, 179, 6.7, '#15141c', 700, 0.4);
      for (const x of [14, 172])
        for (const y of [13, 315]) {
          dot(x, y, 3.35, '#0c0c11');
          dot(x, y, 2.4, '#7f7d73');
          rect(x - 1.8, y - 0.5, 3.6, 0.9, '#17171a');
          rect(x - 0.5, y - 1.8, 1, 3.6, '#17171a');
        }
    }
    rect(0, 0, w, H, paper);
    if (face === 'spine') spine();
    else if (face === 'tape') cassette();
    else {
      const front = face === 'front';
      c.save();
      if (!front) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      rect(w - 30, 122, 30, 84, '#16161a');
      for (let y = 126; y < 202; y += 3) {
        rect(w - 28, y, 28, 0.65, '#44444a');
        for (let x = w - 28; x < w; x += 3) rect(x, y, 0.8, 3, '#09090e');
      }
      const cut = new Path2D('M0 0H184V131C169 133 163 140 163 153V175C163 188 169 195 184 197V328H0Z');
      c.clip(cut);
      rect(0, 0, w, H, paper);
      if (!front) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      if (front)
        ({
          kodlab,
          bentos,
          agent,
          art,
          nori,
          spacewar,
          cold,
          finance,
          cloud,
          sound,
          nbody,
          orbitals,
          physics,
          quantum,
          ww,
          'box-field': boxes,
        })[id]();
      else back();
      if (!front) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.strokeStyle = '#f6dcb873';
      c.lineWidth = 1.1;
      c.stroke(cut);
      rect(2, 0, 0.62, H, '#16111891');
      rect(2.7, 0, 0.56, H, '#ffecce5c');
      c.restore();
    }
    const base = c.createLinearGradient(0, 0, w, 0);
    for (const [p, col] of [
      [0, '#0000006c'],
      [0.012, '#ffffff2c'],
      [0.035, '#ffffff0b'],
      [0.55, '#37172506'],
      [0.963, '#00000008'],
      [0.992, '#ffecd61c'],
      [1, '#08060687'],
    ])
      base.addColorStop(p, col);
    rect(0, 0, w, H, base);
    rect(0, 0, w, 0.7, '#fef5d752');
    rect(0, H - 1, w, 1, '#1814138a');
    // Fine fibres and occasional loss of ink near the scored edge. Seed by channel.
    const raw = c.getImageData(0, 0, canvas.width, canvas.height),
      px = raw.data;
    let seed = 3187 + Number(ch);
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      return (seed >>> 0) / 4294967296;
    }
    for (let i = 0; i < px.length; i += 4) {
      const x = (i / 4) % canvas.width;
      const loss = x < 8 && random() < 0.1 ? random() * 63 : 0;
      const n = (random() + random() - 1) * 10 + loss;
      for (let k = i; k < i + 3; k++) px[k] += n;
    }
    c.putImageData(raw, 0, 0);
    return canvas.toDataURL('image/webp', face === 'spine' ? 0.91 : face === 'front' ? 0.87 : 0.81).split(',')[1];
  }
  const pages = {};
  for (const tape of stock) {
    for (const face of ['front', 'spine', 'back', 'tape']) pages[tape.id + '-' + face] = press(tape, face);
  }
  return pages;
}
