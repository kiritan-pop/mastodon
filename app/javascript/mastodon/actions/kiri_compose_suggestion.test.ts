import { fromJS } from 'immutable';

import { composeReducer } from '../reducers/compose';

import { changeCompose, selectComposeSuggestion } from './compose';

function select(text: string, token: string) {
  const state = fromJS({ accounts: { '1': { acct: 'bob@example.com' } } });
  let compose = composeReducer(undefined, changeCompose(text));
  const dispatch = (action: { type: string }) => {
    compose = composeReducer(compose, action);
  };

  // The position is the one behind the first character of the token.
  selectComposeSuggestion(
    text.indexOf(token) + 1,
    token,
    { type: 'account', id: '1' },
    ['text'],
  )(dispatch, () => state);

  return compose.get('text') as string;
}

describe('selectComposeSuggestion', () => {
  test.for([
    [
      'profile emoji before a line break',
      'x :@bo\nnext',
      ':@bo',
      'x :@bob@example.com: \nnext',
    ],
    [
      'profile emoji before a space',
      'x :@bo next',
      ':@bo',
      'x :@bob@example.com:  next',
    ],
    ['profile emoji at the start', ':@bo', ':@bo', ':@bob@example.com: '],
    [
      'mentions before a line break',
      'x @bo\nnext',
      '@bo',
      'x @bob@example.com \nnext',
    ],
  ] as const)('keeps the text around %s', ([, text, token, expected]) => {
    expect(select(text, token)).toBe(expected);
  });
});
