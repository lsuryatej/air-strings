import { ROOMS, room } from './rooms.js';

// Every ball you can throw. at: total baskets that unlock it. find: the hidden
// target that unlocks it. all: the room whose targets must all be found. feat: the
// challenge in feats.js that unlocks it. note: what makes it play differently, if anything.
// wind: how hard the wind pushes it. bounce: how many times it may come off the floor and go in.
// soft: falls in when it clips a rim. float: its share of ordinary gravity. pull: how hard the bin pulls it.
// extra, centre, trick: bonus points for each basket, a dead centre or going in off something.
// lucky: one basket in three scores this much more.
// shape: one of those in toss-shapes.js, or crumpled paper. paint: its surface, 256 by 256, or 512 by 256
// when it is round. light: the same, for the parts that glow. clear: how see-through it is.
const fill = (g, color) => {
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
};
const dots = (g, color, gap, r) => {
  g.fillStyle = color;
  for (let y = 0; y < 256; y += gap) {
    for (let x = 0; x < 256; x += gap) {
      g.beginPath();
      g.arc(x + (y / gap % 2 ? gap / 2 : 0) + gap / 4, y + gap / 2, r, 0, 7);
      g.fill();
    }
  }
};
const lines = (g, color, gap, width, vertical = false) => {
  g.fillStyle = color;
  for (let i = gap / 2; i < 256; i += gap) vertical ? g.fillRect(i, 0, width, 256) : g.fillRect(0, i, 256, width);
};
const wide = (g, color) => {
  g.fillStyle = color;
  g.fillRect(0, 0, 512, 256);
};
const speckle = (g, colors, count, r) => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.arc((i * 197.3) % 512, (i * 91.7) % 256, r, 0, 7);
    g.fill();
  }
};
const cracks = (g, color) => {
  g.strokeStyle = color;
  g.lineJoin = 'round';
  for (let i = 0; i < 12; i++) {
    g.lineWidth = 3 + (i % 3) * 2.5;
    g.beginPath();
    let x = (i * 73) % 256, y = (i * 119) % 256;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) g.lineTo((x += 14 + ((i * k * 7) % 21)), (y += ((i * 31 + k * 47) % 59) - 29));
    g.stroke();
  }
};
const bursts = (g) => {
  ['#ffd166', '#ff8fa3', '#8fe0d2', '#ffb469', '#c9b8ff'].forEach((color, i) => {
    const x = [60, 180, 120, 30, 215][i], y = [60, 90, 180, 200, 215][i];
    g.strokeStyle = color;
    g.lineWidth = 5;
    for (let a = 0; a < 6.2; a += 0.52) {
      g.beginPath();
      g.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
      g.lineTo(x + Math.cos(a) * 42, y + Math.sin(a) * 42);
      g.stroke();
    }
  });
};
// The colours that swim over soap.
const film = (g) => {
  wide(g, '#cfeaf0');
  ['#f2b6d4', '#a9d8f2', '#c3f0d0', '#f7e3a6', '#c9b8f0'].forEach((color, i) => {
    g.strokeStyle = color;
    g.lineWidth = 26;
    g.beginPath();
    for (let x = -8; x <= 520; x += 8) g.lineTo(x, 22 + i * 54 + 20 * Math.sin((x / 512) * Math.PI * 4 + i));
    g.stroke();
  });
};
const sunny = (g) => {
  wide(g, '#ffb52e');
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = ['#ffd85c', '#ff8f1f', '#ffe99a'][i % 3];
    g.lineWidth = 5 + (i % 4) * 2;
    g.beginPath();
    g.arc((i * 131) % 512, (i * 61) % 256, 12 + ((i * 11) % 30), i, i + 2.4);
    g.stroke();
  }
};
// A pumpkin's face, on the side towards you.
const face = (g, color) => {
  g.fillStyle = color;
  for (const shape of [[[86, 108], [116, 108], [101, 78]], [[140, 108], [170, 108], [155, 78]], [[72, 134], [92, 146], [104, 138], [116, 150], [128, 140], [140, 150], [152, 138], [164, 146], [184, 134], [160, 172], [128, 182], [96, 172]]]) {
    g.beginPath();
    shape.forEach((p) => g.lineTo(...p));
    g.fill();
  }
};

export const PAPERS = [
  { id: 'notepad', name: 'Notepad', at: 0, color: '#fbf8f0' },
  {
    id: 'newspaper',
    name: 'Newspaper',
    at: 15,
    note: 'Heavy. Wind pushes it half as much.',
    wind: 0.5,
    paint(g) {
      fill(g, '#e4dfd0');
      g.fillStyle = '#3b3a37';
      for (let c = 0; c < 4; c++) {
        g.fillRect(c * 64 + 5, 6, 54, 12);
        for (let y = 26; y < 250; y += 8) g.fillRect(c * 64 + 5, y, 34 + ((y * 7 + c * 31) % 20), 3);
      }
    },
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    at: 40,
    paint(g) {
      fill(g, '#2c5c93');
      g.strokeStyle = '#c4dcf2';
      for (let i = 0; i <= 256; i += 16) {
        g.lineWidth = i % 64 ? 0.8 : 2.4;
        g.beginPath();
        g.moveTo(i, 0); g.lineTo(i, 256);
        g.moveTo(0, i); g.lineTo(256, i);
        g.stroke();
      }
    },
  },
  {
    id: 'music',
    name: 'Sheet music',
    at: 65,
    paint(g) {
      fill(g, '#f6eed8');
      g.fillStyle = '#26231f';
      for (let staff = 14; staff < 256; staff += 62) {
        for (let k = 0; k < 5; k++) g.fillRect(0, staff + k * 7, 256, 1.6);
        for (let x = 16; x < 256; x += 30) {
          const y = staff + ((x * 5 + staff) % 5) * 7;
          g.beginPath();
          g.ellipse(x, y, 6, 4.4, -0.4, 0, 7);
          g.fill();
          g.fillRect(x + 4, y - 24, 2, 24);
        }
      }
    },
  },
  { id: 'gold', name: 'Gold leaf', at: 90, color: '#eab62f', roughness: 0.28, metalness: 0.35 },
  {
    id: 'socks',
    name: 'Rolled socks',
    find: 'boot',
    note: 'Soft. Falls in when it clips the rim.',
    soft: true,
    paint(g) {
      fill(g, '#efe6d2');
      lines(g, '#b8402a', 32, 11);
      lines(g, '#2f5d62', 64, 7);
    },
  },
  {
    id: 'lantern',
    name: 'Lantern paper',
    find: 'lamp',
    note: 'Glows, so you can follow it at night.',
    color: '#ffd28a',
    glow: '#ff9a3c',
  },
  {
    id: 'gift',
    name: 'Gift wrap',
    find: 'box',
    paint(g) {
      fill(g, '#b3262e');
      dots(g, '#fff4dc', 32, 6);
      g.fillStyle = '#eab62f';
      g.fillRect(112, 0, 26, 256);
      g.fillRect(0, 112, 256, 26);
    },
  },
  {
    id: 'sticky',
    name: 'Sticky notes',
    find: 'drawer',
    paint(g) {
      const colors = ['#ffe066', '#ff9eb0', '#8fdcc4', '#ffb469'];
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          g.fillStyle = colors[(x + y * 3) % 4];
          g.fillRect(x * 64, y * 64, 64, 64);
          g.fillStyle = 'rgb(40 40 40 / 0.6)';
          for (let k = 0; k < 3; k++) g.fillRect(x * 64 + 10, y * 64 + 20 + k * 13, 26 + ((x * 7 + k * 9) % 18), 3);
        }
      }
    },
  },
  {
    id: 'napkin',
    name: 'Coffee napkin',
    find: 'mug',
    note: 'Light. Wind pushes it more, but baskets score 1 extra.',
    wind: 1.6,
    extra: 1,
    paint(g) {
      fill(g, '#f7f1e6');
      g.strokeStyle = 'rgb(121 72 32 / 0.75)';
      for (const [x, y, r] of [[70, 80, 42], [180, 150, 52], [60, 215, 30], [215, 40, 26]]) {
        g.lineWidth = 9;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.stroke();
      }
    },
  },
  {
    id: 'leaf',
    name: 'Banana leaf',
    find: 'plant',
    paint(g) {
      fill(g, '#5f9a4e');
      lines(g, '#3f7738', 18, 4);
      lines(g, '#c5dc8d', 128, 9, true);
    },
  },
  {
    id: 'foil',
    name: 'Tin foil',
    find: 'vacuum',
    note: 'Springy. It can go in off the floor.',
    bounce: 1,
    color: '#dfe4e6',
    roughness: 0.2,
    metalness: 0.55,
  },
  {
    id: 'map',
    name: 'Treasure map',
    all: 'study',
    paint(g) {
      fill(g, '#dcbc83');
      g.strokeStyle = '#7a4a22';
      g.lineWidth = 5;
      g.setLineDash([14, 10]);
      g.beginPath();
      g.moveTo(10, 220);
      g.bezierCurveTo(90, 60, 150, 250, 210, 60);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = '#b3262e';
      g.lineWidth = 12;
      for (const [x, y] of [[200, 48], [60, 100], [130, 200]]) {
        g.beginPath();
        g.moveTo(x - 16, y - 16); g.lineTo(x + 16, y + 16);
        g.moveTo(x + 16, y - 16); g.lineTo(x - 16, y + 16);
        g.stroke();
      }
    },
  },
  {
    id: 'memo',
    name: 'Secret memo',
    find: 'briefcase',
    paint(g) {
      fill(g, '#f3efe2');
      g.fillStyle = '#2b2b2b';
      for (let y = 14; y < 256; y += 18) {
        g.fillRect(12, y, 60 + ((y * 3) % 50), 11);
        g.fillRect(140, y, 40 + ((y * 7) % 60), y % 4 ? 3 : 11);
      }
      g.fillStyle = '#b3262e';
      g.fillRect(0, 118, 256, 26);
    },
  },
  {
    id: 'printout',
    name: 'Printout',
    find: 'printer',
    paint(g) {
      fill(g, '#f7faf3');
      lines(g, '#bfdcc0', 42, 21);
      g.fillStyle = '#59645a';
      for (let y = 6; y < 256; y += 11) for (let x = 24; x < 220; x += 9) if ((x * 7 + y * 3) % 5) g.fillRect(x, y, 5, 4);
      dots(g, '#8c968d', 256, 5);
    },
  },
  {
    id: 'origami',
    name: 'Origami',
    find: 'bowl',
    note: 'Folded tight. Wind hardly moves it.',
    wind: 0.3,
    paint(g) {
      fill(g, '#1f6f78');
      g.strokeStyle = '#f3e3c3';
      g.lineWidth = 4;
      for (let y = 0; y <= 288; y += 32) {
        for (let x = (y / 32) % 2 ? 0 : 32; x <= 288; x += 64) {
          for (const k of [30, 20, 10]) {
            g.beginPath();
            g.arc(x, y, k, Math.PI, 0);
            g.stroke();
          }
        }
      }
    },
  },
  {
    id: 'roadmap',
    name: 'Road map',
    find: 'helmet',
    paint(g) {
      fill(g, '#e6ead2');
      g.fillStyle = '#a9cfe0';
      g.fillRect(150, 0, 60, 256);
      for (const [color, width, points] of [
        ['#ffffff', 9, [[0, 40], [256, 70]]], ['#ffffff', 9, [[60, 0], [90, 256]]], ['#ffffff', 9, [[0, 200], [256, 170]]],
        ['#e58a2e', 15, [[0, 120], [110, 100], [256, 130]]], ['#c23b34', 11, [[230, 0], [120, 140], [130, 256]]],
      ]) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        points.forEach((p) => g.lineTo(...p));
        g.stroke();
      }
    },
  },
  {
    id: 'crossword',
    name: 'Crossword',
    find: 'pens',
    paint(g) {
      fill(g, '#fbfaf5');
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          g.strokeStyle = g.fillStyle = '#24262a';
          g.lineWidth = 2;
          g.strokeRect(x * 32, y * 32, 32, 32);
          if ((x * 3 + y * 5) % 7 < 2) g.fillRect(x * 32, y * 32, 32, 32);
          else if ((x + y) % 3) {
            g.fillStyle = '#2c5c93';
            g.font = '600 22px Outfit, sans-serif';
            g.fillText('AIRTOSS'[(x + y * 3) % 7], x * 32 + 9, y * 32 + 25);
          }
        }
      }
    },
  },
  {
    id: 'airmail',
    name: 'Air mail',
    find: 'cart',
    note: 'Light. Wind pushes it more, but baskets score 1 extra.',
    wind: 1.6,
    extra: 1,
    paint(g) {
      fill(g, '#f8f5ec');
      for (const top of [0, 118]) {
        for (let x = -20; x < 256; x += 56) {
          for (const [k, color] of [[0, '#b3262e'], [28, '#2c5c93']]) {
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(x + k, top + 22); g.lineTo(x + k + 10, top); g.lineTo(x + k + 26, top); g.lineTo(x + k + 16, top + 22);
            g.fill();
          }
        }
      }
      g.fillStyle = '#4a4a48';
      for (const [x, y, w] of [[90, 60, 90], [90, 76, 110], [90, 92, 60], [90, 180, 100], [90, 196, 70]]) g.fillRect(x, y, w, 4);
    },
  },
  {
    id: 'chart',
    name: 'Star chart',
    all: 'office',
    note: 'Glows in the dark.',
    glow: '#33508f',
    paint(g) {
      fill(g, '#1c2747');
      g.strokeStyle = '#8fa3d6';
      g.lineWidth = 2.5;
      let last = null;
      for (let i = 0; i < 34; i++) {
        const at = [(i * 83) % 256, (i * 57 + 20) % 256];
        g.fillStyle = i % 4 ? '#f4f1de' : '#ffd166';
        g.beginPath();
        g.arc(...at, i % 4 ? 4 : 8, 0, 7);
        g.fill();
        if (last && i % 3) {
          g.beginPath();
          g.moveTo(...last); g.lineTo(...at);
          g.stroke();
        }
        last = at;
      }
    },
  },
  // The second collection. The first was finished at 120 baskets.
  { id: 'snow', name: 'Snowball', at: 140, note: 'Soft. Falls in when it clips the rim.', soft: true, color: '#f4f8fb', roughness: 0.8 },
  {
    id: 'tennis',
    name: 'Tennis ball',
    at: 168,
    note: 'Springy. It can go in off the floor.',
    bounce: 1,
    shape: 'round',
    paint(g) {
      wide(g, '#c9dc45');
      speckle(g, ['#d8e868', '#b7ca35'], 900, 1.6);
      g.strokeStyle = '#f7f6ea';
      g.lineWidth = 11;
      g.beginPath();
      for (let x = -4; x <= 516; x += 4) g.lineTo(x, 128 + 62 * Math.sin((x / 512) * Math.PI * 4));
      g.stroke();
    },
  },
  {
    id: 'satsuma',
    name: 'Satsuma',
    at: 196,
    shape: 'round',
    roughness: 0.6,
    paint(g) {
      wide(g, '#ee8a24');
      speckle(g, ['#d97716', '#f6a044'], 700, 1.9);
      g.fillStyle = '#5b7a34';
      for (let x = 0; x < 512; x += 102.4) {
        g.beginPath();
        g.moveTo(x, 0); g.lineTo(x + 102.4, 0); g.lineTo(x + 51.2, 34);
        g.fill();
      }
    },
  },
  {
    id: 'melon',
    name: 'Watermelon',
    at: 210,
    note: 'Heavy. Wind pushes it half as much.',
    wind: 0.5,
    shape: 'round',
    roughness: 0.5,
    paint(g) {
      wide(g, '#7fb24f');
      g.fillStyle = '#2c5a32';
      for (let i = 0; i < 9; i++) {
        const x = (i * 512) / 9 + 28;
        g.beginPath();
        for (let y = 0; y <= 256; y += 8) g.lineTo(x - 11 - 6 * Math.sin(y * 0.21 + i * 2), y);
        for (let y = 256; y >= 0; y -= 8) g.lineTo(x + 11 + 6 * Math.sin(y * 0.17 + i), y);
        g.fill();
      }
    },
  },
  {
    id: 'globe',
    name: 'Globe',
    at: 256,
    shape: 'round',
    roughness: 0.55,
    paint(g) {
      wide(g, '#3f7fa8');
      g.fillStyle = '#8fae5d';
      for (const land of [
        [[60, 45], [120, 38], [165, 52], [140, 88], [118, 104], [104, 128], [92, 104], [70, 82]],
        [[122, 132], [158, 142], [166, 162], [146, 208], [134, 216], [128, 176]],
        [[236, 58], [262, 44], [290, 52], [282, 78], [250, 84]],
        [[238, 96], [286, 98], [308, 124], [296, 168], [278, 190], [262, 160], [254, 130], [234, 118]],
        [[294, 46], [370, 32], [450, 44], [458, 70], [424, 96], [406, 122], [384, 100], [360, 122], [344, 96], [306, 88]],
        [[418, 156], [462, 154], [474, 180], [444, 194], [416, 182]],
      ]) {
        g.beginPath();
        land.forEach((p) => g.lineTo(...p));
        g.fill();
      }
      g.fillStyle = '#eef3f2';
      g.fillRect(0, 0, 512, 16);
      g.fillRect(0, 234, 512, 22);
    },
  },
  {
    id: 'wool',
    name: 'Ball of wool',
    at: 272,
    note: 'Soft. Falls in when it clips the rim.',
    soft: true,
    shape: 'round',
    paint(g) {
      wide(g, '#a83f5e');
      for (let band = 0; band < 14; band++) {
        g.save();
        g.translate((band * 97) % 512, (band * 71) % 256);
        g.rotate(band * 1.3);
        for (let k = -4; k <= 4; k++) {
          g.strokeStyle = k % 2 ? '#c4627f' : '#8d2f4c';
          g.lineWidth = 5;
          g.beginPath();
          g.ellipse(0, k * 6, 120, 44, 0, 0, Math.PI);
          g.stroke();
        }
        g.restore();
      }
    },
  },
  {
    id: 'mirror',
    name: 'Mirror ball',
    at: 326,
    note: 'Dead centre scores 1 extra.',
    centre: 1,
    shape: 'tiled',
    roughness: 0.2,
    metalness: 0.4,
    paint(g) {
      const shades = ['#f3f6f8', '#b9c4cc', '#dfe7ec', '#94a2ad', '#ffffff', '#c9b6d6', '#b5d3dc'];
      for (let y = 0; y < 11; y++) {
        for (let x = 0; x < 18; x++) {
          g.fillStyle = shades[(x * 5 + y * 3 + ((x * y) % 4)) % 7];
          g.fillRect((x * 512) / 18, (y * 256) / 11, 29, 24);
          g.fillStyle = '#5b6670';
          g.fillRect((x * 512) / 18, (y * 256) / 11, 29, 1.6);
          g.fillRect((x * 512) / 18, (y * 256) / 11, 2, 24);
        }
      }
    },
  },
  {
    id: 'donut',
    name: 'Donut',
    at: 345,
    note: 'Going in off something scores 1 extra.',
    trick: 1,
    shape: 'donut',
    roughness: 0.6,
    paint(g) {
      fill(g, '#d39a55');
      g.fillStyle = '#ee9fb6';
      g.beginPath();
      g.moveTo(0, 256);
      for (let x = 0; x <= 256; x += 4) g.lineTo(x, 122 + 9 * Math.sin((x / 256) * Math.PI * 14));
      g.lineTo(256, 256);
      g.fill();
      const colors = ['#fff7e6', '#7cc4c1', '#f4cf62', '#b3262e'];
      for (let i = 0; i < 64; i++) {
        g.save();
        g.translate((i * 37) % 256, 142 + ((i * 53) % 92));
        g.rotate(i * 1.9);
        g.fillStyle = colors[i % 4];
        g.fillRect(-1.7, -6, 3.4, 12);
        g.restore();
      }
    },
  },
  {
    id: 'lava',
    name: 'Lava rock',
    at: 385,
    note: 'Very heavy and red hot. Wind hardly moves it.',
    wind: 0.2,
    paint(g) {
      fill(g, '#2d2624');
      cracks(g, '#e8622a');
    },
    light(g) {
      fill(g, '#000');
      cracks(g, '#ff7a30');
    },
  },
  {
    id: 'moon',
    name: 'Little moon',
    at: 428,
    note: 'Floats. It hangs in the air, so wind has longer to push it.',
    float: 0.45,
    shape: 'round',
    paint(g) {
      wide(g, '#cfcdc6');
      for (let i = 0; i < 26; i++) {
        const x = (i * 149) % 512, y = 34 + ((i * 83) % 188), r = 6 + ((i * 7) % 17);
        g.fillStyle = '#e6e4dc';
        g.beginPath();
        g.arc(x, y, r + 3, 0, 7);
        g.fill();
        g.fillStyle = i % 3 ? '#b3b1aa' : '#a5a39d';
        g.beginPath();
        g.arc(x + 1.5, y + 1.5, r, 0, 7);
        g.fill();
      }
    },
  },
  {
    id: 'gem',
    name: 'Giant diamond',
    at: 475,
    note: 'Every basket scores 1 extra.',
    extra: 1,
    shape: 'gem',
    color: '#bfe6ee',
    glow: '#2b6a80',
    roughness: 0.1,
    metalness: 0.2,
  },
  {
    id: 'sun',
    name: 'Little sun',
    at: 560,
    note: 'Glows. Every basket scores 1 extra, and dead centre 1 more.',
    extra: 1,
    centre: 1,
    shape: 'round',
    paint: sunny,
    light: sunny,
  },
  {
    id: 'marble',
    name: 'Glass marble',
    feat: 'twins',
    note: 'Dead centre scores 1 extra.',
    centre: 1,
    shape: 'round',
    roughness: 0.08,
    paint(g) {
      wide(g, '#dcebea');
      ['#2c6fa3', '#2f9a86', '#f0f6f4', '#e0a32f'].forEach((color, i) => {
        g.strokeStyle = color;
        g.lineWidth = 24 - i * 4;
        for (const shift of [0, 256]) {
          g.beginPath();
          for (let y = -10; y <= 266; y += 6) g.lineTo(shift + i * 46 + 52 * Math.sin(y * 0.017 + i * 0.5) + y * 0.4, y);
          g.stroke();
        }
      });
    },
  },
  {
    id: 'eight',
    name: 'Eight ball',
    feat: 'bank',
    note: 'Going in off something scores 1 extra.',
    trick: 1,
    shape: 'round',
    roughness: 0.15,
    paint(g) {
      wide(g, '#1d1f24');
      for (const x of [128, 384]) {
        g.fillStyle = '#f7f5ee';
        g.beginPath();
        g.arc(x, 128, 42, 0, 7);
        g.fill();
        g.fillStyle = '#1d1f24';
        g.font = '700 62px Outfit, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('8', x, 132);
      }
    },
  },
  {
    id: 'super',
    name: 'Super ball',
    feat: 'floor',
    note: 'Very springy. It can bounce off the floor three times and still go in.',
    bounce: 3,
    shape: 'round',
    roughness: 0.25,
    paint(g) {
      wide(g, '#e8527a');
      ['#f4d13d', '#37b7a5', '#f7f3e8'].forEach((color, i) => {
        g.strokeStyle = color;
        g.lineWidth = 22;
        for (const shift of [-512, 0]) {
          g.beginPath();
          for (let x = 0; x <= 1024; x += 8) g.lineTo(shift + x, 62 + i * 66 + 26 * Math.sin((x / 512) * Math.PI * 4 + i * 1.7));
          g.stroke();
        }
      });
    },
  },
  {
    id: 'hoops',
    name: 'Basketball',
    find: 'hoop',
    note: 'Springy. It can go in off the floor twice.',
    bounce: 2,
    shape: 'round',
    paint(g) {
      wide(g, '#cf6b2b');
      speckle(g, ['#bd5c20', '#db7c3e'], 1100, 1.4);
      g.strokeStyle = '#2a2320';
      g.lineWidth = 6;
      g.strokeRect(-10, 128, 540, 300);
      for (const x of [0, 256, 512]) g.strokeRect(x, -10, 0.1, 280);
      for (const x of [128, 384]) {
        g.beginPath();
        g.ellipse(x, 128, 62, 92, 0, 0, 7);
        g.stroke();
      }
    },
  },
  {
    id: 'dice',
    name: 'Lucky dice',
    feat: 'seven',
    note: 'One basket in three scores 3 extra.',
    lucky: 3,
    shape: 'dice',
    roughness: 0.35,
    // One face in each square of a grid three across and two down.
    paint(g) {
      fill(g, '#f6f1e4');
      const pips = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
      [1, 6, 2, 5, 3, 4].forEach((n, face) => {
        g.fillStyle = n === 1 ? '#b3262e' : '#26282c';
        for (const [x, y] of pips[n - 1]) {
          g.beginPath();
          g.ellipse(((face % 3) + 0.5 + x * 0.26) * (256 / 3), ((face / 3 | 0) + 0.5 + y * 0.26) * 128, n === 1 ? 11 : 7.5, n === 1 ? 16 : 11, 0, 0, 7);
          g.fill();
        }
      });
    },
  },
  { id: 'steel', name: 'Magnetic ball', feat: 'powers', note: 'The bin pulls it in a little.', pull: 1.2, shape: 'round', color: '#aab4bb', roughness: 0.22, metalness: 0.5 },
  { id: 'plane', name: 'Paper plane', feat: 'run25', note: 'Glides, so it hangs in the air for longer.', float: 0.65, shape: 'plane', color: '#fbf8f0' },
  { id: 'bubble', name: 'Soap bubble', feat: 'gale', note: 'Very light. Wind pushes it twice as much, but baskets score 2 extra.', wind: 2, extra: 2, shape: 'round', roughness: 0.05, clear: 0.6, paint: film },
  {
    id: 'pumpkin',
    name: 'Pumpkin lantern',
    feat: 'night',
    note: 'Heavy, and glows in the dark. Wind pushes it half as much.',
    wind: 0.5,
    shape: 'pumpkin',
    roughness: 0.6,
    paint(g) {
      wide(g, '#dd7422');
      g.fillStyle = '#c35f17';
      for (let x = 0; x < 512; x += 51.2) g.fillRect(x - 4, 0, 8, 256);
      face(g, '#ffd766');
    },
    light(g) {
      wide(g, '#000');
      face(g, '#ffb52e');
    },
  },
  {
    id: 'cricket',
    name: 'Cricket ball',
    feat: 'ten',
    note: 'Heavy. Wind pushes it half as much.',
    wind: 0.5,
    shape: 'round',
    roughness: 0.35,
    paint(g) {
      wide(g, '#8f2024');
      g.fillStyle = '#7a181d';
      g.fillRect(0, 124, 512, 8);
      g.fillStyle = '#f1e6d2';
      for (const y of [104, 113, 139, 148]) for (let x = 0; x < 512; x += 11) g.fillRect(x, y, 7, 3.5);
    },
  },
  {
    id: 'tyre',
    name: 'Little tyre',
    find: 'tyre',
    note: 'Rubber. It can go in off the floor.',
    bounce: 1,
    shape: 'donut',
    paint(g) {
      fill(g, '#34373b');
      g.fillStyle = '#202225';
      for (let x = 0; x < 256; x += 8) {
        g.fillRect(x, 0, 4, 34);
        g.fillRect(x, 222, 4, 34);
      }
      g.fillStyle = '#d9d6cb';
      for (const y of [58, 192]) g.fillRect(0, y, 256, 6);
    },
  },
  {
    id: 'bands',
    name: 'Rubber-band ball',
    find: 'toolbox',
    note: 'Springy. It can go in off the floor twice.',
    bounce: 2,
    shape: 'round',
    paint(g) {
      wide(g, '#c98f4e');
      const colors = ['#d9553f', '#e9b44c', '#4d8f8b', '#e3d3b0', '#5f7fb0', '#8fae5d'];
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = colors[(i * 5) % 6];
        g.lineWidth = 9;
        g.beginPath();
        const tilt = 24 + ((i * 29) % 90), at = (i * 47) % 256;
        for (let x = -4; x <= 516; x += 8) g.lineTo(x, at + tilt * Math.sin((x / 512) * Math.PI * 2 + i * 1.7));
        g.stroke();
      }
    },
  },
  {
    id: 'splat',
    name: 'Paint rag',
    find: 'tin',
    note: 'Soft. Falls in when it clips the rim.',
    soft: true,
    paint(g) {
      fill(g, '#efe8d8');
      const colors = ['#e2657e', '#2f9a86', '#f0c24b', '#3f6d9a', '#e07a35'];
      for (let i = 0; i < 26; i++) {
        const x = (i * 89) % 256, y = (i * 53) % 256, r = 9 + ((i * 7) % 20);
        g.fillStyle = colors[i % 5];
        for (let k = 0; k < 7; k++) {
          g.beginPath();
          g.arc(x + Math.cos(k * 0.9 + i) * r * (k % 2 ? 1.5 : 0.6), y + Math.sin(k * 0.9 + i) * r * (k % 2 ? 1.5 : 0.6), k % 2 ? 3 + (k % 3) : r * 0.6, 0, 7);
          g.fill();
        }
      }
    },
  },
  {
    id: 'flag',
    name: 'Chequered flag',
    find: 'truck',
    paint(g) {
      fill(g, '#f5f2e8');
      g.fillStyle = '#26282c';
      for (let y = 0; y < 8; y++) for (let x = y % 2; x < 8; x += 2) g.fillRect(x * 32, y * 32, 32, 32);
    },
  },
  {
    id: 'firework',
    name: 'Firework',
    all: 'garage',
    note: 'Glows, and every basket scores 1 extra.',
    extra: 1,
    paint(g) {
      fill(g, '#2a2f55');
      bursts(g);
    },
    light(g) {
      fill(g, '#000');
      bursts(g);
    },
  },
  { id: 'duck', name: 'Rubber duck', feat: 'three', note: 'Soft. Falls in when it clips the rim.', soft: true, shape: 'duck', roughness: 0.4 },
  { id: 'star', name: 'Lucky star', feat: 'five', note: 'One basket in three scores 3 extra.', lucky: 3, shape: 'star', color: '#f2c94c', roughness: 0.7 },
];

export const paper = (id) => PAPERS.find((p) => p.id === id) ?? PAPERS[0];

// total: baskets thrown so far. head: how many of them came before the second
// collection, for players who had finished the first. found: ids of hidden
// targets hit so far. feats: ids of challenges done.
export const owned = (p, { total, found, feats = [], head = 0 }) =>
  p.feat ? feats.includes(p.feat) : p.all ? room(p.all).targets.every((t) => found.includes(t.id)) : p.find ? found.includes(p.find) : total - head >= p.at;

// Finding a target, or all of them, in this room unlocks the ball. Nothing for the others.
export const homeOf = (p) => (p.all ? room(p.all) : p.find ? ROOMS.find((r) => r.targets.some((t) => t.id === p.find)) : null);
