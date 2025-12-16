const GREETINGS = [
  "hi",
  "hello",
  "hey",
  "hey there",
  "hi there",
  "hello there",
  "greetings",
  "good morning",
  "good afternoon",
  "good evening",
  "howdy",
  "sup",
  "what's up",
  "whats up",
  "yo",
  "hola",
  "bonjour",
  "guten tag",
  "ciao",
  "namaste",
]

export function isGreeting(message: string): boolean {
  const normalized = message.toLowerCase().trim()
  return GREETINGS.some((greeting) => normalized.startsWith(greeting))
}

