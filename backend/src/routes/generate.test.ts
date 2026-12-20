import assert from 'node:assert/strict'
import express from 'express'
import { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { createGenerateRouter } from './generate'

const validLlmResponse = JSON.stringify({
  cases: [],
  promptTokens: 1,
  completionTokens: 1
})

async function withGenerationEndpoint(
  run: (url: string, prompts: string[]) => Promise<void>
): Promise<void> {
  const prompts: string[] = []
  const app = express()
  app.use(express.json())
  app.use('/generate-tests', createGenerateRouter(() => ({
    generateTests: async (_systemPrompt, userPrompt) => {
      prompts.push(userPrompt)
      return {
        content: validLlmResponse,
        model: 'test-model',
        promptTokens: 1,
        completionTokens: 1
      }
    }
  })))

  const server = app.listen(0)
  await new Promise<void>(resolve => server.once('listening', resolve))
  const { port } = server.address() as AddressInfo

  try {
    await run(`http://127.0.0.1:${port}/generate-tests`, prompts)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve())
    })
  }
}

test('POST accepts the existing request shape without summary', async () => {
  await withGenerationEndpoint(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyTitle: 'Create a profile',
        acceptanceCriteria: 'A user can save a profile.'
      })
    })

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), {
      cases: [],
      model: 'test-model',
      promptTokens: 1,
      completionTokens: 1
    })
    assert.equal(prompts.length, 1)
    assert.doesNotMatch(prompts[0], /Summary:/)
    assert.match(prompts[0], /Acceptance Criteria:\nA user can save a profile\./)
  })
})

test('POST includes summary in the generated prompt when provided', async () => {
  await withGenerationEndpoint(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyTitle: 'Create a profile',
        summary: 'Profile creation',
        acceptanceCriteria: 'A user can save a profile.'
      })
    })

    assert.equal(response.status, 200)
    assert.equal(prompts.length, 1)
    assert.match(prompts[0], /Summary:\nProfile creation/)
  })
})

test('POST still rejects missing required fields', async () => {
  await withGenerationEndpoint(async (url, prompts) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storyTitle: 'Create a profile' })
    })

    assert.equal(response.status, 400)
    assert.equal(prompts.length, 0)
  })
})
