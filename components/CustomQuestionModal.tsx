"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { X, Plus, Trash2 } from "lucide-react"
import { Category, Question, CATEGORY_NAMES } from "@/lib/questions"

interface CustomQuestionModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (questions: Record<Category, Question[]>) => void
  existingQuestions: Record<Category, Question[]>
}

interface QuestionForm {
  category: Category
  question: string
  correctAnswer: string
  difficulty: number
  hint: string
}

export function CustomQuestionModal({ isOpen, onClose, onSave, existingQuestions }: CustomQuestionModalProps) {
  const [formData, setFormData] = useState<QuestionForm>({
    category: "water",
    question: "",
    correctAnswer: "",
    difficulty: 1,
    hint: "",
  })
  const [questions, setQuestions] = useState<Question[]>([])

  useEffect(() => {
    if (!isOpen) {
      // Reset form when modal is closed
      setQuestions([])
      setFormData({
        category: "water",
        question: "",
        correctAnswer: "",
        difficulty: 1,
        hint: "",
      })
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleAddQuestion = () => {
    if (!formData.question.trim() || !formData.correctAnswer.trim()) {
      return
    }

    const newQuestion: Question = {
      question: formData.question.trim(),
      correctAnswer: formData.correctAnswer.trim(),
      difficulty: Math.max(1, Math.min(15, formData.difficulty)),
      hint: formData.hint.trim() || undefined,
      order: questions.length,
    }

    setQuestions([...questions, newQuestion])
    setFormData({
      ...formData,
      question: "",
      correctAnswer: "",
      hint: "",
    })
  }

  const handleRemoveQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index))
  }

  const handleSave = () => {
    if (questions.length === 0) {
      return
    }

    const updatedQuestions = { ...existingQuestions }
    updatedQuestions[formData.category] = [
      ...(existingQuestions[formData.category] || []),
      ...questions,
    ]

    onSave(updatedQuestions)
    setQuestions([])
    setFormData({
      category: "water",
      question: "",
      correctAnswer: "",
      difficulty: 1,
      hint: "",
    })
    onClose()
  }

  const handleCategoryChange = (category: Category) => {
    setFormData({ ...formData, category })
    setQuestions([])
  }

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
      <Card className="max-w-4xl w-full bg-zinc-950 border-zinc-800 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-zinc-100">Add Custom Questions</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-zinc-400 hover:text-zinc-100">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">Category</label>
            <select
              value={formData.category}
              onChange={(e) => handleCategoryChange(e.target.value as Category)}
              className="w-full bg-zinc-900 border border-zinc-700 text-zinc-100 px-3 py-2 rounded-lg"
            >
              {(Object.keys(CATEGORY_NAMES) as Category[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_NAMES[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Question <span className="text-red-400">*</span>
            </label>
            <Input
              value={formData.question}
              onChange={(e) => setFormData({ ...formData, question: e.target.value })}
              placeholder="Enter the question..."
              className="bg-zinc-900 border-zinc-700 text-zinc-100"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) {
                  e.preventDefault()
                  handleAddQuestion()
                }
              }}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Correct Answer <span className="text-red-400">*</span>
            </label>
            <Input
              value={formData.correctAnswer}
              onChange={(e) => setFormData({ ...formData, correctAnswer: e.target.value })}
              placeholder="Enter the correct answer..."
              className="bg-zinc-900 border-zinc-700 text-zinc-100"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) {
                  e.preventDefault()
                  handleAddQuestion()
                }
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">Difficulty (1-15)</label>
              <Input
                type="number"
                min="1"
                max="15"
                value={formData.difficulty}
                onChange={(e) => setFormData({ ...formData, difficulty: parseInt(e.target.value) || 1 })}
                className="bg-zinc-900 border-zinc-700 text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-2">Hint (optional)</label>
              <Input
                value={formData.hint}
                onChange={(e) => setFormData({ ...formData, hint: e.target.value })}
                placeholder="Optional hint..."
                className="bg-zinc-900 border-zinc-700 text-zinc-100"
              />
            </div>
          </div>

          <Button
            onClick={handleAddQuestion}
            disabled={!formData.question.trim() || !formData.correctAnswer.trim()}
            className="w-full bg-purple-600 hover:bg-purple-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Question to List (Ctrl+Enter)
          </Button>

          {questions.length > 0 && (
            <div className="mt-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold text-zinc-300">
                  Questions to Add ({questions.length})
                </h3>
                <Button
                  onClick={() => setQuestions([])}
                  variant="outline"
                  size="sm"
                  className="bg-zinc-800 border-zinc-600 text-zinc-300 hover:bg-zinc-700"
                >
                  Clear All
                </Button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {questions.map((q, index) => (
                  <div
                    key={index}
                    className="bg-zinc-900 p-4 rounded-lg border border-zinc-700 flex justify-between items-start"
                  >
                    <div className="flex-1">
                      <div className="text-sm font-medium text-zinc-200 mb-1">{q.question}</div>
                      <div className="text-xs text-zinc-400">Answer: {q.correctAnswer}</div>
                      {q.hint && (
                        <div className="text-xs text-zinc-500 mt-1">Hint: {q.hint}</div>
                      )}
                      <div className="text-xs text-zinc-500 mt-1">Difficulty: {q.difficulty}/15</div>
                    </div>
                    <Button
                      onClick={() => handleRemoveQuestion(index)}
                      variant="ghost"
                      size="icon"
                      className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-zinc-700">
            <Button
              onClick={handleSave}
              disabled={questions.length === 0}
              className="flex-1 bg-green-600 hover:bg-green-700"
            >
              Save {questions.length > 0 ? `${questions.length} Question${questions.length > 1 ? "s" : ""}` : ""}
            </Button>
            <Button
              onClick={onClose}
              variant="outline"
              className="bg-zinc-800 border-zinc-600 text-zinc-300 hover:bg-zinc-700"
            >
              Cancel
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}

