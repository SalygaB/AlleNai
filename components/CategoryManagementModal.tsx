"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { X, Plus, Trash2, Edit2, Check, X as XIcon } from "lucide-react"
import { CategoryConfig, QuestionsByCategory } from "@/lib/questions"

interface CategoryManagementModalProps {
  isOpen: boolean
  onClose: () => void
  categories: CategoryConfig[]
  activeCategories: Set<string>
  onToggleCategory: (categoryId: string) => void
  onUpdateCategory: (categoryId: string, updates: Partial<CategoryConfig>) => void
  onAddCategory: (category: CategoryConfig) => void
  onDeleteCategory: (categoryId: string) => void
  loadedQuestions: QuestionsByCategory
  customCategories: Record<string, any[]>
}

export function CategoryManagementModal({
  isOpen,
  onClose,
  categories,
  activeCategories,
  onToggleCategory,
  onUpdateCategory,
  onAddCategory,
  onDeleteCategory,
  loadedQuestions,
  customCategories,
}: CategoryManagementModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState("")
  const [editDescription, setEditDescription] = useState("")
  const [newCategoryId, setNewCategoryId] = useState("")
  const [newCategoryName, setNewCategoryName] = useState("")
  const [newCategoryDescription, setNewCategoryDescription] = useState("")
  const [selectAll, setSelectAll] = useState(false)

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null)
      setEditName("")
      setEditDescription("")
      setNewCategoryId("")
      setNewCategoryName("")
      setNewCategoryDescription("")
    }
  }, [isOpen])

  const allCategories: (CategoryConfig & { isCustom?: boolean })[] = [
    ...categories,
    ...Object.keys(customCategories).map(id => ({
      id,
      name: id.startsWith("custom_") ? id.replace("custom_", "").replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()) : id,
      description: undefined,
      isCustom: true,
    })),
  ]

  useEffect(() => {
    setSelectAll(allCategories.length > 0 && allCategories.every(cat => activeCategories.has(cat.id)))
  }, [allCategories, activeCategories])

  if (!isOpen) return null

  const handleStartEdit = (category: CategoryConfig) => {
    setEditingId(category.id)
    setEditName(category.name)
    setEditDescription(category.description || "")
  }

  const handleSaveEdit = () => {
    if (editingId && editName.trim()) {
      onUpdateCategory(editingId, {
        name: editName.trim(),
        description: editDescription.trim() || undefined,
      })
      setEditingId(null)
      setEditName("")
      setEditDescription("")
    }
  }

  const handleCancelEdit = () => {
    setEditingId(null)
    setEditName("")
    setEditDescription("")
  }

  const handleAddCategory = () => {
    if (newCategoryId.trim() && newCategoryName.trim()) {
      onAddCategory({
        id: newCategoryId.trim(),
        name: newCategoryName.trim(),
        description: newCategoryDescription.trim() || undefined,
      })
      setNewCategoryId("")
      setNewCategoryName("")
      setNewCategoryDescription("")
    }
  }

  const handleSelectAll = () => {
    const newSelectAll = !selectAll
    allCategories.forEach(cat => {
      if (newSelectAll && !activeCategories.has(cat.id)) {
        onToggleCategory(cat.id)
      } else if (!newSelectAll && activeCategories.has(cat.id)) {
        onToggleCategory(cat.id)
      }
    })
  }

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur flex items-center justify-center z-50 p-4">
      <Card className="max-w-5xl w-full bg-zinc-950 border-zinc-800 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-zinc-100">Category Management</h2>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-zinc-400 hover:text-zinc-100">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-6">
          {/* Add New Category */}
          <div className="bg-zinc-900/50 p-4 rounded-lg border border-zinc-700">
            <h3 className="text-lg font-semibold text-zinc-300 mb-4">Add New Category</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Category ID <span className="text-red-400">*</span>
                </label>
                <Input
                  value={newCategoryId}
                  onChange={(e) => setNewCategoryId(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
                  placeholder="e.g., science"
                  className="bg-zinc-800 border-zinc-700 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">
                  Category Name <span className="text-red-400">*</span>
                </label>
                <Input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="e.g., Science"
                  className="bg-zinc-800 border-zinc-700 text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">Description</label>
                <Input
                  value={newCategoryDescription}
                  onChange={(e) => setNewCategoryDescription(e.target.value)}
                  placeholder="Optional description"
                  className="bg-zinc-800 border-zinc-700 text-zinc-100"
                />
              </div>
            </div>
            <Button
              onClick={handleAddCategory}
              disabled={!newCategoryId.trim() || !newCategoryName.trim()}
              className="mt-4 bg-green-600 hover:bg-green-700"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add Category
            </Button>
          </div>

          {/* Category List */}
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-zinc-300">
                All Categories ({allCategories.length})
              </h3>
              <div className="flex gap-2">
                <Button
                  onClick={handleSelectAll}
                  variant="outline"
                  size="sm"
                  className="bg-zinc-800 border-zinc-600 text-zinc-300 hover:bg-zinc-700"
                >
                  {selectAll ? "Deselect All" : "Select All"}
                </Button>
              </div>
            </div>

            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {allCategories.map((category) => {
                const isActive = activeCategories.has(category.id)
                const isEditing = editingId === category.id
                const questionCount = (loadedQuestions[category.id]?.length || 0) + 
                                     ((customCategories[category.id] as any[])?.length || 0)
                const isCustom = (category as any).isCustom

                return (
                  <div
                    key={category.id}
                    className={`bg-zinc-900 p-4 rounded-lg border ${
                      isActive ? "border-green-500/50 bg-green-900/10" : "border-zinc-700"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Active Checkbox */}
                      <div className="flex items-center pt-1">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => onToggleCategory(category.id)}
                          className="w-5 h-5 rounded border-zinc-600 bg-zinc-800 text-green-600 focus:ring-green-500"
                        />
                      </div>

                      {/* Category Info */}
                      <div className="flex-1">
                        {isEditing ? (
                          <div className="space-y-2">
                            <Input
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="bg-zinc-800 border-zinc-700 text-zinc-100"
                              placeholder="Category name"
                            />
                            <Input
                              value={editDescription}
                              onChange={(e) => setEditDescription(e.target.value)}
                              className="bg-zinc-800 border-zinc-700 text-zinc-100"
                              placeholder="Description (optional)"
                            />
                            <div className="flex gap-2">
                              <Button
                                onClick={handleSaveEdit}
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Save
                              </Button>
                              <Button
                                onClick={handleCancelEdit}
                                size="sm"
                                variant="outline"
                                className="bg-zinc-800 border-zinc-600 text-zinc-300"
                              >
                                <XIcon className="h-4 w-4 mr-1" />
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-zinc-200">{category.name}</span>
                              {isCustom && (
                                <span className="text-xs bg-blue-900/50 text-blue-300 px-2 py-0.5 rounded">
                                  Custom
                                </span>
                              )}
                              {isActive && (
                                <span className="text-xs bg-green-900/50 text-green-300 px-2 py-0.5 rounded">
                                  Active
                                </span>
                              )}
                            </div>
                            {category.description && (
                              <p className="text-sm text-zinc-400 mb-2">{category.description}</p>
                            )}
                            <div className="flex items-center gap-4 text-xs text-zinc-500">
                              <span>ID: {category.id}</span>
                              <span>Questions: {questionCount}</span>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Actions */}
                      {!isEditing && (
                        <div className="flex gap-2">
                          {!isCustom && (
                            <Button
                              onClick={() => handleStartEdit(category)}
                              variant="ghost"
                              size="icon"
                              className="text-blue-400 hover:text-blue-300 hover:bg-blue-900/20"
                              title="Edit category"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                          )}
                          {isCustom && (
                            <Button
                              onClick={() => onDeleteCategory(category.id)}
                              variant="ghost"
                              size="icon"
                              className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                              title="Delete custom category"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Summary */}
          <div className="bg-zinc-900/50 p-4 rounded-lg border border-zinc-700">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-zinc-100">{allCategories.length}</div>
                <div className="text-xs text-zinc-400">Total Categories</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-green-400">{activeCategories.size}</div>
                <div className="text-xs text-zinc-400">Active</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-zinc-400">
                  {allCategories.length - activeCategories.size}
                </div>
                <div className="text-xs text-zinc-400">Inactive</div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-zinc-700">
            <Button
              onClick={onClose}
              className="flex-1 bg-purple-600 hover:bg-purple-700"
            >
              Done
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
