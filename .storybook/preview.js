import React from 'react';
import setslyStyles from '../src/styles.css?inline';

export default {
  globalTypes: {
    appearance: {
      name: 'Оформление',
      toolbar: {
        icon: 'paintbrush',
        items: [
          { value: 'setsly', title: 'Setsly' },
          { value: 'ios', title: 'Ionic iOS' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { appearance: 'setsly' },
  decorators: [(Story, { globals }) => React.createElement(
    React.Fragment,
    null,
    globals.appearance === 'setsly' && React.createElement('style', null, setslyStyles),
    React.createElement(Story),
  )],
  parameters: {
    layout: 'fullscreen',
  },
};
