import '@fontsource-variable/onest';
import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initStore } from './lib/store';
import './styles.css';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.failed ? <Problem text="Hier ist etwas schiefgelaufen. Deine gespeicherten Daten sind noch da." /> : this.props.children; }
}
const Problem = ({ text }: { text: string }) => (
  <div className="boot"><img src="./food/avocado.webp" alt="" /><p>{text}</p><button className="btn primary" onClick={() => location.reload()}>Neu laden</button></div>
);

const root = createRoot(document.getElementById('root')!);
root.render(<div className="boot"><img src="./food/avocado.webp" alt="" /><p>Dein Plan wird geladen …</p></div>);
initStore().then(
  () => root.render(<StrictMode><Boundary><App /></Boundary></StrictMode>),
  (e) => { console.error(e); root.render(<Problem text="Deine Daten sind gerade nicht erreichbar. Bitte prüfe die Verbindung und versuche es noch einmal." />); },
);
