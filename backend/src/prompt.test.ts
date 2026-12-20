import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildPrompt } from './prompt'
import { GenerateRequestSchema } from './schemas'

const baseRequest = {
  storyTitle: 'Create a profile',
  acceptanceCriteria: 'A user can save a profile.'
}

test('summary is optional in the generation request', () => {
  assert.equal(GenerateRequestSchema.safeParse(baseRequest).success, true)
  assert.equal(
    GenerateRequestSchema.safeParse({ ...baseRequest, summary: 'Profile creation' }).success,
    true
  )
})

test('buildPrompt includes a populated summary section', () => {
  const prompt = buildPrompt({ ...baseRequest, summary: 'Profile creation' })

  assert.match(prompt, /Summary:\nProfile creation/)
  assert.match(prompt, /Acceptance Criteria:\nA user can save a profile\./)
})

test('buildPrompt omits empty or whitespace-only summaries', () => {
  for (const summary of ['', '   \n\t']) {
    const prompt = buildPrompt({ ...baseRequest, summary })
    assert.doesNotMatch(prompt, /Summary:/)
  }
})
