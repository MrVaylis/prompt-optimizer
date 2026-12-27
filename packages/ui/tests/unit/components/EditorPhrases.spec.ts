import { expect, it } from 'vitest'
import { Compartment, EditorState } from '@codemirror/state'
import { history, undo } from '@codemirror/commands'
import { editorPhrases } from '../../../src/i18n/editor-phrases'

it('localizes search, replacement, accessibility and placeholders for all UI languages', () => {
  const russian = editorPhrases('ru-RU')
  expect(russian.Find).toBe('Найти')
  expect(russian['replace all']).toBe('Заменить все')
  expect(editorPhrases('en-US')).toEqual(russian)
  for (const locale of ['ru-RU', 'zh-CN', 'zh-TW']) {
    const phrases = editorPhrases(locale)
    expect(Object.keys(phrases).sort()).toEqual(Object.keys(russian).sort())
    expect(phrases['replaced $ matches']).toContain('$')
    expect(phrases['replaced match on line $']).toContain('$')
  }
})

it('changes editor phrases without clearing its current edit history', () => {
  const phrases = new Compartment()
  let state = EditorState.create({
    doc: 'old',
    extensions: [history(), phrases.of(EditorState.phrases.of(editorPhrases('ru-RU')))],
  })
  state = state.update({ changes: { from: 0, to: 3, insert: 'new' } }).state
  state = state.update({ effects: phrases.reconfigure(EditorState.phrases.of(editorPhrases('zh-TW'))) }).state
  expect(state.phrase('replace all')).toBe('全部取代')
  expect(
    undo({
      state,
      dispatch: (tr) => {
        state = tr.state
      },
    }),
  ).toBe(true)
  expect(state.doc.toString()).toBe('old')
})
