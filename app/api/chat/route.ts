import { NextRequest, NextResponse } from "next/server"
import { recordChatMessage, recordApiUsage } from "@/lib/data-collection"

export async function POST(request: NextRequest) {
  const startTime = Date.now()
  let sessionId: string | undefined
  let statusCode = 200
  let responseData: any = null

  try {
    const body = await request.json()
    const { message, sessionId: providedSessionId } = body
    sessionId = providedSessionId

    if (!message) {
      statusCode = 400
      const errorResponse = { error: "Missing message" }
      responseData = errorResponse

      await recordApiUsage({
        sessionId,
        endpoint: "/api/chat",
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
            content:
              "You are a helpful but slightly sarcastic AI assistant. Keep responses concise and conversational.",
          },
          {
            role: "user",
            content: message,
          },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      }),
    })

    if (!response.ok) {
      let errorMessage = "Failed to get response from OpenAI"
      const errorText = await response.text()
      console.error("OpenAI API error:", errorText)
      try {
        const errorData = JSON.parse(errorText)
        errorMessage = errorData.error?.message || errorData.error || errorMessage
      } catch {
        // If not JSON, use the text as error message
        errorMessage = errorText || errorMessage
      }
      return NextResponse.json({ error: errorMessage }, { status: response.status || 500 })
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content

    if (!content) {
      statusCode = 500
      const errorResponse = { error: "No response from OpenAI" }
      responseData = errorResponse

      await recordApiUsage({
        sessionId,
        endpoint: "/api/chat",
        requestType: "POST",
        requestData: { hasMessage: true },
        responseData: errorResponse,
        statusCode: 500,
        responseTimeMs: Date.now() - startTime,
      }).catch(console.error)

      return NextResponse.json(errorResponse, { status: 500 })
    }

    responseData = { response: content }
    statusCode = 200

    // Record chat message
    if (sessionId) {
      await recordChatMessage({
        sessionId,
        messageText: message,
        responseText: content,
        sender: "user",
      }).catch(console.error)

      await recordChatMessage({
        sessionId,
        messageText: content,
        sender: "ai",
      }).catch(console.error)
    }

    // Track API usage
    await recordApiUsage({
      sessionId,
      endpoint: "/api/chat",
      requestType: "POST",
      requestData: { hasMessage: true },
      responseData: { hasResponse: true, responseLength: content.length },
      statusCode: 200,
      responseTimeMs: Date.now() - startTime,
    }).catch(console.error)

    return NextResponse.json(responseData)
  } catch (error) {
    console.error("Error in chat API:", error)
    const errorMessage = error instanceof Error ? error.message : "Internal server error"
    statusCode = 500
    responseData = { error: errorMessage }

    await recordApiUsage({
      sessionId,
      endpoint: "/api/chat",
      requestType: "POST",
      requestData: {},
      responseData: { error: errorMessage },
      statusCode: 500,
      responseTimeMs: Date.now() - startTime,
    }).catch(console.error)

    return NextResponse.json(responseData, { status: 500 })
  }
}

