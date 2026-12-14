import {session} from './session.js';
import {homeScreen} from './home.js';
import {historyScreen} from './history.js';
import {editor} from './entry.js';

// Loaded once by the Lite application. Each page instance owns its queue.
export function runtime(file,later,clear) {
  const io=session(file,later,clear);
  function attach(u) {
    io.attach(u);
    homeScreen(u);
    editor(u);
    historyScreen(u);
  }
  return {attach,cancel:io.cancel};
}
