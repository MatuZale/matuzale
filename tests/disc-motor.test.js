import { strict as assert } from 'node:assert';
import { createDiscMotor, cruise, spinUp, coast } from '../js/wideoteka/disc-motor.js';

const motor = createDiscMotor();
motor.drive(0, 1);
assert.deepEqual(motor.sample(0), {angle: 0, speed: 0});
assert(motor.sample(350).speed > 0 && motor.sample(350).speed < cruise);
assert.equal(motor.sample(spinUp * 1000).speed, cruise);
const atPause = motor.sample(2000);
motor.drive(2000, 0);
assert.deepEqual(motor.sample(2000), atPause);
const halfway = motor.sample(2000 + coast * 500);
assert(halfway.speed > 0 && halfway.speed < cruise);
const stopped = motor.sample(2000 + coast * 1000);
assert.equal(stopped.speed, 0);
assert.deepEqual(stopped, motor.sample(600000));
assert.notEqual(stopped.angle, atPause.angle);

// Rapid re-engagement must not reset speed or angle mid-coast.
motor.drive(700000, 1);
motor.drive(700450, 0);
const before = motor.sample(700880);
motor.drive(700880, 1);
assert.deepEqual(motor.sample(700880), before);
assert(motor.sample(701000).speed > before.speed);
motor.drive(702000, -3);
assert(motor.sample(702350).speed < 0);
motor.drive(702360, 0);
assert.equal(motor.sample(706000).speed, 0);

const atRate = fps => {
  const drive = createDiscMotor();
  drive.drive(0, 1);
  for (let t = 0; t < 3000; t += 1000 / fps) drive.sample(t);
  drive.drive(3000, 0);
  return drive.sample(4150);
};
assert.deepEqual(atRate(30), atRate(144));
console.log('MiniDisc: startup, coast, re-engagement, reverse and frame-rate independence passed');

import { kasane, trackIndex } from '../js/wideoteka/tracks.js';
const times = '0:00 5:22 8:37 13:39 18:14 21:39 25:09 28:23 31:30 35:04 38:41 44:22 47:37 51:07 54:24 56:59'.split(' ');
assert.equal(kasane.length, times.length);
for (const [i, stamp] of times.entries()) {
  const [m, s] = stamp.split(':').map(Number);
  const t = m * 60 + s;
  assert.equal(kasane[i][0], t);
  assert.equal(trackIndex(kasane, t), i);
  if (i) assert.equal(trackIndex(kasane, t - 0.001), i-1);
}
assert.equal(trackIndex(kasane, 3604), 15);
console.log('KASANE: all 16 chapter boundaries passed');
