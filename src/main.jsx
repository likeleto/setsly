import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const STORAGE_KEY = 'setsly-workouts-v1';
const exercises = ['Подтягивания', 'Отжимания', 'Брусья', 'Приседания'];
const emptyData = { active: false, current: [], history: [] };
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.current) && Array.isArray(saved.history)) {
      return { ...saved, active: saved.active === true || saved.current.length > 0 };
    }
  } catch {
    return emptyData;
  }
  return emptyData;
}

function plural(number, forms) {
  const n = Math.abs(number) % 100;
  const last = n % 10;
  return forms[n > 10 && n < 20 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
}

function setLabel(count) {
  return plural(count, ['подход', 'подхода', 'подходов']);
}

function Home({ active, history, onStart, onHistory }) {
  const now = new Date();
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const recent = history.filter(({ completedAt }) => {
    const date = new Date(completedAt);
    return date >= weekStart && date <= now;
  });
  const workoutCount = recent.length;
  const setCount = recent.reduce((total, workout) => total + workout.sets.length, 0);
  const latest = history[0];

  return (
    <>
      <section className="card overview" aria-labelledby="stats-title">
        <h2 id="stats-title">За последние 7 дней</h2>
        <div className="stats">
          <div><strong>{workoutCount}</strong><span>{plural(workoutCount, ['тренировка', 'тренировки', 'тренировок'])}</span></div>
          <div><strong>{setCount}</strong><span>{setLabel(setCount)}</span></div>
        </div>
        <p className="latest-workout">
          {latest ? (
            <>Последняя тренировка · <time dateTime={latest.completedAt}>{dateFormat.format(new Date(latest.completedAt))}</time></>
          ) : 'Пока нет завершённых тренировок'}
        </p>
      </section>
      <div className="home-actions">
        <button className="button button-primary" type="button" onClick={onStart}>
          {active ? 'Продолжить тренировку' : 'Начать тренировку'}
        </button>
        <button className="button button-secondary" type="button" onClick={onHistory}>
          История тренировок <span aria-hidden="true">→</span>
        </button>
      </div>
    </>
  );
}

function SetList({ sets }) {
  return (
    <ol className="set-list">
      {sets.map((set, index) => (
        <li className="set-item" key={index}>
          <span>{set.exercise}</span>
          <strong>{set.reps} <small>повт.</small></strong>
        </li>
      ))}
    </ol>
  );
}

function Workout({ sets, exercise, onExerciseChange, reps, onRepsChange, onAddSet, onUndo, onFinish }) {
  const value = Number(reps);
  const validReps = /^[0-9]+$/.test(reps) && Number.isSafeInteger(value) && value > 0;

  function addSet(event) {
    event.preventDefault();
    if (validReps) onAddSet({ exercise, reps: value });
  }

  return (
    <>
      <section className="card tracker" aria-labelledby="new-set-title">
        <h2 id="new-set-title">Новый подход</h2>
        <form onSubmit={addSet}>
          <fieldset>
            <legend>Упражнение</legend>
            <div className="exercise-grid">
              {exercises.map((item) => (
                <button
                  className="exercise-option"
                  type="button"
                  aria-pressed={exercise === item}
                  key={item}
                  onClick={() => onExerciseChange(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="input-label" htmlFor="reps">Повторения</label>
          <div className="reps-row">
            <input
              id="reps"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={reps}
              onChange={(event) => onRepsChange(event.target.value.replace(/\D/g, ''))}
            />
            <button className="button button-primary" type="submit" disabled={!validReps}>Добавить подход</button>
          </div>
        </form>
      </section>

      <section className="current-section" aria-labelledby="current-title">
        <h2 id="current-title">Подходы <span className="count-badge" aria-live="polite">{sets.length}</span></h2>
        {sets.length > 0 ? <SetList sets={sets} /> : <p className="empty-state">Подходов пока нет.</p>}
        {sets.length > 0 && (
          <button className="undo-button" type="button" onClick={onUndo}>Удалить последний подход</button>
        )}
        <button className="button button-secondary finish-button" type="button" disabled={!sets.length} onClick={onFinish}>
          Завершить тренировку
        </button>
      </section>
    </>
  );
}

function History({ history, openLatest }) {
  if (!history.length) return <p className="empty-state">Завершённых тренировок пока нет.</p>;

  return (
    <div className="history-list">
      {history.map((workout, index) => {
        const date = new Date(workout.completedAt);
        return (
          <details className="card history-card" key={`${workout.completedAt}-${index}`} open={openLatest && index === 0}>
            <summary>
              <span className="history-summary">
                <time dateTime={workout.completedAt}>{dateFormat.format(date)} · {timeFormat.format(date)}</time>
                <span>{workout.sets.length} {setLabel(workout.sets.length)}</span>
              </span>
              <span className="history-toggle" aria-hidden="true"><span>+</span><span>−</span></span>
            </summary>
            <SetList sets={workout.sets} />
          </details>
        );
      })}
    </div>
  );
}

function App() {
  const [data, setData] = useState(loadData);
  const [screen, setScreen] = useState('home');
  const [openLatest, setOpenLatest] = useState(false);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(false);
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus({ preventScroll: true });
  }, [screen]);

  function updateData(next) {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  function startWorkout() {
    if (!data.active) updateData({ ...data, active: true });
    setScreen('workout');
  }

  function addSet(set) {
    updateData({ ...data, current: [...data.current, set] });
    setReps('');
  }

  function finishWorkout() {
    if (!data.current.length) return;
    const workout = { completedAt: new Date().toISOString(), sets: data.current };
    updateData({ active: false, current: [], history: [workout, ...data.history] });
    setReps('');
    setOpenLatest(true);
    setScreen('history');
  }

  const title = { home: 'Setsly', workout: 'Тренировка', history: 'История' }[screen];

  return (
    <>
      <header className="topbar">
        <div className="app-shell header-content">
          {screen !== 'home' && (
            <button className="back-button" type="button" aria-label="Назад на главную" onClick={() => setScreen('home')}>←</button>
          )}
          <h1 className={screen === 'home' ? 'brand' : undefined} ref={heading} tabIndex={-1}>{title}</h1>
        </div>
      </header>
      <main className="app-shell screen">
        {storageError && <p className="storage-error" role="alert">Не удалось сохранить данные в браузере. Проверьте настройки хранилища.</p>}
        {screen === 'home' && (
          <Home active={data.active} history={data.history} onStart={startWorkout} onHistory={() => {
            setOpenLatest(false);
            setScreen('history');
          }} />
        )}
        {screen === 'workout' && (
          <Workout
            sets={data.current}
            exercise={exercise}
            onExerciseChange={setExercise}
            reps={reps}
            onRepsChange={setReps}
            onAddSet={addSet}
            onUndo={() => updateData({ ...data, current: data.current.slice(0, -1) })}
            onFinish={finishWorkout}
          />
        )}
        {screen === 'history' && <History history={data.history} openLatest={openLatest} />}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
