import React, { useEffect, useRef, useState } from 'react';
import {
  IonAccordion, IonAccordionGroup, IonApp, IonBadge, IonButton, IonButtons, IonCard,
  IonContent, IonFooter, IonHeader, IonIcon, IonInput, IonItem, IonModal, IonPage,
  IonRadio, IonRadioGroup, IonTitle, IonToolbar, setupIonicReact,
} from '@ionic/react';
import { arrowBackOutline, arrowForwardOutline, checkmarkOutline, chevronDownOutline } from 'ionicons/icons';
import '@ionic/react/css/core.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import './ionic-layout.css';

setupIonicReact({ mode: 'ios' });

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
      <IonCard className="card overview" aria-labelledby="stats-title">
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
      </IonCard>
      <div className="home-actions">
        <IonButton className="button button-primary" type="button" onClick={onStart}>
          {active ? 'Продолжить тренировку' : 'Начать тренировку'}
        </IonButton>
        <IonButton fill="outline" className="button button-secondary" type="button" onClick={onHistory}>
          История тренировок <IonIcon icon={arrowForwardOutline} aria-hidden="true" />
        </IonButton>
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
                <IonIcon className="saved-mark" icon={checkmarkOutline} aria-hidden="true" />
                <span className="sr-only">Записано</span>
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Workout({ sets, exercise, onExerciseChange, reps, onRepsChange, onAddSet, onUndo, onFinish, storageError, initialPanelOpen }) {
  const [panelOpen, setPanelOpen] = useState(initialPanelOpen);
  const [savedSet, setSavedSet] = useState(null);
  const savedRow = useRef(null);
  const sheet = useRef(null);
  const value = Number(reps);
  const validReps = /^[0-9]+$/.test(reps) && Number.isSafeInteger(value) && value > 0;
  const invalidReps = reps !== '' && !validReps;
  const latest = sets.at(-1);

  useEffect(() => {
    if (savedSet && !panelOpen) {
      savedRow.current?.querySelector('.set-item-saved')?.scrollIntoView({ block: 'nearest' });
    }
  }, [savedSet, panelOpen]);

  useEffect(() => {
    const viewport = window.visualViewport;
    const modal = sheet.current;
    if (!panelOpen || !viewport || !modal) return;

    function resizeSheet() {
      const bottom = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      modal.style.setProperty('--sheet-bottom', `${bottom}px`);
    }

    resizeSheet();
    viewport.addEventListener('resize', resizeSheet);
    viewport.addEventListener('scroll', resizeSheet);
    return () => {
      viewport.removeEventListener('resize', resizeSheet);
      viewport.removeEventListener('scroll', resizeSheet);
      modal.style.removeProperty('--sheet-bottom');
    };
  }, [panelOpen]);

  function addSet(event) {
    event.preventDefault();
    if (!validReps) return;
    const set = { exercise, reps: value };
    if (onAddSet(set)) {
      setSavedSet(set);
      setPanelOpen(false);
    }
  }

  return (
    <>
      <IonContent>
        <main className="app-shell screen">
          {storageError === 'storage' && <StorageError />}
          <section className="current-section" aria-labelledby="current-title" ref={savedRow}>
            <h2 id="current-title">Подходы <IonBadge className="count-badge">{sets.length}</IonBadge></h2>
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
            <IonButton fill="outline" className="button button-secondary finish-button" disabled={!latest} onClick={onFinish}>
              {storageError === 'finish' ? 'Повторить сохранение' : 'Завершить тренировку'}
            </IonButton>
          </section>
        </main>
      </IonContent>

      <IonFooter className="workout-footer ion-no-border">
        <div className="app-shell">
          <IonButton className="button button-primary" expand="block" onClick={() => setPanelOpen(true)}>
            Новый подход
          </IonButton>
        </div>
      </IonFooter>

      <IonModal
        ref={sheet}
        className="set-sheet"
        isOpen={panelOpen}
        breakpoints={[0, 1]}
        initialBreakpoint={1}
        aria-labelledby="new-set-title"
        onDidDismiss={() => setPanelOpen(false)}
      >
        <section className="tracker">
          <div className="tracker-heading">
            <h2 id="new-set-title">Новый подход</h2>
            <IonButton fill="clear" className="close-sheet" onClick={() => setPanelOpen(false)}>Закрыть</IonButton>
          </div>
          <form onSubmit={addSet}>
            <fieldset>
              <legend id="exercise-label">Упражнение</legend>
              <IonRadioGroup className="exercise-grid" aria-labelledby="exercise-label" value={exercise} onIonChange={(event) => onExerciseChange(event.detail.value)}>
                {exercises.map((item) => (
                  <IonRadio className={exercise === item ? 'exercise-option selected' : 'exercise-option'} key={item} value={item}>
                    {item}
                  </IonRadio>
                ))}
              </IonRadioGroup>
            </fieldset>
            <IonInput
              className={invalidReps ? 'reps-input ion-invalid ion-touched' : 'reps-input'}
              label="Повторения"
              labelPlacement="stacked"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              placeholder="0"
              value={reps}
              errorText="Введите целое число больше нуля."
              onIonInput={(event) => onRepsChange(event.detail.value ?? '')}
            />
            {storageError === 'add' && <p className="storage-error" role="alert">Не удалось записать подход. Проверьте настройки хранилища и попробуйте ещё раз.</p>}
            <IonButton className="button button-primary add-button" expand="block" type="submit" disabled={!validReps}>Добавить подход</IonButton>
          </form>
        </section>
      </IonModal>
      <p className="sr-only" role="status">
        {savedSet && savedSet === latest && `Записано. ${savedSet.exercise}, ${savedSet.reps} ${plural(savedSet.reps, ['повторение', 'повторения', 'повторений'])}.`}
      </p>
    </>
  );
}

function History({ history, openLatest }) {
  if (!history.length) return <p className="empty-state">Завершённых тренировок пока нет.</p>;

  return (
    <IonAccordionGroup className="history-list" multiple value={openLatest ? ['0'] : []}>
      {history.map((workout, index) => {
        const date = new Date(workout.completedAt);
        return (
          <IonAccordion className="card history-card" key={`${workout.completedAt}-${index}`} value={String(index)} toggleIcon={chevronDownOutline}>
            <IonItem slot="header" lines="none">
              <span className="history-summary">
                <time dateTime={workout.completedAt}>{dateFormat.format(date)} · {timeFormat.format(date)}</time>
                <span>{workout.sets.length} {setLabel(workout.sets.length)}</span>
              </span>
            </IonItem>
            <div slot="content"><SetList sets={workout.sets} /></div>
          </IonAccordion>
        );
      })}
    </IonAccordionGroup>
  );
}

function StorageError() {
  return <p className="storage-error" role="alert">Не удалось сохранить данные в браузере. Проверьте настройки хранилища.</p>;
}

export default function App({ initialScreen = 'home', initialData, initialPanelOpen = false }) {
  const [data, setData] = useState(() => initialData ?? loadData());
  const [screen, setScreen] = useState(initialScreen);
  const [openLatest, setOpenLatest] = useState(false);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(null);
  const heading = useRef(null);
  const content = useRef(null);

  useEffect(() => {
    content.current?.scrollToTop?.(0);
    if (!initialPanelOpen || screen !== initialScreen) heading.current.focus({ preventScroll: true });
  }, [screen, initialPanelOpen, initialScreen]);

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
    <IonApp className="setsly-app" lang="ru">
      <IonPage>
        <IonHeader className="topbar ion-no-border">
          <IonToolbar>
            {screen !== 'home' && (
              <IonButtons slot="start">
                <IonButton className="back-button" fill="outline" aria-label="Назад на главную" onClick={() => setScreen('home')}>
                  <IonIcon slot="icon-only" icon={arrowBackOutline} aria-hidden="true" />
                </IonButton>
              </IonButtons>
            )}
            <IonTitle><h1 className={screen === 'home' ? 'brand' : undefined} ref={heading} tabIndex={-1}>{title}</h1></IonTitle>
          </IonToolbar>
        </IonHeader>
        {screen === 'workout' ? (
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
            initialPanelOpen={initialPanelOpen}
          />
        ) : (
          <IonContent key={screen} ref={content}>
            <main className="app-shell screen">
              {storageError === 'storage' && <StorageError />}
              {screen === 'home' ? (
                <Home active={data.active} history={data.history} onStart={startWorkout} onHistory={() => {
                  setOpenLatest(false);
                  setScreen('history');
                }} />
              ) : <History history={data.history} openLatest={openLatest} />}
            </main>
          </IonContent>
        )}
      </IonPage>
    </IonApp>
  );
}
