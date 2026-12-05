// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { BehaviorSubject } from 'rxjs'
import { FindReplaceState, type IFindReplaceService } from '@univerjs/find-replace'
import { expect, it, vi } from 'vitest'
import { FindReplacePanel } from '../src/renderer/FindReplacePanel'

it('prefills the selected cell display text when opening find', async () => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  const state = new FindReplaceState()
  state.changeState({ revealed: true })
  const service = {
    state$: state.state$,
    stateUpdates$: state.stateUpdates$,
    revealed: true,
    replaceRevealed: false,
    currentMatch$: new BehaviorSubject(null),
    replaceables$: new BehaviorSubject([]),
    changeInputtingFindString: (value: string) => state.changeState({ inputtingFindString: value }),
    changeFindString: (value: string) => state.changeState({ findString: value }),
  } as unknown as IFindReplaceService
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      createElement(FindReplacePanel, {
        service,
        getSelectedFindText: () => '2026년 11월 18일',
        prepareReplace: async () => true,
        getWorkbook: () => null,
        onJumpTo: () => {},
        onClose: () => {},
        registerContainer: () => () => {},
      }),
    )
  })
  const input = host.querySelector<HTMLInputElement>('#fr-find-input')!
  expect(input.value).toBe('2026년 11월 18일')
  expect(input.selectionStart).toBe(0)
  expect(input.selectionEnd).toBe(input.value.length)
  await act(async () => root.unmount())
  host.remove()
})

it('keeps replacement text when Univer emits snapshots without it', async () => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  localStorage.setItem('genoffice.sheets.findHistory', JSON.stringify(['earlier search']))
  localStorage.setItem('genoffice.sheets.replaceHistory', JSON.stringify(['earlier replacement']))
  const state = new FindReplaceState()
  state.changeState({ revealed: true, replaceRevealed: true })
  const service = {
    state$: state.state$,
    stateUpdates$: state.stateUpdates$,
    revealed: true,
    replaceRevealed: true,
    currentMatch$: new BehaviorSubject(null),
    replaceables$: new BehaviorSubject([]),
    changeReplaceString: (value: string) => state.changeState({ replaceString: value }),
  } as unknown as IFindReplaceService
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      createElement(FindReplacePanel, {
        service,
        getSelectedFindText: () => null,
        prepareReplace: async () => true,
        getWorkbook: () => null,
        onJumpTo: () => {},
        onClose: () => {},
        registerContainer: () => () => {},
      }),
    )
  })
  const input = host.querySelector('#fr-replace-input') as HTMLInputElement
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      'replacement',
    )
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(input.value).toBe('replacement')
  expect(state.replaceString).toBe('replacement')
  await act(async () => state.changeState({ matchesCount: 1 }))
  expect(input.value).toBe('replacement')
  expect(host.querySelector('datalist')).toBeNull()
  await act(async () => {
    input.select()
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(paste, 'clipboardData', {
      value: {
        getData: (type: string) =>
          type === 'text/plain'
            ? '\tnew date\t'
            : '<table><tr><td colspan="3">new date</td></tr></table>',
      },
    })
    input.dispatchEvent(paste)
  })
  expect(input.value).toBe('new date')
  expect(state.replaceString).toBe('new date')
  const history = host.querySelector<HTMLSelectElement>('.fr-field:nth-child(2) select')!
  await act(async () => {
    history.value = 'earlier replacement'
    history.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect(input.value).toBe('earlier replacement')
  await act(async () => root.unmount())
  host.remove()
  localStorage.clear()
})

it('prepares every matched sheet before replacing across the workbook', async () => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  const state = new FindReplaceState()
  state.changeState({
    revealed: true,
    replaceRevealed: true,
    findString: 'old',
    inputtingFindString: 'old',
    matchesCount: 2,
  })
  const matches = ['sheet-1', 'sheet-2'].map((subUnitId) => ({
    unitId: 'book',
    range: { subUnitId },
    replaceable: true,
  }))
  let finishPreparation!: (value: boolean) => void
  const prepareReplace = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        finishPreparation = resolve
      }),
  )
  const replaceAll = vi.fn().mockResolvedValue({ success: 2, failure: 0 })
  const service = {
    state$: state.state$,
    stateUpdates$: state.stateUpdates$,
    revealed: true,
    replaceRevealed: true,
    currentMatch$: new BehaviorSubject(matches[0]),
    replaceables$: new BehaviorSubject(matches),
    _model: { _matches: matches },
    replaceAll,
  } as unknown as IFindReplaceService
  const workbook = { getUnitId: () => 'book' }
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => {
    root.render(
      createElement(FindReplacePanel, {
        service,
        getSelectedFindText: () => null,
        prepareReplace,
        getWorkbook: () => workbook as never,
        onJumpTo: () => {},
        onClose: () => {},
        registerContainer: () => () => {},
      }),
    )
  })
  const button = host.querySelectorAll<HTMLButtonElement>('.fr-actions button')[4]!
  await act(async () => button.click())
  expect(prepareReplace).toHaveBeenCalledWith(['sheet-1', 'sheet-2'])
  expect(replaceAll).not.toHaveBeenCalled()
  expect(button.disabled).toBe(true)
  await act(async () => finishPreparation(true))
  expect(replaceAll).toHaveBeenCalledOnce()
  await act(async () => button.click())
  await act(async () => finishPreparation(false))
  expect(replaceAll).toHaveBeenCalledOnce()
  await act(async () => root.unmount())
  host.remove()
})
