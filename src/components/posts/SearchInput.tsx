'use client'

import type { ChangeEvent } from 'react'
import { useClickOutside, useToggle } from '@zl-asica/react'
import { clsx } from 'clsx'
import Form from 'next/form'
import { useSearchParams } from 'next/navigation'
import { useRef, useState } from 'react'
import { Select } from '@/components/ui'
import { useUpdateURL } from '@/hooks'
import { validateParameters } from '@/services/utils'

interface SearchInputProps {
  categories: string[]
  tags: string[]
  translation: Translation
}

const SearchInput = ({
  categories,
  tags,
  translation,
}: SearchInputProps) => {
  const updateURL = useUpdateURL()

  const searchParameters = useSearchParams()
  const formReference = useRef<HTMLFormElement>(null)
  const { query, category, tag } = Object.fromEntries(validateParameters(searchParameters, categories, tags))

  const [searchQuery, setSearchQuery] = useState(query ?? '')
  const [selectedCategory, setSelectedCategory] = useState(category ?? '')
  const [selectedTag, setSelectedTag] = useState(tag ?? '')
  const [expanded, toggleExpanded] = useToggle()

  // Handle form submission
  const handleFormSubmit = (formData: FormData) => {
    updateURL({
      page: null,
      query: formData.get('query'),
      category: formData.get('category'),
      tag: formData.get('tag'),
    })
  }

  // Close the form when clicking outside
  useClickOutside(formReference, () => {
    if (expanded && !selectedCategory && !selectedTag) {
      toggleExpanded()
    }
  })

  const handleCategoryChange = (event_: ChangeEvent<HTMLSelectElement>) => {
    const newCategory = event_.target.value
    setSelectedCategory(newCategory)
    updateURL({ page: null, category: newCategory })
  }

  const handleTagChange = (event_: ChangeEvent<HTMLSelectElement>) => {
    const newTag = event_.target.value
    setSelectedTag(newTag)
    updateURL({ page: null, tag: newTag })
  }

  const handleReset = () => {
    setSearchQuery('')
    setSelectedCategory('')
    setSelectedTag('')
    updateURL({ query: null, category: null, tag: null })
  }

  return (
    <Form
      ref={formReference}
      action={handleFormSubmit}
      className="mb-6 w-full space-y-3"
    >
      {/* Search Input with Submit Button */}
      <div className="relative w-full">
        <div className="relative flex items-center">
          <input
            type="text"
            name="query"
            placeholder={translation.search.prompt}
            value={searchQuery}
            onChange={event_ => setSearchQuery(event_.target.value)}
            onFocus={toggleExpanded}
            className="w-full rounded-lg border border-zinc-200 bg-background px-4 py-2.5 pr-20 text-sm text-foreground placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none dark:border-zinc-800 dark:focus:border-zinc-500"
          />
          <button
            type="submit"
            className="absolute right-1.5 rounded-md bg-primary-300 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-white transition-opacity hover:opacity-85 dark:bg-primary-200 dark:text-primary-950"
          >
            {translation.search.submit}
          </button>
        </div>
      </div>

      {/* Expandable Filters */}
      <div
        className={clsx(
          'flex flex-col items-start gap-3 overflow-hidden transition-all duration-300',
          {
            'max-h-0 opacity-0': !expanded,
            'max-h-96 opacity-100': expanded,
          },
        )}
      >
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            defaultValue={translation.search.allCategories}
            selectedOption={selectedCategory}
            options={categories}
            onChange={handleCategoryChange}
            ariaLabel={translation.search.categoriesAria}
          />
          <Select
            defaultValue={translation.search.allTags}
            selectedOption={selectedTag}
            options={tags}
            onChange={handleTagChange}
            ariaLabel={translation.search.tagsAria}
          />
          <button
            type="reset"
            onClick={handleReset}
            className="shrink-0 rounded-full border border-zinc-200 px-4 py-2 text-xs font-medium whitespace-nowrap text-zinc-600 transition-colors hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:text-zinc-300"
          >
            {translation.search.clear}
          </button>
        </div>
      </div>
    </Form>
  )
}

export default SearchInput
