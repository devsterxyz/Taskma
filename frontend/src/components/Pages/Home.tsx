import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import Navbar from '../Navbar'
import TagSidebar from '../TagSidebar'
import AllTasks, { type AllTasksHandle } from '../AllTasks'
import TodayPanel from '../TodayPanel'
import { apiCall } from '../../utils/api'

interface Task {
  id: number
  title: string
  description: string
  completed: boolean
  userId: number
  dueDate?: string | null
  tags?: { id: number; name: string }[]
}

interface CurrentUser {
  name: string
  email: string
}

const getTagsFromTasks = (todos: Task[]) =>
  Array.from(new Set([
    'today',
    ...todos.flatMap(todo => (todo.tags || []).map(tag => tag.name))
  ]))

const Home = ({
  onLogout,
  isLoggingOut,
  currentUser,
  isDarkMode,
  onThemeToggle
}: {
  onLogout: () => void | Promise<void>
  isLoggingOut?: boolean
  currentUser: CurrentUser | null
  isDarkMode: boolean
  onThemeToggle: (isDark: boolean) => void
}) => {
  const [tasks, setTasks] = useState<Task[]>([])
  const [tagFilters, setTagFilters] = useState<Record<string, boolean>>({ today: true })
  const allTasksRef = useRef<AllTasksHandle>(null)
  const tasksRef = useRef<Task[]>([])
  const uniqueTags = useMemo(() => getTagsFromTasks(tasks), [tasks])

  const allTagsSelected = Object.values(tagFilters).every(Boolean)
  const selectedTags = Object.entries(tagFilters)
    .filter(([, isSelected]) => isSelected)
    .map(([tag]) => tag)
  const selectedTag = allTagsSelected
    ? 'All tasks'
    : selectedTags.length === 1
      ? selectedTags[0][0].toUpperCase() + selectedTags[0].slice(1)
      : 'Filtered tasks'

  const syncTagFilters = useCallback((todos: Task[]) => {
    const updatedTags = getTagsFromTasks(todos)

    setTagFilters(prev => {
      const nextFilters: Record<string, boolean> = {}
      updatedTags.forEach(tag => {
        nextFilters[tag] = prev[tag] ?? true
      })
      return nextFilters
    })
  }, [])

  const commitTasks = useCallback((updater: (currentTasks: Task[]) => Task[]) => {
    const nextTasks = updater(tasksRef.current)
    tasksRef.current = nextTasks
    setTasks(nextTasks)
    syncTagFilters(nextTasks)
  }, [syncTagFilters])

  const fetchTasks = useCallback(async () => {
    try {
      const response = await apiCall('/todo/read', {
        method: 'GET',
      })

      if (response.status === 401) {
        onLogout()
        return
      }

      if (response.ok) {
        const data = await response.json()
        const todos: Task[] = data.todos || data
        tasksRef.current = todos
        setTasks(todos)
        syncTagFilters(todos)
      } else {
        console.error('Failed to fetch tasks:', response.statusText)
      }
    } catch (error) {
      console.error('Error fetching tasks:', error)
    }
  }, [onLogout, syncTagFilters])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchTasks()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [fetchTasks])

  const handleToggleTag = (tag: string) => {
    setTagFilters(prev => ({
      ...prev,
      [tag]: !prev[tag]
    }))
  }

  const handleShowAllTags = () => {
    setTagFilters(prev => {
      const nextFilters: Record<string, boolean> = {}
      Object.keys(prev).forEach(tag => {
        nextFilters[tag] = true
      })
      return nextFilters
    })
  }

  const addTaskToView = (task: Task) => {
    commitTasks(prevTasks => [task, ...prevTasks])
  }

  const replaceTaskInView = (temporaryTaskId: number, savedTask: Task) => {
    commitTasks(prevTasks =>
      prevTasks.map(task => (task.id === temporaryTaskId ? savedTask : task))
    )
  }

  const updateTaskInView = (updatedTask: Task) => {
    commitTasks(prevTasks =>
      prevTasks.map(task => (task.id === updatedTask.id ? updatedTask : task))
    )
  }

  const removeTaskFromView = (taskId: number) => {
    commitTasks(prevTasks => prevTasks.filter(task => task.id !== taskId))
  }

  const handleTaskComplete = async (task: Task) => {
    const nextCompleted = !task.completed

    commitTasks(prevTasks =>
      prevTasks.map(prevTask =>
        prevTask.id === task.id ? { ...prevTask, completed: nextCompleted } : prevTask
      )
    )

    try {
      const response = await apiCall(`/todo/update/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: nextCompleted })
      })

      if (response.status === 401) {
        commitTasks(prevTasks =>
          prevTasks.map(prevTask =>
            prevTask.id === task.id ? { ...prevTask, completed: task.completed } : prevTask
          )
        )
        onLogout()
        return
      }

      if (!response.ok) {
        console.error('Failed to update task status')
        commitTasks(prevTasks =>
          prevTasks.map(prevTask =>
            prevTask.id === task.id ? { ...prevTask, completed: task.completed } : prevTask
          )
        )
      }
    } catch (error) {
      console.error('Error updating task:', error)
      commitTasks(prevTasks =>
        prevTasks.map(prevTask =>
          prevTask.id === task.id ? { ...prevTask, completed: task.completed } : prevTask
        )
      )
    }
  }

  const allTasks = tasks.filter(task => {
    const taskTags = (task.tags || []).map(tag => tag.name)
    if (taskTags.length === 0) {
      return allTagsSelected
    }

    return taskTags.some(tagName => tagFilters[tagName])
  })

  const todayTasks = tasks.filter(task => {
    const taskTags = (task.tags || []).map(tag => tag.name)
    return taskTags.includes('today') && !task.completed
  })

  const completedTasks = tasks.filter(task => task.completed)

  const tagCounts = uniqueTags.reduce((acc, tag) => {
    acc[tag] = tasks.filter(task => {
      const taskTags = (task.tags || []).map(t => t.name)
      return taskTags.includes(tag)
    }).length
    return acc
  }, {} as Record<string, number>)

  return (
    <div className={`flex min-h-[100dvh] flex-col lg:h-screen ${isDarkMode ? 'bg-black text-white' : 'bg-white text-black'}`}>
      {/* NAVBAR */}
      <Navbar
        isDarkMode={isDarkMode}
        onThemeToggle={onThemeToggle}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
        currentUser={currentUser}
      />

      {/* MAIN CONTENT */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* LEFT SIDEBAR - TAGS */}
        <TagSidebar
          tags={uniqueTags}
          tagFilters={tagFilters}
          tagCounts={tagCounts}
          onToggleTag={handleToggleTag}
          onShowAll={handleShowAllTags}
          isDarkMode={isDarkMode}
        />

        {/* MIDDLE SECTION - ALL TASKS */}
        <AllTasks
          ref={allTasksRef}
          selectedTag={selectedTag}
          allTasks={allTasks}
          isDarkMode={isDarkMode}
          handleTaskComplete={handleTaskComplete}
          onTaskCreated={fetchTasks}
          onTaskCreateStart={addTaskToView}
          onTaskCreateSuccess={replaceTaskInView}
          onTaskCreateFailure={removeTaskFromView}
          onTaskUpdateStart={updateTaskInView}
          onTaskUpdateSuccess={updateTaskInView}
          onTaskUpdateFailure={updateTaskInView}
        />

        <div className="flex w-full shrink-0 flex-col overflow-visible lg:min-h-0 lg:w-96 lg:overflow-hidden">
          <TodayPanel
            isDarkMode={isDarkMode}
            todayTasks={todayTasks}
            completedTasks={completedTasks}
            onTaskComplete={handleTaskComplete}
            onTaskCreateStart={addTaskToView}
            onTaskCreateSuccess={replaceTaskInView}
            onTaskCreateFailure={removeTaskFromView}
          />
        </div>
      </div>
    </div>
  )
}

export default Home
