import React, { useEffect, useRef, useState } from 'react';
import { App as KonstaApp, Page, Navbar, Button, Card, Sheet, Segmented, Stepper, Link, Badge, List, ListItem, Tabbar, TabbarLink, ToolbarPane } from 'konsta/react';
import { supabase } from './supabase.js';
import { emptyData, loadGuestData, loadWorkoutSnapshot, saveGuestData, saveWorkoutSnapshot } from './workoutStorage.js';
import './styles.css';

const exercises = ['Подтягивания', 'Отжимания', 'Брусья', 'Приседания'];
const exerciseIcons = ['💪', '🙌', '🤸', '🦵'];
const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });

function plural(number, forms) {
  const n = Math.abs(number) % 100;
  const last = n % 10;
  return forms[n > 10 && n < 20 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
}

function setLabel(count) {
  return plural(count, ['подход', 'подхода', 'подходов']);
}

function Home({ active, history, onStart, saving }) {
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
        <Button raised rounded className="button button-primary" type="button" onClick={onStart} disabled={saving}>
          {active ? 'Продолжить тренировку' : 'Начать тренировку'}
        </Button>
      </div>
    </>
  );
}

function SetList({ sets, showSaved = false, onDelete, saving }) {
  const [revealed, setRevealed] = useState(null);
  const touchStart = useRef(null);
  useEffect(() => { setRevealed(null); }, [sets.length]);
  async function remove(index) {
    if (await onDelete(index)) {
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
              aria-label={deleteLabel} disabled={saving} onFocus={() => setRevealed(index)} onClick={() => remove(index)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
            </button>}
          </ListItem>
        );
      })}
    </List>
  );
}

function Workout({ sets, exercise, onExerciseChange, reps, onRepsChange, onAddSet, onDelete, onFinish, storageError, saving, onReload, initialPanelOpen }) {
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

  async function addSet(event) {
    event.preventDefault();
    if (!validReps || saving) return;
    const set = { exercise, reps: value };
    if (await onAddSet(set)) {
      setSavedSet(set);
      closePanel();
    }
  }

  return (
    <>
      <div className="content-scroll">
        <main className="app-shell screen">
          {!panelOpen && ['storage', 'conflict'].includes(storageError) && <StorageError action={storageError} onReload={onReload} />}
          <section className="current-section" aria-labelledby="current-title" ref={savedRow}>
            <h2 id="current-title" tabIndex={-1}>Подходы <Badge>{sets.length}</Badge></h2>
            {latest ? <SetList sets={sets} showSaved={savedSet === latest} onDelete={onDelete} saving={saving} /> : <p className="empty-state">Подходов пока нет.</p>}
            {storageError === 'finish' && (
              <p className="storage-error" role="alert">Не удалось сохранить тренировку. Подходы остались на экране.</p>
            )}
            <Button raised rounded outline className="button button-secondary finish-button" disabled={!latest || saving || storageError === 'conflict'} onClick={onFinish}>
              {storageError === 'finish' ? 'Повторить сохранение' : 'Завершить тренировку'}
            </Button>
            <Button raised rounded ref={openButton} className="button button-primary new-set-button" disabled={saving} onClick={() => setPanelOpen(true)}>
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
            {['add', 'conflict'].includes(storageError) && <StorageError action={storageError} onReload={onReload} />}
            <Button raised rounded className="add-button" type="submit" disabled={!validReps || saving || storageError === 'conflict'}>Добавить подход</Button>
          </form>
        </section>
      </Sheet>
      <p className="sr-only" role="status">
        {saving ? 'Сохраняем тренировку…' : savedSet && savedSet === latest && `Записано. ${savedSet.exercise}, ${savedSet.reps} ${plural(savedSet.reps, ['повторение', 'повторения', 'повторений'])}.`}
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

function StorageError({ action, onReload }) {
  if (action === 'conflict') {
    return (
      <div>
        <p className="storage-error" role="alert">Тренировка изменилась в другой вкладке или на другом устройстве. Загрузите свежие данные.</p>
        <Button raised rounded outline className="button button-secondary" onClick={onReload}>Загрузить данные</Button>
      </div>
    );
  }
  return <p className="storage-error" role="alert">{action === 'add'
    ? 'Не удалось записать подход. Попробуйте ещё раз.'
    : 'Не удалось сохранить данные. Попробуйте ещё раз.'}</p>;
}

function Login({ onLogin, onGoogle, initialError }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState(false);

  async function signIn(method) {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      await method();
    } catch (failure) {
      const messages = {
        invalid_credentials: 'Проверьте почту и пароль.',
        email_not_confirmed: 'Подтвердите почту и попробуйте ещё раз.',
        provider_disabled: 'Вход через Google пока не настроен.',
      };
      setError(messages[failure?.code] ?? 'Не удалось войти. Попробуйте ещё раз.');
    } finally {
      setPending(false);
    }
  }

  if (!onLogin) return <p className="empty-state">Вход станет доступен после настройки Supabase.</p>;

  return (
    <form className="login-form" aria-busy={pending} onSubmit={(event) => {
      event.preventDefault();
      signIn(() => onLogin(email.trim(), password));
    }}>
      <label className="login-field">
        Почта
        <input type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
          value={email} onChange={(event) => { setEmail(event.target.value); setError(null); }} required />
      </label>
      <label className="login-field">
        Пароль
        <input type="password" name="password" autoComplete="current-password"
          value={password} onChange={(event) => { setPassword(event.target.value); setError(null); }} required />
      </label>
      {pending && <p className="sr-only" role="status">Выполняется вход…</p>}
      {error && <p className="storage-error" role="alert">{error}</p>}
      <Button raised rounded className="button button-primary" type="submit" disabled={pending || !email.trim() || !password}>Войти</Button>
      <Button raised rounded outline className="button button-secondary" type="button" disabled={pending} onClick={() => signIn(onGoogle)}>
        Войти через Google
      </Button>
    </form>
  );
}

function Account({ profile, onLogout }) {
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  async function logout() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    try {
      await onLogout();
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="account-actions" aria-busy={pending}>
      <div className="card auth-info">
        <h2>{profile.email}</h2>
        <p>{profile.app_metadata?.provider === 'google' ? 'Вход через Google' : 'Вход по почте'}</p>
      </div>
      {failed && <p className="storage-error" role="alert">Не удалось выйти. Попробуйте ещё раз.</p>}
      <Button raised rounded outline className="button button-secondary" type="button" disabled={pending} onClick={logout}>
        Выйти
      </Button>
    </div>
  );
}

function TabIcon({ name }) {
  const icons = { home: '🏠', workout: '💪', history: '🕘' };
  return <span className="tab-emoji" aria-hidden="true">{icons[name]}</span>;
}

async function login(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

async function loginWithGoogle() {
  const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).href;
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  if (error) throw error;
}

async function logout() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

function oauthFailed() {
  const { search, hash } = window.location;
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  return query.has('code') || query.has('error') || fragment.has('error');
}

export default function App(props) {
  const [profile, setProfile] = useState(null);
  const [sessionReady, setSessionReady] = useState(!supabase);
  const [redirectFailed, setRedirectFailed] = useState(false);

  useEffect(() => {
    if (!supabase || props.initialData !== undefined) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setProfile(session?.user ?? null);
      if (event === 'INITIAL_SESSION') setRedirectFailed(!session && oauthFailed());
      else if (session) setRedirectFailed(false);
      setSessionReady(true);
    });
    return () => subscription.unsubscribe();
  }, [props.initialData]);

  if (props.initialData !== undefined) return <StoryApp {...props} />;

  const profileKey = sessionReady ? profile?.id ?? 'guest' : 'pending';
  return <WorkoutApp key={profileKey} profile={profile} sessionReady={sessionReady}
    initialScreen={redirectFailed && !profile ? 'login' : 'home'}
    loginError={redirectFailed ? 'Не удалось завершить вход через Google. Попробуйте ещё раз.' : null}
    onLogin={supabase ? login : undefined} onGoogle={loginWithGoogle} onLogout={logout} />;
}

function StoryApp({ initialData, initialProfile = null, ...props }) {
  const [profile, setProfile] = useState(initialProfile);
  const snapshots = useRef(new Map([[initialProfile?.id, initialData]]));
  const profileId = profile?.id;

  const [initialScreen, setInitialScreen] = useState(props.initialScreen);

  function switchProfile(next) {
    setInitialScreen('home');
    setProfile(next);
  }

  return <WorkoutApp {...props} initialScreen={initialScreen} key={profileId ?? 'guest'} profile={profile} sessionReady
    initialData={snapshots.current.get(profileId) ?? emptyData}
    saveStoryData={(data) => snapshots.current.set(profileId, data)}
    onLogin={(email) => switchProfile({ id: email, email })}
    onGoogle={() => switchProfile({ id: 'google', email: 'google@example.test', app_metadata: { provider: 'google' } })}
    onLogout={() => switchProfile(null)} />;
}

function WorkoutApp({ profile, sessionReady, initialScreen = 'home', initialData, initialPanelOpen = false,
  loginError, onLogin, onGoogle, onLogout, saveStoryData }) {
  const cloudUserId = initialData === undefined ? profile?.id : undefined;
  const [snapshot, setSnapshot] = useState(() => cloudUserId ? null : { data: initialData ?? loadGuestData() });
  const [screen, setScreen] = useState(initialScreen);
  const [openLatest, setOpenLatest] = useState(false);
  const [exercise, setExercise] = useState(exercises[0]);
  const [reps, setReps] = useState('');
  const [storageError, setStorageError] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const writing = useRef(false);
  const heading = useRef(null);
  const content = useRef(null);

  useEffect(() => {
    if (!cloudUserId) return;
    const controller = new AbortController();
    loadWorkoutSnapshot(cloudUserId, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setSnapshot(loaded);
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [cloudUserId, loadAttempt]);

  useEffect(() => {
    content.current?.scrollTo?.(0, 0);
    if (!initialPanelOpen || screen !== initialScreen) heading.current?.focus({ preventScroll: true });
  }, [screen, initialPanelOpen, initialScreen]);

  function reload() {
    setStorageError(null);
    setLoadError(false);
    setSnapshot(null);
    setOpenLatest(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function updateData(next, action = 'storage') {
    if (writing.current || storageError === 'conflict') return false;
    writing.current = true;
    try {
      if (cloudUserId) {
        setSaving(true);
        const revision = await saveWorkoutSnapshot(cloudUserId, snapshot.revision, next);
        if (revision === null) {
          setStorageError('conflict');
          return false;
        }
        setSnapshot({ data: next, revision });
      } else {
        if (saveStoryData) saveStoryData(next);
        else saveGuestData(next);
        setSnapshot({ data: next });
      }
      setStorageError(null);
      return true;
    } catch {
      setStorageError(action);
      return false;
    } finally {
      writing.current = false;
      setSaving(false);
    }
  }

  const data = snapshot?.data;
  const waiting = !sessionReady || !snapshot;

  async function startWorkout() {
    if (writing.current) return;
    if (!data.active) await updateData({ ...data, active: true });
    setScreen('workout');
  }

  async function addSet(set) {
    if (!await updateData({ ...data, active: true, current: [...data.current, set] }, 'add')) return false;
    setReps('');
    return true;
  }

  async function finishWorkout() {
    if (!data.current.length) return;
    const workout = { completedAt: new Date().toISOString(), sets: data.current };
    if (!await updateData({ active: false, current: [], history: [workout, ...data.history] }, 'finish')) return;
    setReps('');
    setOpenLatest(true);
    setScreen('history');
  }

  const title = { home: 'Setsly', workout: 'Тренировка', history: 'История', login: 'Вход', account: 'Аккаунт' }[screen];

  return (
    <KonstaApp theme="ios" dark={false} className="setsly-app" lang="ru">
      <Page className="app-page">
        <Navbar className="topbar" title={<h1 ref={heading} tabIndex={-1}>{title}</h1>}
          left={screen === 'login' || screen === 'account' ? <Link onClick={() => setScreen('home')} aria-label="Назад на главную">‹ Назад</Link> : undefined}
          right={screen === 'home' && sessionReady ? <Link onClick={() => setScreen(profile ? 'account' : 'login')}>{profile ? 'Аккаунт' : 'Войти'}</Link> : undefined} />
        {screen === 'workout' && !waiting ? (
          <Workout sets={data.current} exercise={exercise} onExerciseChange={setExercise} reps={reps}
            onRepsChange={setReps} onAddSet={addSet}
            onDelete={(index) => updateData({ ...data, current: data.current.filter((_, itemIndex) => itemIndex !== index) })}
            onFinish={finishWorkout} storageError={storageError} saving={saving} onReload={reload} initialPanelOpen={initialPanelOpen} />
        ) : (
          <div className="content-scroll" key={screen} ref={content}>
            <main className="app-shell screen">
              {waiting && ['home', 'workout', 'history'].includes(screen) && (loadError ? (
                <>
                  <p className="storage-error" role="alert">Не удалось загрузить тренировки.</p>
                  <Button raised rounded outline className="button button-secondary" onClick={reload}>Повторить загрузку</Button>
                </>
              ) : <p className="empty-state" role="status">{sessionReady ? 'Загружаем тренировки…' : 'Проверяем сессию…'}</p>)}
              {['storage', 'conflict'].includes(storageError) && (screen === 'home' || screen === 'history') &&
                <StorageError action={storageError} onReload={reload} />}
              {!waiting && screen === 'home' && <Home active={data.active} history={data.history} onStart={startWorkout} saving={saving} />}
              {!waiting && screen === 'history' && <History history={data.history} openLatest={openLatest} />}
              {screen === 'login' && <Login onLogin={onLogin} onGoogle={onGoogle} initialError={loginError} />}
              {screen === 'account' && profile && <Account profile={profile} onLogout={onLogout} />}
            </main>
          </div>
        )}
        {!waiting && ['home', 'workout', 'history'].includes(screen) && (
          <Tabbar labels icons className="main-tabbar" role="navigation" aria-label="Основная навигация">
            <ToolbarPane>
            {[['home', 'Главная'], ['workout', 'Тренировка'], ['history', 'История']].map(([tab, label]) => (
              <TabbarLink key={tab} component="button" type="button" active={screen === tab} label={label} icon={<TabIcon name={tab} />}
                aria-current={screen === tab ? 'page' : undefined} disabled={saving} onClick={() => {
                  if (tab === screen || writing.current) return;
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
