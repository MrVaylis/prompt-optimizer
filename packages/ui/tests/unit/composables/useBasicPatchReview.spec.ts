import { describe, expect, it } from 'vitest'
import type { PatchOperation } from '@prompt-optimizer/core'
import { remainingCompatible } from '../../../src/composables/prompt/useBasicPatchReview'
const patch = (oldText: string, newText: string, occurrence?: number): PatchOperation =>
  ({ oldText, newText, occurrence, op: 'replace', instruction: 'fix' })
describe('diagnostic replacements after an edit', () => {
  it('retains only unreplaced, exact nonoverlapping ranges and never retargets a repeated occurrence', () => {
    const applied = patch('one', 'long replacement'), second = patch('two', 'next'), before = patch('zero', 'start')
    expect(remainingCompatible('zero one two', applied, [applied, second, before, patch('one two', 'wrong')]))
      .toEqual([second, before])
    expect(remainingCompatible('a a', patch('a', 'b', 1), [patch('a', 'c', 1), patch('a', 'd', 2)]))
      .toEqual([])
  })
})
