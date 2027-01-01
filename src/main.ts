import { EARTH_INDEX, PLANETS } from './content/planets';
import { setUpButtons, updateButtons, updatePlayButton } from './core/buttons';
import { updateCursor } from './core/cursor';
import { setUpInput } from './core/input';
import { language } from './core/language';
import { onNavigate, settlePinch } from './core/navigation';
import { canvases } from './core/page';
import { setUpSettings } from './core/settings';
import { app, registerScene, sceneNamed, view } from './core/state';
import { dayScene } from './scenes/day';
import { cloudScene } from './scenes/details/cloud';
import { flowersScene } from './scenes/details/flowers';
import { mushroomScene } from './scenes/details/mushroom';
import { wormScene } from './scenes/details/worm';
import { earthScene } from './scenes/earth';
import { flightScene } from './scenes/flight';
import { LANDINGS } from './scenes/landing/worlds';
import { lifeScene } from './scenes/life';
import { moonScene } from './scenes/moon';
import { createPlanetScene } from './scenes/planet';
import { seasonsScene } from './scenes/seasons';
import { solarScene } from './scenes/solar';
import { weatherScene } from './scenes/weather';
import { yearScene } from './scenes/year';

registerScene('solar', solarScene);
PLANETS.forEach((_, index) => registerScene(`planet${index}`, index === EARTH_INDEX ? earthScene : createPlanetScene(index)));
registerScene('seasons', seasonsScene);
registerScene('moon', moonScene);
registerScene('weather', weatherScene);
registerScene('day', dayScene);
registerScene('year', yearScene);
registerScene('life', lifeScene);
registerScene('flight', flightScene);
for (const [name, scene] of Object.entries(LANDINGS)) registerScene(name, scene);
registerScene('cloud', cloudScene);
registerScene('mushroom', mushroomScene);
registerScene('worm', wormScene);
registerScene('flowers', flowersScene);

function resize(): void {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  for (const { element, ctx } of [canvases.front, canvases.back]) {
    element.width = Math.round(view.width * pixelRatio);
    element.height = Math.round(view.height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
}

let previousTimestamp: number | null = null;
function renderFrame(timestamp: number): void {
  const deltaSeconds = previousTimestamp === null ? 0 : Math.min((timestamp - previousTimestamp) / 1000, 0.05);
  previousTimestamp = timestamp;
  app.clock += deltaSeconds;
  if (app.leavingName) sceneNamed(app.leavingName).draw(canvases.back.ctx, app.clock, deltaSeconds);
  sceneNamed(app.currentName).draw(canvases.front.ctx, app.clock, deltaSeconds);
  settlePinch(deltaSeconds);
  updateCursor();
  updatePlayButton();
  requestAnimationFrame(renderFrame);
}

document.documentElement.lang = language;
canvases.back.element.style.visibility = 'hidden';
resize();
window.addEventListener('resize', resize);
setUpButtons();
setUpInput();
setUpSettings();
onNavigate(updateButtons);
updateButtons();
requestAnimationFrame(renderFrame);
