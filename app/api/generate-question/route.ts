import { NextRequest, NextResponse } from "next/server"
import { recordApiUsage } from "@/lib/data-collection"

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  let sessionId: string | undefined
  let statusCode = 200
  let responseData: any = null

  try {
    const body = await request.json()
    const { category, previousQuestions, sessionId: providedSessionId, locationHint } = body
    sessionId = providedSessionId

    if (!category) {
      statusCode = 400
      const errorResponse = { error: "Missing category" }
      responseData = errorResponse

      await recordApiUsage({
        sessionId,
        endpoint: "/api/generate-question",
        requestType: "POST",
        requestData: {},
        responseData: errorResponse,
        statusCode: 400,
        responseTimeMs: Date.now() - startTime,
      }).catch(console.error)

      return NextResponse.json(errorResponse, { status: 400 })
    }

    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    const categoryPrompt = category === "random" 
      ? "any random topic or subject"
      : category.startsWith("custom_")
      ? `the custom category "${category}"`
      : `the category "${category}"`

    const previousQuestionsText = previousQuestions && previousQuestions.length > 0
      ? `\n\nPrevious questions asked (avoid repeating these):\n${previousQuestions.map((q: string, i: number) => `${i + 1}. ${q}`).join("\n")}`
      : ""

    // Special handling for geoguesser and math categories
    let systemPrompt = "You are a quiz question generator. Generate educational quiz questions with clear, specific answers. Return ONLY a valid JSON object with 'question', 'correctAnswer', and 'difficulty' (1-5) fields. Do not include any markdown formatting, code blocks, or explanatory text."
    let userPrompt = `Generate a quiz question for ${categoryPrompt}. The question should be educational and have a clear, specific answer. Return a JSON object with:
- "question": the question text
- "correctAnswer": the correct answer (be specific and concise)
- "difficulty": a number between 1-5 (1=easiest, 5=hardest)${previousQuestionsText}

Example format: {"question": "What is the capital of France?", "correctAnswer": "Paris", "difficulty": 2}`

    if (category === "geoguesser") {
      systemPrompt = "You are a creative geoguesser quiz question generator. Generate fun, creative, and engaging geography questions that test location knowledge. Use creative descriptions, landmarks, cultural references, or interesting facts. Return ONLY a valid JSON object with 'question', 'correctAnswer', and 'difficulty' (1-5) fields."
      const locationContext = locationHint ? `\n\nFocus on ${locationHint}. Generate a trivia question about this specific location or region.` : ""
      userPrompt = `Generate a creative geoguesser quiz question. Be imaginative! Use landmarks, cultural references, stereotypes (playfully), interesting facts, or creative descriptions. The question should be fun and engaging while testing geography knowledge.${locationContext} Return a JSON object with:
- "question": the creative question text
- "correctAnswer": the correct answer (be specific and concise)
- "difficulty": a number between 1-5 (1=easiest, 5=hardest)${previousQuestionsText}

Example format: {"question": "This city is known for its canals, gondolas, and sinking buildings. What city am I describing?", "correctAnswer": "Venice", "difficulty": 2}`
    } else if (category === "math") {
      systemPrompt = "You are a math quiz question generator. Generate math questions that can be visualized with graphs, charts, or diagrams. When appropriate, mention that a graph or visual aid would be helpful. Return ONLY a valid JSON object with 'question', 'correctAnswer', 'difficulty' (1-5), and optionally 'requiresGraph' (boolean) fields."
      userPrompt = `Generate a math quiz question. For questions involving functions, equations, or data analysis, mention that a graph or visual aid would be helpful. Return a JSON object with:
- "question": the question text (mention graphs/charts when relevant, e.g., "Looking at the graph of f(x) = x^2...")
- "correctAnswer": the correct answer (be specific and concise)
- "difficulty": a number between 1-5 (1=easiest, 5=hardest)
- "requiresGraph": true if the question benefits from a graph/chart/diagram${previousQuestionsText}

Example format: {"question": "Looking at the graph of y = 2x + 3, what is the y-intercept?", "correctAnswer": "3", "difficulty": 2, "requiresGraph": true}`
    }

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: systemPrompt,
          },
          {
            role: "user",
            content: userPrompt,
          },
        ],
        temperature: 0.7,
        max_tokens: 300,
      }),
    })

    if (!response.ok) {
      let errorMessage = "Failed to generate question"
      const errorText = await response.text()
      console.error("OpenAI API error:", errorText)
      try {
        const errorData = JSON.parse(errorText)
        errorMessage = errorData.error?.message || errorData.error || errorMessage
      } catch {
        errorMessage = errorText || errorMessage
      }
      return NextResponse.json({ error: errorMessage }, { status: response.status || 500 })
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content

    if (!content) {
      return NextResponse.json({ error: "No response from OpenAI" }, { status: 500 })
    }

    try {
      let cleanedContent = content.trim()
      if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "")
      }
      
      const parsed = JSON.parse(cleanedContent)
      
      if (!parsed.question || !parsed.correctAnswer) {
        return NextResponse.json({ error: "Invalid question format from AI" }, { status: 500 })
      }

      const question = {
        question: parsed.question,
        correctAnswer: parsed.correctAnswer,
        difficulty: typeof parsed.difficulty === "number" 
          ? Math.max(1, Math.min(5, parsed.difficulty)) 
          : 3,
        requiresGraph: parsed.requiresGraph === true,
      }

      responseData = question
      statusCode = 200

      // Track API usage
      await recordApiUsage({
        sessionId,
        endpoint: "/api/generate-question",
        requestType: "POST",
        requestData: { category, hasPreviousQuestions: !!(previousQuestions && previousQuestions.length > 0) },
        responseData: { hasQuestion: true, difficulty: question.difficulty },
        statusCode: 200,
        responseTimeMs: Date.now() - startTime,
      }).catch(console.error)

      return NextResponse.json(question)
    } catch (parseError) {
      console.error("Failed to parse OpenAI response:", content, parseError)
      return NextResponse.json({ error: "Failed to parse question from AI response" }, { status: 500 })
    }
  } catch (error) {
    console.error("Error generating question:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error"
    statusCode = 500
    responseData = { error: errorMessage }

    await recordApiUsage({
      sessionId,
      endpoint: "/api/generate-question",
      requestType: "POST",
      requestData: {},
      responseData: { error: errorMessage },
      statusCode: 500,
      responseTimeMs: Date.now() - startTime,
    }).catch(console.error)

    return NextResponse.json(responseData, { status: 500 })
  }
}

