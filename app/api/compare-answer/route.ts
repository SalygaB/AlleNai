import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { userAnswer, correctAnswer, includeExplanation } = await request.json()

    if (!userAnswer || !correctAnswer) {
      return NextResponse.json({ error: "Missing userAnswer or correctAnswer" }, { status: 400 })
    }

    // Always use API for answer comparison
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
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
            content: includeExplanation
              ? "You are an answer comparison system. Compare the user's answer with the correct answer and return a valid JSON object with a 'score' field (0-1) and an 'explanation' field. The score indicates how similar/correct the answer is (0 = completely wrong, 1 = completely correct). The explanation should briefly explain why the answer is incorrect (only provide explanation if score < 0.7). Return ONLY valid JSON."
              : "You are an answer comparison system. Compare the user's answer with the correct answer and return ONLY a valid JSON object with a 'score' field (0-1) indicating how similar/correct the answer is. 0 means completely wrong, 1 means completely correct. Consider synonyms, different phrasings, and partial correctness. Do not include any markdown formatting, code blocks, or explanatory text. Return ONLY the JSON object.",
          },
          {
            role: "user",
            content: includeExplanation
              ? `User's answer: "${userAnswer}"\nCorrect answer: "${correctAnswer}"\n\nReturn a JSON object with 'score' (0-1) and 'explanation' (brief explanation only if score < 0.7, otherwise omit explanation). Example for incorrect: {"score": 0.3, "explanation": "Your answer is incorrect because..."} Example for correct: {"score": 0.9}`
              : `User's answer: "${userAnswer}"\nCorrect answer: "${correctAnswer}"\n\nReturn ONLY a JSON object with a 'score' field between 0 and 1. Example: {"score": 0.8}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 150,
      }),
    })

    if (!response.ok) {
      const errorData = await response.text()
      console.error("OpenAI API error:", errorData)
      let errorMessage = "Failed to compare answers"
      try {
        const errorJson = JSON.parse(errorData)
        errorMessage = errorJson.error?.message || errorMessage
      } catch {
        // Use default error message
      }
      return NextResponse.json({ error: errorMessage, details: errorData }, { status: response.status })
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content

    if (!content) {
      console.error("No content in OpenAI response:", data)
      return NextResponse.json({ error: "No response from OpenAI" }, { status: 500 })
    }

    try {
      // Clean the content - remove markdown code blocks if present
      let cleanedContent = content.trim()
      if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "")
      }
      
      const parsed = JSON.parse(cleanedContent)
      const score = typeof parsed.score === "number" ? Math.max(0, Math.min(1, parsed.score)) : 0.5
      const isCorrect = score >= 0.7
      // Only include explanation for incorrect answers
      const explanation = includeExplanation && !isCorrect && parsed.explanation ? parsed.explanation : undefined

      return NextResponse.json({ score, isCorrect, explanation })
    } catch (parseError) {
      console.error("Failed to parse OpenAI response:", content, parseError)
      // Fallback: try to extract score from text if JSON parsing fails
      const scoreMatch = content.match(/["']?score["']?\s*:\s*([0-9.]+)/i)
      if (scoreMatch) {
        const score = Math.max(0, Math.min(1, parseFloat(scoreMatch[1])))
        const isCorrect = score >= 0.7
        return NextResponse.json({ score, isCorrect })
      }
      // Last resort: return a neutral score if we can't parse anything
      console.warn("Could not parse score from response, using default 0.5")
      return NextResponse.json({ score: 0.5, isCorrect: false })
    }
  } catch (error) {
    console.error("Error comparing answers:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}

