import express from 'express'
import { GroqClient } from '../llm/groqClient'
import { GenerateRequestSchema, GenerateResponseSchema, GenerateResponse } from '../schemas'
import { SYSTEM_PROMPT, buildPrompt } from '../prompt'

export function createGenerateRouter(
  groqClientFactory: () => Pick<GroqClient, 'generateTests'> = () => new GroqClient()
) {
  const router = express.Router()

  router.post('/', async (req: express.Request, res: express.Response): Promise<void> => {
    try {
      const validationResult = GenerateRequestSchema.safeParse(req.body)

      if (!validationResult.success) {
        res.status(400).json({
          error: `Validation error: ${validationResult.error.message}`
        })
        return
      }

      const request = validationResult.data
      const userPrompt = buildPrompt(request)
      const groqClient = groqClientFactory()

      try {
        const groqResponse = await groqClient.generateTests(SYSTEM_PROMPT, userPrompt)

        let parsedResponse: GenerateResponse
        try {
          parsedResponse = JSON.parse(groqResponse.content)
        } catch {
          res.status(502).json({
            error: 'LLM returned invalid JSON format'
          })
          return
        }

        const responseValidation = GenerateResponseSchema.safeParse(parsedResponse)
        if (!responseValidation.success) {
          res.status(502).json({
            error: 'LLM response does not match expected schema'
          })
          return
        }

        res.json({
          ...responseValidation.data,
          model: groqResponse.model,
          promptTokens: groqResponse.promptTokens,
          completionTokens: groqResponse.completionTokens
        })
      } catch (llmError) {
        console.error('LLM error:', llmError)
        res.status(502).json({
          error: 'Failed to generate tests from LLM service'
        })
      }
    } catch (error) {
      console.error('Error in generate route:', error)
      res.status(500).json({
        error: 'Internal server error'
      })
    }
  })

  return router
}

export const generateRouter = createGenerateRouter()