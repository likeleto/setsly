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

const GUEST_STORAGE_KEY = 'setsly-workouts-v1';
const SESSION_KEY = 'setsly-mock-session-v1';
const demoPassword = 'demo-setsly';
const emailProfiles = [
  { id: 'alex', email: 'alex@example.test', method: 'Тестовый вход по почте' },
  { id: 'sam', email: 'sam@example.test', method: 'Тестовый вход по почте' },
];
const googleProfile = { id: 'google', email: 'google@example.test', method: 'Тестовый вход через Google' };
const exercises = ['Подтягивания', 'Отжимания', 'Брусья', 'Приседания'];
const emptyData = { active: false, current: [], history: [] };
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

function loadProfile() {
  try {
    const id = localStorage.getItem(SESSION_KEY);
    return [...emailProfiles, googleProfile].find((profile) => profile.id === id) ?? null;
  } catch {
    return null;
  }
}

function workoutStorageKey(profile) {
  return profile ? `setsly-workouts-v1:${profile.id}` : GUEST_STORAGE_KEY;
}

function loadData(profile) {
  try {
    const saved = JSON.parse(localStorage.getItem(workoutStorageKey(profile)));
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

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  function signIn(profile) {
    if (!onLogin(profile)) setError('Не удалось сохранить вход. Попробуйте ещё раз.');
  }

  function submit(event) {
    event.preventDefault();
    const profile = emailProfiles.find((item) => item.email === email.trim().toLowerCase());
    if (!profile || password !== demoPassword) {
      setError('Проверьте тестовую почту и пароль.');
      return;
    }
    signIn(profile);
  }

  return (
    <form className="login-form" onSubmit={submit} autoComplete="off">
      <div className="card auth-info">
        <h2>Тестовый вход</h2>
        <p>Почта: {emailProfiles[0].email} или {emailProfiles[1].email}</p>
        <p>Пароль: {demoPassword}</p>
      </div>
      <label className="login-field">
        Почта
        <input type="email" name="email" autoCapitalize="none" spellCheck={false}
          value={email} onChange={(event) => { setEmail(event.target.value); setError(null); }} required />
      </label>
      <label className="login-field">
        Пароль
        <input type="password" name="password" autoComplete="off"
          value={password} onChange={(event) => { setPassword(event.target.value); setError(null); }} required />
      </label>
      {error && <p className="storage-error" role="alert">{error}</p>}
      <IonButton className="button button-primary" type="submit" disabled={!email.trim() || !password}>Войти</IonButton>
      <IonButton fill="outline" className="button button-secondary" type="button" onClick={() => signIn(googleProfile)}>
        Войти через Google
      </IonButton>
    </form>
  );
}

function Account({ profile, onLogout }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="account-actions">
      <div className="card auth-info">
        <h2>{profile.email}</h2>
        <p>{profile.method}</p>
      </div>
      {failed && <p className="storage-error" role="alert">Не удалось выйти. Попробуйте ещё раз.</p>}
      <IonButton fill="outline" className="button button-secondary" type="button" onClick={() => {
        if (!onLogout()) setFailed(true);
      }}>
        Выйти
      </IonButton>
    </div>
  );
}

export default function App({ initialScreen = 'home', initialData, initialPanelOpen = false }) {
  const [profile, setProfile] = useState(() => initialData === undefined ? loadProfile() : null);
  const [data, setData] = useState(() => initialData ?? loadData(profile));
  const [screen, setScreen] = useState(initialScreen);
  const [openLatest, setOpenLatest] = useState(false);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(null);
  const storyData = useRef(new Map());
  const heading = useRef(null);
  const content = useRef(null);

  useEffect(() => {
    content.current?.scrollToTop?.(0);
    if (!initialPanelOpen || screen !== initialScreen) heading.current.focus({ preventScroll: true });
  }, [screen, initialPanelOpen, initialScreen]);

  function updateData(next, action = 'storage') {
    try {
      if (initialData === undefined) localStorage.setItem(workoutStorageKey(profile), JSON.stringify(next));
      else storyData.current.set(profile, next);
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

  function switchProfile(nextProfile) {
    try {
      if (initialData === undefined) {
        if (nextProfile) localStorage.setItem(SESSION_KEY, nextProfile.id);
        else localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      return false;
    }

    setProfile(nextProfile);
    setData(initialData === undefined
      ? loadData(nextProfile)
      : storyData.current.get(nextProfile) ?? (nextProfile ? emptyData : initialData));
    setScreen('home');
    setOpenLatest(false);
    setExercise(exercises[0]);
    setReps('');
    setStorageError(null);
    return true;
  }

  const title = { home: 'Setsly', workout: 'Тренировка', history: 'История', login: 'Вход', account: 'Аккаунт' }[screen];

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
            {screen === 'home' && (
              <IonButtons slot="end">
                <IonButton className="profile-button" fill="outline" onClick={() => setScreen(profile ? 'account' : 'login')}>
                  {profile ? 'Аккаунт' : 'Войти'}
                </IonButton>
              </IonButtons>
            )}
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
              {storageError === 'storage' && (screen === 'home' || screen === 'history') && <StorageError />}
              {screen === 'home' && (
                <Home active={data.active} history={data.history} onStart={startWorkout} onHistory={() => {
                  setOpenLatest(false);
                  setScreen('history');
                }} />
              )}
              {screen === 'history' && <History history={data.history} openLatest={openLatest} />}
              {screen === 'login' && <Login onLogin={switchProfile} />}
              {screen === 'account' && profile && <Account profile={profile} onLogout={() => switchProfile(null)} />}
            </main>
          </IonContent>
        )}
      </IonPage>
    </IonApp>
  );
}
