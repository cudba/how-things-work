import { TOPICS } from '../content/topics';
import { language } from './language';
import { goTo, goToNeighbour } from './navigation';
import { backIcon, buttons, tabs } from './page';
import { playPop, toggleSound } from './sound';
import { app, parentOf, sceneNamed } from './state';
import { createEmojiIcon } from '../drawing/basics';
import { weatherScene } from '../scenes/weather';

export function updateButtons(): void {
  const scene = sceneNamed(app.currentName);
  const parent = parentOf(app.currentName);
  buttons.back.hidden = !parent;
  // Takes the free corner in the outermost view. iPhones do not support it, there the button stays away
  buttons.fullscreen.hidden = Boolean(parent) || !document.fullscreenEnabled;
  const parentIcon = app.openedFrom ? '🧒' : scene.parentIcon;
  backIcon.replaceChildren(...(parentIcon ? [createEmojiIcon(parentIcon)] : []));
  buttons.adventure.hidden = app.currentName !== 'solar';
  buttons.previous.hidden = buttons.next.hidden = scene.planetIndex === undefined;
  buttons.play.hidden = !scene.dial;
  // Opened from the adventure, a view stands for itself
  const topic = app.openedFrom ? undefined : TOPICS.find((candidate) => candidate.views.some((topicView) => topicView.name === app.currentName));
  const views = topic?.views ?? [];
  tabs.hidden = views.length === 0;
  const currentIndex = views.findIndex((topicView) => topicView.name === app.currentName);
  tabs.replaceChildren(...views.map((topicView, index) => {
    const tab = document.createElement('button');
    const label = document.createElement('small');
    label.textContent = topicView.labels[language];
    tab.replaceChildren(createEmojiIcon(topicView.icon), label);
    if (index === currentIndex) tab.className = 'active';
    else tab.addEventListener('click', () => goTo(topicView.name, index > currentIndex ? 'next' : 'previous'));
    return tab;
  }));
  buttons.camera.hidden = !scene.toggleCamera;
  buttons.temperature.hidden = !scene.toggleTemperature;
}

function showFullscreenState(): void {
  const arrows = document.fullscreenElement ? 'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6' : 'M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6';
  buttons.fullscreen.innerHTML = `<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round"><path d="${arrows}"/></svg>`;
}

let shownPlayState: boolean | null = null;
export function updatePlayButton(): void {
  const playing = sceneNamed(app.currentName).dial?.playing ?? false;
  if (playing === shownPlayState) return;
  shownPlayState = playing;
  buttons.play.innerHTML = `<svg viewBox="0 0 24 24"><path d="${playing ? 'M5 3h5v18H5zM14 3h5v18h-5z' : 'M6 3l15 9-15 9z'}"/></svg>`;
}

export function goBack(): void {
  const parent = parentOf(app.currentName);
  if (parent) goTo(parent, 'out');
}

export function setUpButtons(): void {
  buttons.sound.replaceChildren(createEmojiIcon('🔊'));
  buttons.camera.replaceChildren(createEmojiIcon('🎥'));
  buttons.temperature.replaceChildren(createEmojiIcon('🌡️'));
  showFullscreenState();
  document.addEventListener('fullscreenchange', showFullscreenState);
  buttons.fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch (error) {
      console.warn('Fullscreen was refused by the browser', error);
    }
  });
  buttons.adventure.replaceChildren(createEmojiIcon('🧒'));
  buttons.adventure.addEventListener('click', () => goTo('adventure', 'in'));
  buttons.back.addEventListener('click', goBack);
  buttons.previous.addEventListener('click', () => goToNeighbour(-1));
  buttons.next.addEventListener('click', () => goToNeighbour(1));
  buttons.play.addEventListener('click', () => {
    const { dial } = sceneNamed(app.currentName);
    if (!dial) return;
    dial.playing = !dial.playing;
    dial.remaining = 0;
  });
  buttons.temperature.addEventListener('click', () => {
    weatherScene.toggleTemperature();
    buttons.temperature.classList.toggle('cold', weatherScene.cold);
    playPop(weatherScene.cold ? 900 : 400, weatherScene.cold ? 400 : 900, 0.3);
  });
  buttons.camera.addEventListener('click', () => sceneNamed(app.currentName).toggleCamera?.());
  buttons.sound.addEventListener('click', () => {
    buttons.sound.replaceChildren(createEmojiIcon(toggleSound() ? '🔊' : '🔇'));
    playPop(500, 900);
  });
}
