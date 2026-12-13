// Legacy imports use the v1.2.1 display assets.
import {loadHousings as load} from './enclosure-v122.js';
export {housing} from './enclosure-v122.js';
export const loadHousings=signal=>load(signal,'v121');
