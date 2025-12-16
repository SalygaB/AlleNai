export const RUDE_RESPONSES = [
  "that's it?",
  "waste of tokens",
  "too short, try again",
  "say more or don't say anything",
  "that's not worth my time",
  "be more specific",
  "elaborate or leave",
  "that's barely a sentence",
  "put some effort in",
  "try harder next time",
  "that's weak",
  "not enough info",
  "expand on that",
  "too brief",
  "give me more",
]

export function getRandomRudeResponse(): string {
  return RUDE_RESPONSES[Math.floor(Math.random() * RUDE_RESPONSES.length)]
}

