import React from 'react';
import App from './App.jsx';

const emptyData = { active: false, current: [], history: [] };
const sets = [
  { exercise: 'Подтягивания', reps: 8 },
  { exercise: 'Отжимания', reps: 12 },
  { exercise: 'Подтягивания', reps: 6 },
];

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString();
}

const history = [
  { completedAt: daysAgo(1), sets },
  { completedAt: daysAgo(4), sets: [{ exercise: 'Приседания', reps: 15 }] },
];

export default {
  title: 'Setsly',
  component: App,
  args: { initialData: emptyData },
  render: (args, { id }) => <App key={id} {...args} />,
  parameters: {
    controls: { disable: true },
  },
};

export const FirstStart = {
  name: 'Главная · первый запуск',
};

export const ResumeWorkout = {
  name: 'Главная · активная тренировка',
  args: { initialData: { active: true, current: sets, history } },
};

export const OlderWorkouts = {
  name: 'Главная · тренировки старше недели',
  args: { initialData: { ...emptyData, history: [{ completedAt: daysAgo(8), sets }] } },
};

export const EmptyWorkout = {
  name: 'Тренировка · пустой журнал',
  args: {
    initialScreen: 'workout',
    initialData: { ...emptyData, active: true },
  },
};

export const WorkoutWithSets = {
  name: 'Тренировка · список и удаление подхода',
  args: {
    initialScreen: 'workout',
    initialData: { active: true, current: sets, history },
  },
};

export const NewSetSheet = {
  name: 'Тренировка · панель нового подхода',
  args: { ...EmptyWorkout.args, initialPanelOpen: true },
};

export const EmptyHistory = {
  name: 'История · пустой список',
  args: { initialScreen: 'history' },
};

export const WorkoutHistory = {
  name: 'История · скруглённый список тренировок',
  args: {
    initialScreen: 'history',
    initialData: { ...emptyData, history },
  },
};

export const LoginScreen = {
  name: 'Вход · тестовая форма',
  args: { initialScreen: 'login' },
};

export const AccountScreen = {
  name: 'Аккаунт · тестовый профиль',
  args: {
    initialScreen: 'account',
    initialProfile: { id: 'alex', email: 'alex@example.test', method: 'Тестовый вход по почте' },
  },
};
