import {cards} from './cards.js';
import {profileControls} from './profile.js';
import {settingsScreen} from './settings.js';
import {graphScreen} from './planning/graph.js';
import {session} from './session.js';
import {homeScreen} from './home.js';
import {historyScreen} from './history.js';
import {editor} from './entry.js';

// Loaded once by the Lite application. Each page instance owns its queue.
export function runtime(file,later,clear,prefix) {
  const io=session(file,later,clear,prefix);
  function attach(u) {
    io.attach(u);
    cards(u);
    settingsScreen(u,profileControls(u));
    graphScreen(u,later,clear);
    homeScreen(u);
    editor(u);
    historyScreen(u);
  }
  return {attach,cancel:io.cancel};
}
