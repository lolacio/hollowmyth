// Playing the Last Horizon.
import { STAR, LAIRS, ISLES, ARRIVE, OUT } from './horizon.js';
const { hypot, min, max, round, floor, random, sin, cos, PI, atan2 } = Math, TAU = PI * 2;
const M = {
  get hzDead() { return ['reflection', 'vael', 'ithra', 'karn', 'oblivar'].filter((k) => this.log.bosses[k]).join(';'); },
  get star6() { return (this._star6 ??= { life: 1, dawn: 0, beat: 0, r: STAR.r }); },
  runHz(dt) {
    const R = this.R; if (this.dim !== 6) { R.firmOff(); return; } const S = this.star6; R.star6 = S; R.firmament(this.world, this.world.avoid); R.runFirm(dt, S);
  },
};
export const extendHz = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(M));
