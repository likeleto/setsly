import React, { useEffect, useRef, useState } from 'react';
import { defineCustomElement } from 'ionicons/components/ion-icon.js';
import { arrowBackOutline, arrowForwardOutline, checkmarkOutline, chevronDownOutline } from 'ionicons/icons';
import './styles.css';

defineCustomElement();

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
          История тренировок <ion-icon icon={arrowForwardOutline} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}

function SetList({ sets, showSaved = false }) {
  return (
    <ol className="set-list" role="list">
      {sets.map((set, index) => {
        const saved = showSaved && index === sets.length - 1;
        return (
          <li className={saved ? 'set-item set-item-saved' : 'set-item'} key={index}>
            <span className="set-index" aria-hidden="true">{index + 1}</span>
            <span className="set-exercise">{set.exercise}</span>
            <strong>{set.reps}</strong>
            <small>повт.</small>
            {saved && (
              <>
                <ion-icon class="saved-mark" icon={checkmarkOutline} aria-hidden="true" />
                <span className="sr-only">Записано</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Workout({ sets, exercise, onExerciseChange, reps, onRepsChange, onAddSet, onUndo, onFinish, storageError }) {
  const value = Number(reps);
  const validReps = /^[0-9]+$/.test(reps) && Number.isSafeInteger(value) && value > 0;
  const invalidReps = reps !== '' && !validReps;
  const latest = sets.at(-1);
  const [savedSet, setSavedSet] = useState(null);
  const journal = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    if (!savedSet) return;
    const list = journal.current;
    const row = list.querySelector('.set-item-saved');
    if (row) {
      const visibleBottom = list.getBoundingClientRect().bottom - 8;
      list.scrollTop += Math.max(0, row.getBoundingClientRect().bottom - visibleBottom);
    }
  }, [savedSet]);

  function addSet(event) {
    event.preventDefault();
    if (!validReps) return;
    const set = { exercise, reps: value };
    if (onAddSet(set)) {
      setSavedSet(set);
      input.current.focus({ preventScroll: true });
    }
  }

  return (
    <>
      <section className="current-section" aria-labelledby="current-title" ref={journal}>
        <h2 id="current-title">Подходы <span className="count-badge">{sets.length}</span></h2>
        {latest ? <SetList sets={sets} showSaved={savedSet === latest} /> : <p className="empty-state">Подходов пока нет.</p>}
        {latest && (
          <div className="undo">
            <p id="undo-target">Последний подход — {latest.exercise.toLocaleLowerCase('ru-RU')} × {latest.reps}.</p>
            <button className="undo-button" type="button" aria-describedby="undo-target" onClick={onUndo}>
              Удалить последний подход
            </button>
          </div>
        )}
        {storageError === 'finish' && (
          <p className="storage-error" role="alert">Не удалось сохранить тренировку. Подходы остались на экране.</p>
        )}
        <button className="button button-secondary finish-button" type="button" disabled={!latest} onClick={onFinish}>
          {storageError === 'finish' ? 'Повторить сохранение' : 'Завершить тренировку'}
        </button>
      </section>

      <section className="tracker" aria-labelledby="new-set-title">
        <h2 id="new-set-title">Новый подход</h2>
        <form onSubmit={addSet}>
          <fieldset>
            <legend>Упражнение</legend>
            <div className="exercise-grid">
              {exercises.map((item) => (
                <label className="exercise-option" key={item}>
                  <input type="radio" name="exercise" checked={exercise === item} onChange={() => onExerciseChange(item)} />
                  {item}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="input-label" htmlFor="reps">Повторения</label>
          <div className="reps-row">
            <input
              id="reps"
              ref={input}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={reps}
              aria-invalid={invalidReps || undefined}
              aria-describedby={invalidReps ? 'reps-error' : undefined}
              onChange={(event) => onRepsChange(event.target.value)}
            />
            <button className="button button-primary" type="submit" disabled={!validReps}>Добавить подход</button>
          </div>
          {invalidReps && <p className="field-error" id="reps-error">Введите целое число больше нуля.</p>}
          {storageError === 'add' && <p className="storage-error" role="alert">Не удалось записать подход. Проверьте настройки хранилища и попробуйте ещё раз.</p>}
        </form>
      </section>
      <p className="sr-only" role="status">
        {savedSet && savedSet === latest && `Записано. ${savedSet.exercise}, ${savedSet.reps} ${plural(savedSet.reps, ['повторение', 'повторения', 'повторений'])}.`}
      </p>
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
              <ion-icon class="history-toggle" icon={chevronDownOutline} aria-hidden="true" />
            </summary>
            <SetList sets={workout.sets} />
          </details>
        );
      })}
    </div>
  );
}

export default function App({ initialScreen = 'home', initialData }) {
  const [data, setData] = useState(() => initialData ?? loadData());
  const [screen, setScreen] = useState(initialScreen);
  const [openLatest, setOpenLatest] = useState(false);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(null);
  const app = useRef(null);
  const heading = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus({ preventScroll: true });
  }, [screen]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (screen !== 'workout' || !viewport) return;

    const appStyle = app.current.style;
    function resizeWorkout() {
      appStyle.setProperty('--viewport-height', viewport.scale === 1 ? `${viewport.height}px` : '100dvh');
    }

    resizeWorkout();
    viewport.addEventListener('resize', resizeWorkout);
    return () => {
      viewport.removeEventListener('resize', resizeWorkout);
      appStyle.removeProperty('--viewport-height');
    };
  }, [screen]);

  function updateData(next, action = 'storage') {
    try {
      if (initialData === undefined) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setData(next);
      setStorageError(null);
      return true;
    } catch {
      setStorageError(action);
      return false;
    }
  }

  function startWorkout() {
    if (!data.active) updateData({ ...data, active: true });
    setScreen('workout');
  }

  function addSet(set) {
    if (!updateData({ ...data, active: true, current: [...data.current, set] }, 'add')) return false;
    setReps('');
    return true;
  }

  function finishWorkout() {
    if (!data.current.length) return;
    const workout = { completedAt: new Date().toISOString(), sets: data.current };
    if (!updateData({ active: false, current: [], history: [workout, ...data.history] }, 'finish')) return;
    setReps('');
    setOpenLatest(true);
    setScreen('history');
  }

  const title = { home: 'Setsly', workout: 'Тренировка', history: 'История' }[screen];

  return (
    <div className="setsly-app" ref={app} lang="ru">
      <header className="topbar">
        <div className="app-shell header-content">
          {screen !== 'home' && (
            <button className="back-button" type="button" aria-label="Назад на главную" onClick={() => setScreen('home')}>
              <ion-icon icon={arrowBackOutline} aria-hidden="true" />
            </button>
          )}
          <h1 className={screen === 'home' ? 'brand' : undefined} ref={heading} tabIndex={-1}>{title}</h1>
        </div>
      </header>
      <main className={`app-shell screen screen-${screen}`}>
        {storageError === 'storage' && <p className="storage-error" role="alert">Не удалось сохранить данные в браузере. Проверьте настройки хранилища.</p>}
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
            storageError={storageError}
          />
        )}
        {screen === 'history' && <History history={data.history} openLatest={openLatest} />}
      </main>
    </div>
  );
}
