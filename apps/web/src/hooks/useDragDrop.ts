import { useState, useCallback, useRef, type DragEvent } from 'react'

export interface DragDropState {
  isDragging: boolean
  dragCounter: number
}

export interface DragDropHandlers {
  onDragEnter: (e: DragEvent<HTMLDivElement>) => void
  onDragLeave: (e: DragEvent<HTMLDivElement>) => void
  onDragOver: (e: DragEvent<HTMLDivElement>) => void
  onDrop: (e: DragEvent<HTMLDivElement>) => void
}

export interface UseDragDropOptions {
  /** Accepted file extensions (e.g. ['.json', '.zip']) */
  accept?: string[]
  /** Called when valid files are dropped */
  onFiles: (files: File[]) => void
}

/**
 * Custom hook for drag-and-drop file handling.
 * Manages drag state and filters dropped files by accepted extensions.
 */
export function useDragDrop(options: UseDragDropOptions): DragDropState & DragDropHandlers {
  const { accept, onFiles } = options
  const [isDragging, setIsDragging] = useState(false)
  const dragCounterRef = useRef(0)

  const isAccepted = useCallback(
    (file: File): boolean => {
      if (!accept || accept.length === 0) return true
      const name = file.name.toLowerCase()
      return accept.some((ext) => name.endsWith(ext.toLowerCase()))
    },
    [accept],
  )

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current++
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true)
    }
  }, [])

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    dragCounterRef.current--
    if (dragCounterRef.current === 0) {
      setIsDragging(false)
    }
  }, [])

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      dragCounterRef.current = 0

      const files = Array.from(e.dataTransfer.files)
      const validFiles = files.filter(isAccepted)

      if (validFiles.length > 0) {
        onFiles(validFiles)
      }
    },
    [isAccepted, onFiles],
  )

  return {
    isDragging,
    dragCounter: dragCounterRef.current,
    onDragEnter: handleDragEnter,
    onDragLeave: handleDragLeave,
    onDragOver: handleDragOver,
    onDrop: handleDrop,
  }
}
