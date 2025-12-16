import { Question, QuestionsByCategory, CATEGORIES } from "./questions"

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ""
  let inQuotes = false
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    
    if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim())
      current = ""
    } else {
      current += char
    }
  }
  
  result.push(current.trim())
  return result
}

// Load questions from database via API
export async function loadQuestionsFromCSV(): Promise<QuestionsByCategory> {
  try {
    // Try to load from database first
    const response = await fetch("/api/questions")
    if (response.ok) {
      const data = await response.json()
      if (data.questions && Object.keys(data.questions).length > 0) {
        return data.questions
      }
    }
    
    // Fallback to CSV if database is not available
    const csvResponse = await fetch("/questions.csv")
    if (!csvResponse.ok) {
      throw new Error("Failed to load questions.csv")
    }
    
    const csvText = await csvResponse.text()
    const lines = csvText.split("\n").filter(line => line.trim())
    
    const questionsByCategory: QuestionsByCategory = {}
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      
      // Skip header line
      if (i === 0 && line.toLowerCase().startsWith("category")) {
        continue
      }
      
      const parts = parseCSVLine(line)
      if (parts.length < 5) continue
      
      const [category, orderStr, difficultyStr, question, correctAnswer, hint] = parts
      
      if (!category || !question || !correctAnswer) continue
      
      const order = parseInt(orderStr) || 0
      const difficulty = parseInt(difficultyStr) || 1
      
      if (!questionsByCategory[category]) {
        questionsByCategory[category] = []
      }
      
      // Scale difficulty from 1-15 to 1-5 (3x easier)
      const scaledDifficulty = Math.max(1, Math.min(5, Math.ceil(difficulty / 3)))
      
      questionsByCategory[category].push({
        question,
        correctAnswer,
        difficulty: scaledDifficulty,
        hint: hint && hint.length > 0 ? hint : undefined,
        order,
      })
    }
    
    // Sort by order within each category
    for (const category in questionsByCategory) {
      questionsByCategory[category].sort((a, b) => (a.order || 0) - (b.order || 0))
    }
    
    // Ensure all registered categories exist (fill missing ones with empty arrays)
    const result: QuestionsByCategory = {}
    for (const category of CATEGORIES) {
      result[category.id] = questionsByCategory[category.id] || []
    }
    
    // Also include any categories from CSV that aren't in the registry (dynamic expansion)
    for (const category in questionsByCategory) {
      if (!result[category]) {
        result[category] = questionsByCategory[category]
      }
    }
    
    return result
  } catch (error) {
    console.error("Error loading questions:", error)
    // Return empty object on error - fallback to hardcoded questions
    return {} as QuestionsByCategory
  }
}

