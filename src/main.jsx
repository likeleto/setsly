import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const STORAGE_KEY = 'setsly-workouts-v1';
const exercises = ['Подтягивания', 'Отжимания', 'Брусья', 'Приседания'];
const emptyData = { current: [], history: [] };

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && Array.isArray(saved.current) && Array.isArray(saved.history) ? saved : emptyData;
  } catch {
    return emptyData;
  }
}

function plural(number, forms) {
  const n = Math.abs(number) % 100;
  const last = n % 10;
  return forms[n > 10 && n < 20 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
}

function App() {
  const [data, setData] = useState(loadData);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(false);

  function updateData(next) {
    setData(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  function addSet(event) {
    event.preventDefault();
    const value = Number(reps);
    if (!/^\d+$/.test(reps) || !Number.isSafeInteger(value) || value <= 0) return;
    updateData({ ...data, current: [...data.current, { exercise, reps: value }] });
    setReps('');
  }

  function finishWorkout() {
    if (!data.current.length) return;
    updateData({ current: [], history: [{ completedAt: new Date().toISOString(), sets: data.current }, ...data.history] });
  }

  const validReps = /^\d+$/.test(reps) && Number.isSafeInteger(Number(reps)) && Number(reps) > 0;
  const count = data.current.length;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Setsly — наверх"><span className="brand-mark">S<span>.</span></span><span>setsly</span></a>
        <span className="top-label"><span className="status-dot" /> ТВОЙ ТРЕКЕР</span>
      </header>

      <section id="top" className="intro">
        <div className="eyebrow"><span className="tiny-line" /> ТВОЯ ТРЕНИРОВКА</div>
        <h1>Каждый подход<br /><em>имеет значение.</em></h1>
        <p>Записывай по ходу тренировки.<br />Остальное мы сохраним.</p>
      </section>

      {storageError && <p className="storage-error" role="alert">Не удалось сохранить данные в браузере. Проверьте настройки хранилища.</p>}

      <section className="tracker card" aria-labelledby="new-set-title">
        <div className="section-heading"><div><span className="section-kicker">01 / ЗАПИСЬ</span><h2 id="new-set-title">Новый подход</h2></div><span className="heading-icon" aria-hidden="true">↗</span></div>
        <form onSubmit={addSet}>
          <fieldset><legend>Упражнение</legend><div className="exercise-grid">{exercises.map((item, index) => <button className={`exercise-option ${exercise === item ? 'selected' : ''}`} type="button" aria-pressed={exercise === item} key={item} onClick={() => setExercise(item)}><span className="option-index">0{index + 1}</span><span>{item}</span><span className="option-check">{exercise === item ? '●' : '○'}</span></button>)}</div></fieldset>
          <label className="input-label" htmlFor="reps">Повторения</label>
          <div className="reps-row"><div className="input-wrap"><input id="reps" type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="off" placeholder="0" value={reps} onChange={(event) => setReps(event.target.value.replace(/\D/g, ''))} /><span>повт.</span></div><button className="add-button" type="submit" disabled={!validReps}><span className="plus">+</span><span>Добавить<br />подход</span></button></div>
        </form>
      </section>

      <section className="current-section" aria-labelledby="current-title">
        <div className="list-heading"><div><span className="section-kicker">02 / СЕЙЧАС</span><h2 id="current-title">Текущая тренировка</h2></div><span className="count-badge">{count}</span></div>
        {count === 0 ? <div className="empty-current"><span className="empty-symbol">✳</span><div><strong>Здесь пока пусто</strong><p>Добавь первый подход, чтобы начать.</p></div></div> : <ol className="set-list">{data.current.map((set, index) => <li className="set-item" key={index}><span className="set-number">{String(index + 1).padStart(2, '0')}</span><span className="set-name">{set.exercise}</span><span className="set-reps">{set.reps} <small>повт.</small></span></li>)}</ol>}
        <button className="undo-button" type="button" disabled={!count} onClick={() => updateData({ ...data, current: data.current.slice(0, -1) })}><span aria-hidden="true">↶</span> Удалить последний подход</button>
        <button className="finish-button" type="button" disabled={!count} onClick={finishWorkout}>Завершить тренировку <span aria-hidden="true">↗</span></button>
      </section>

      <section className="history-section" aria-labelledby="history-title">
        <div className="list-heading"><div><span className="section-kicker">03 / АРХИВ</span><h2 id="history-title">История тренировок</h2></div><span className="history-count">{String(data.history.length).padStart(2, '0')}</span></div>
        {data.history.length === 0 ? <div className="empty-history"><span aria-hidden="true">✳</span><p>Здесь появятся твои<br />завершённые тренировки.</p></div> : <div className="history-list">{data.history.map((workout, index) => <article className="history-card" key={`${workout.completedAt}-${index}`}><div className="history-card-header"><div><span className="history-date-label">ТРЕНИРОВКА</span><h3>{new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(workout.completedAt))}</h3></div><span className="history-arrow">↗</span></div><div className="history-sets">{workout.sets.map((set, i) => <div className="history-set" key={i}><span>{set.exercise}</span><strong>{set.reps} <small>повт.</small></strong></div>)}</div><div className="history-footer">{workout.sets.length} {plural(workout.sets.length, ['подход', 'подхода', 'подходов'])}</div></article>)}</div>}
      </section>
      <footer><span>SETSLY <span className="footer-dot">●</span> ТРЕНИРУЙСЯ В СВОЁМ РИТМЕ</span><span>© 2026</span></footer>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
