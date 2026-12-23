import React, { useEffect, useRef, useState } from 'react';
import { App as KonstaApp, Page, Navbar, Button, Card, Sheet, Segmented, Stepper, Link, Badge, List, ListItem, Tabbar, TabbarLink, ToolbarPane } from 'konsta/react';
import './styles.css';

const GUEST_STORAGE_KEY = 'setsly-workouts-v1';
const SESSION_KEY = 'setsly-mock-session-v1';
const demoPassword = 'demo-setsly';
const emailProfiles = [
  { id: 'alex', email: 'alex@example.test', method: 'Тестовый вход по почте' },
  { id: 'sam', email: 'sam@example.test', method: 'Тестовый вход по почте' },
];
const googleProfile = { id: 'google', email: 'google@example.test', method: 'Тестовый вход через Google' };
const exercises = ['Подтягивания', 'Отжимания', 'Брусья', 'Приседания'];
const exerciseIcons = ['💪', '🙌', '🤸', '🦵'];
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

function Home({ active, history, onStart }) {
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
      <Card className="overview" aria-labelledby="stats-title">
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
      </Card>
      <div className="home-actions">
        <Button raised rounded className="button button-primary" type="button" onClick={onStart}>
          {active ? 'Продолжить тренировку' : 'Начать тренировку'}
        </Button>
      </div>
    </>
  );
}

function SetList({ sets, showSaved = false, onDelete }) {
  const [revealed, setRevealed] = useState(null);
  const touchStart = useRef(null);
  useEffect(() => { setRevealed(null); }, [sets.length]);
  function remove(index) {
    if (onDelete(index)) {
      setRevealed(null);
      document.getElementById('current-title')?.focus({ preventScroll: true });
    }
  }
  return (
    <List className="set-list" strong dividers>
      {sets.map((set, index) => {
        const saved = showSaved && index === sets.length - 1;
        const open = revealed === index;
        const deleteLabel = `Удалить подход ${index + 1}: ${set.exercise}, ${set.reps} повторений`;
        return (
          <ListItem key={index} className={`swipe-row${saved ? ' set-item-saved' : ''}${open ? ' swipe-row-open' : ''}`}
            contentClassName="swipe-content"
            title={<span className="set-exercise">{index + 1} · {set.exercise}</span>}
            after={<span className="set-after"><strong>{set.reps}</strong> повт. {saved && <span className="saved-mark" aria-label="Записано">✓</span>}</span>}
            onTouchStart={onDelete ? (event) => { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; } : undefined}
            onTouchEnd={onDelete ? (event) => {
              if (!touchStart.current) return;
              const dx = event.changedTouches[0].clientX - touchStart.current.x;
              const dy = event.changedTouches[0].clientY - touchStart.current.y;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) setRevealed(dx < 0 ? index : null);
              touchStart.current = null;
            } : undefined}
            onTouchCancel={() => { touchStart.current = null; }}>
            {onDelete && <button className={open ? 'delete-set' : 'delete-set delete-set-hidden'} type="button"
              aria-label={deleteLabel} onFocus={() => setRevealed(index)} onClick={() => remove(index)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
            </button>}
          </ListItem>
        );
      })}
    </List>
  );
}

function Workout({ sets, exercise, onExerciseChange, reps, onRepsChange, onAddSet, onDelete, onFinish, storageError, initialPanelOpen }) {
  const [panelOpen, setPanelOpen] = useState(initialPanelOpen);
  const [savedSet, setSavedSet] = useState(null);
  const savedRow = useRef(null);
  const sheet = useRef(null);
  const openButton = useRef(null);
  const touchStart = useRef(null);
  const stepper = useRef(null);
  useEffect(() => {
    const control = stepper.current;
    if (!control) return;
    const [minus, plus] = control.querySelectorAll('[role="button"]');
    const input = control.querySelector('input');
    minus.setAttribute('aria-label', 'Уменьшить количество повторений');
    plus.setAttribute('aria-label', 'Увеличить количество повторений');
    minus.setAttribute('aria-disabled', String(!validReps || value <= 1));
    plus.setAttribute('aria-disabled', String(validReps && value >= Number.MAX_SAFE_INTEGER));
    input.setAttribute('aria-label', 'Повторения');
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-invalid', String(invalidReps));
    if (invalidReps) input.setAttribute('aria-describedby', 'reps-error');
    else input.removeAttribute('aria-describedby');
  });
  function closePanel() {
    setPanelOpen(false);
    requestAnimationFrame(() => openButton.current?.focus());
  }
  function onTouchStart(event) { touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }
  function onTouchEnd(event) {
    if (!touchStart.current) return;
    const dx = event.changedTouches[0].clientX - touchStart.current.x;
    const dy = event.changedTouches[0].clientY - touchStart.current.y;
    if (dy > 70 && dy > Math.abs(dx)) closePanel();
    touchStart.current = null;
  }
  useEffect(() => {
    if (!panelOpen) return;
    const previous = document.activeElement;
    const timer = setTimeout(() => sheet.current?.querySelector('button')?.focus(), 50);
    function keydown(event) {
      if (event.key === 'Escape') { event.preventDefault(); closePanel(); }
      if (event.key !== 'Tab') return;
      const items = [...sheet.current.querySelectorAll('button:not(:disabled), input:not(:disabled), [href], [role=button][tabindex="0"]')];
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
    }
    document.addEventListener('keydown', keydown);
    return () => { clearTimeout(timer); document.removeEventListener('keydown', keydown); if (!openButton.current) previous?.focus?.(); };
  }, [panelOpen]);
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
      closePanel();
    }
  }

  return (
    <>
      <div className="content-scroll">
        <main className="app-shell screen">
          {storageError === 'storage' && <StorageError />}
          <section className="current-section" aria-labelledby="current-title" ref={savedRow}>
            <h2 id="current-title" tabIndex={-1}>Подходы <Badge>{sets.length}</Badge></h2>
            {latest ? <SetList sets={sets} showSaved={savedSet === latest} onDelete={onDelete} /> : <p className="empty-state">Подходов пока нет.</p>}
            {storageError === 'finish' && (
              <p className="storage-error" role="alert">Не удалось сохранить тренировку. Подходы остались на экране.</p>
            )}
            <Button raised rounded outline className="button button-secondary finish-button" disabled={!latest} onClick={onFinish}>
              {storageError === 'finish' ? 'Повторить сохранение' : 'Завершить тренировку'}
            </Button>
            <Button raised rounded ref={openButton} className="button button-primary new-set-button" onClick={() => setPanelOpen(true)}>
              Новый подход
            </Button>
          </section>
        </main>
      </div>

      <Sheet ref={sheet} className="set-sheet" opened={panelOpen} onBackdropClick={closePanel}
        role="dialog" aria-modal="true" aria-labelledby="new-set-title" inert={!panelOpen}>
        <section className="tracker">
          <div className="sheet-handle" aria-hidden="true" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}><span /></div>
          <div className="tracker-heading" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <h2 id="new-set-title">Новый подход</h2>
            <Button clear inline onClick={closePanel}>Закрыть</Button>
          </div>
          <form onSubmit={addSet}>
            <fieldset>
              <legend>Упражнение · {exercise}</legend>
              <div className="exercise-segments" role="radiogroup" aria-label="Упражнение" onKeyDown={(event) => {
                const directions = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
                if (!directions[event.key]) return;
                event.preventDefault();
                const next = (exercises.indexOf(exercise) + directions[event.key] + exercises.length) % exercises.length;
                onExerciseChange(exercises[next]);
                event.currentTarget.querySelectorAll('[role="radio"]')[next]?.focus();
              }}>
                <Segmented raised rounded>
                  {exercises.map((item, index) => <Button key={item} type="button" segmented segmentedActive={exercise === item}
                    role="radio" aria-label={item} aria-checked={exercise === item} tabIndex={exercise === item ? 0 : -1}
                    onClick={() => onExerciseChange(item)}><span aria-hidden="true">{exerciseIcons[index]}</span></Button>)}
                </Segmented>
              </div>
            </fieldset>
            <div className="reps-control">
              <span className="reps-label">Повторения</span>
              <Stepper ref={stepper} large raised rounded input inputType="text" inputPlaceholder="0" value={reps}
                onInput={(event) => onRepsChange(event.target.value)}
                onMinus={() => { if (validReps && value > 1) onRepsChange(String(value - 1)); }}
                onPlus={() => { if (!validReps) onRepsChange('1'); else if (value < Number.MAX_SAFE_INTEGER) onRepsChange(String(value + 1)); }}
                onKeyDown={(event) => {
                  if (event.target.getAttribute('role') !== 'button' || !['Enter', ' '].includes(event.key)) return;
                  event.preventDefault();
                  event.target.click();
                }} />
              {invalidReps && <p id="reps-error" className="storage-error" role="alert">Введите целое число больше нуля.</p>}
            </div>
            {storageError === 'add' && <p className="storage-error" role="alert">Не удалось записать подход. Проверьте настройки хранилища и попробуйте ещё раз.</p>}
            <Button raised rounded className="add-button" type="submit" disabled={!validReps}>Добавить подход</Button>
          </form>
        </section>
      </Sheet>
      <p className="sr-only" role="status">
        {savedSet && savedSet === latest && `Записано. ${savedSet.exercise}, ${savedSet.reps} ${plural(savedSet.reps, ['повторение', 'повторения', 'повторений'])}.`}
      </p>
    </>
  );
}

function History({ history, openLatest }) {
  const [expanded, setExpanded] = useState(() => new Set(openLatest ? [0] : []));
  if (!history.length) return <p className="empty-state">Завершённых тренировок пока нет.</p>;
  return <List strong inset dividers className="history-list">{history.map((workout, index) => {
    const date = new Date(workout.completedAt);
    const open = expanded.has(index);
    return <React.Fragment key={`${workout.completedAt}-${index}`}>
      <ListItem link linkComponent="button" chevron={false} contentClassName="history-toggle"
        linkProps={{ type: 'button', 'aria-expanded': open, onClick: () => setExpanded((old) => {
          const next = new Set(old); if (next.has(index)) next.delete(index); else next.add(index); return next;
        }) }}
        title={<time dateTime={workout.completedAt}>{dateFormat.format(date)} · {timeFormat.format(date)}</time>}
        after={<span className="history-detail">{workout.sets.length} {setLabel(workout.sets.length)} <svg className={open ? "history-chevron history-chevron-open" : "history-chevron"} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></span>} />
      {open && workout.sets.map((set, setIndex) => <ListItem key={setIndex} className="history-set"
        title={<span className="set-exercise">{setIndex + 1} · {set.exercise}</span>}
        after={<span className="set-after"><strong>{set.reps}</strong> повт.</span>} />)}
    </React.Fragment>;
  })}</List>;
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
      <Button raised rounded className="button button-primary" type="submit" disabled={!email.trim() || !password}>Войти</Button>
      <Button raised rounded outline className="button button-secondary" type="button" onClick={() => signIn(googleProfile)}>
        Войти через Google
      </Button>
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
      <Button raised rounded outline className="button button-secondary" type="button" onClick={() => {
        if (!onLogout()) setFailed(true);
      }}>
        Выйти
      </Button>
    </div>
  );
}

function TabIcon({ name }) {
  const icons = { home: '🏠', workout: '💪', history: '🕘' };
  return <span className="tab-emoji" aria-hidden="true">{icons[name]}</span>;
}

export default function App({ initialScreen = 'home', initialData, initialPanelOpen = false, initialProfile = null }) {
  const [profile, setProfile] = useState(() => initialData === undefined ? loadProfile() : initialProfile);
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
    content.current?.scrollTo?.(0, 0);
    if (!initialPanelOpen || screen !== initialScreen) heading.current?.focus({ preventScroll: true });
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
    <KonstaApp theme="ios" dark={false} className="setsly-app" lang="ru">
      <Page className="app-page">
        <Navbar className="topbar" title={<h1 ref={heading} tabIndex={-1}>{title}</h1>}
          left={screen === 'login' || screen === 'account' ? <Link onClick={() => setScreen('home')} aria-label="Назад на главную">‹ Назад</Link> : undefined}
          right={screen === 'home' ? <Link onClick={() => setScreen(profile ? 'account' : 'login')}>{profile ? 'Аккаунт' : 'Войти'}</Link> : undefined} />
        {screen === 'workout' ? (
          <Workout sets={data.current} exercise={exercise} onExerciseChange={setExercise} reps={reps}
            onRepsChange={setReps} onAddSet={addSet}
            onDelete={(index) => updateData({ ...data, current: data.current.filter((_, itemIndex) => itemIndex !== index) })}
            onFinish={finishWorkout} storageError={storageError} initialPanelOpen={initialPanelOpen} />
        ) : (
          <div className="content-scroll" key={screen} ref={content}>
            <main className="app-shell screen">
              {storageError === 'storage' && (screen === 'home' || screen === 'history') && <StorageError />}
              {screen === 'home' && <Home active={data.active} history={data.history} onStart={startWorkout} />}
              {screen === 'history' && <History history={data.history} openLatest={openLatest} />}
              {screen === 'login' && <Login onLogin={switchProfile} />}
              {screen === 'account' && profile && <Account profile={profile} onLogout={() => switchProfile(null)} />}
            </main>
          </div>
        )}
        {['home', 'workout', 'history'].includes(screen) && (
          <Tabbar labels icons className="main-tabbar" role="navigation" aria-label="Основная навигация">
            <ToolbarPane>
            {[['home', 'Главная'], ['workout', 'Тренировка'], ['history', 'История']].map(([tab, label]) => (
              <TabbarLink key={tab} component="button" type="button" active={screen === tab} label={label} icon={<TabIcon name={tab} />}
                aria-current={screen === tab ? 'page' : undefined} onClick={() => {
                  if (tab === screen) return;
                  if (tab === 'workout') startWorkout();
                  else { if (tab === 'history') setOpenLatest(false); setScreen(tab); }
                }} />
            ))}
            </ToolbarPane>
          </Tabbar>
        )}
      </Page>
    </KonstaApp>
  );
}
