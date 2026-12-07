import Main from '../js/commute.js';
import { createBrowserPlatform } from './platform.js';

new Main(createBrowserPlatform(
  document.getElementById('game'),
  document.getElementById('safe-area'),
));
