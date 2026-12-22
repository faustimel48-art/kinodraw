import { BookOpen, CalendarDays, ChartLine, House, ListChecks, ShoppingBasket, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ToastHost } from './components/Toast';
import { ensureWeek } from './lib/actions';
import { mondayOf, today } from './lib/format';
import { useSaveStatus } from './lib/store';
import { ProfilePage } from './pages/ProfilePage';
import { Progress } from './pages/Progress';
import { Recipes } from './pages/Recipes';
import { Shopping } from './pages/Shopping';
import { Today } from './pages/Today';
import { Tracker } from './pages/Tracker';
import { Week } from './pages/Week';

const NAV = [
  ['heute', 'Heute', House], ['woche', 'Woche', CalendarDays], ['einkauf', 'Einkauf', ShoppingBasket], ['rezepte', 'Rezepte', BookOpen],
  ['tracker', 'Tracker', ListChecks], ['fortschritt', 'Fortschritt', ChartLine], ['profil', 'Profil', UserRound],
] as const;
const route = () => { const h = location.hash.slice(1); return NAV.some(([k]) => k === h) ? h : 'heute'; };

export function App() {
  const [page, setPage] = useState(route);
  const [day, setDay] = useState(today);
  const [monday, setMonday] = useState(() => mondayOf(today()));
  const status = useSaveStatus();
  useEffect(() => {
    const f = () => { setPage(route()); scrollTo(0, 0); };
    addEventListener('hashchange', f);
    // Tageswechsel, auch wenn die App über Nacht offen bleibt
    const tick = () => { if (!document.hidden) setDay(today()); };
    const t = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', tick);
    return () => { removeEventListener('hashchange', f); clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, []);
  useEffect(() => { ensureWeek(mondayOf(day)); setMonday(mondayOf(day)); }, [day]);
  const go = (p: string) => { location.hash = p; };
  return (
    <div className="app">
      <nav aria-label="Hauptnavigation">
        <div className="brand"><img src="./food/avocado.webp" alt="" />Mein Keto-Plan</div>
        {NAV.map(([k, l, Icon]) => <a key={k} href={`#${k}`} className={k === 'fortschritt' || k === 'profil' ? 'sec' : ''} aria-current={page === k ? 'page' : undefined}><Icon size={21} /><span>{l}</span></a>)}
      </nav>
      <main key={day}>
        {status === 'fehler' && <p className="note danger" role="alert">Deine letzten Änderungen konnten nicht gespeichert werden. Prüfe die Verbindung oder den Speicherplatz im Browser und lade zur Sicherheit im Profil eine Sicherung herunter.</p>}
        {page === 'heute' && <Today go={go} />}
        {page === 'woche' && <Week monday={monday} setMonday={setMonday} />}
        {page === 'einkauf' && <Shopping monday={monday} setMonday={setMonday} />}
        {page === 'rezepte' && <Recipes />}
        {page === 'tracker' && <Tracker />}
        {page === 'fortschritt' && <Progress />}
        {page === 'profil' && <ProfilePage />}
      </main>
      <ToastHost />
    </div>
  );
}
