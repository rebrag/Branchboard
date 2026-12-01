import { mount, RouterLinkStub } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import { describe, expect, it } from 'vitest'

import TaskList from './TaskList.vue'
import type { TaskListItem } from './taskListItem'

const TODAY = '2026-11-30'

function task(overrides: Partial<TaskListItem> = {}): TaskListItem {
  return {
    id: 1,
    customerId: 7,
    title: 'Call back with CD rates',
    dueDate: TODAY,
    status: 'Open',
    createdAt: '2026-11-28T14:00:00Z',
    ...overrides,
  }
}

function mountList(props: {
  tasks: TaskListItem[]
  pendingIds?: number[]
  showCustomer?: boolean
}) {
  return mount(TaskList, {
    props: { today: TODAY, ...props },
    global: {
      plugins: [PrimeVue],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

describe('TaskList', () => {
  it('renders each task with its due status', () => {
    const wrapper = mountList({
      tasks: [
        task({ id: 1, title: 'Due now', dueDate: TODAY }),
        task({ id: 2, title: 'Late one', dueDate: '2026-11-27' }),
        task({ id: 3, title: 'Later', dueDate: '2026-12-04' }),
      ],
    })

    const rows = wrapper.findAll('li')
    expect(rows).toHaveLength(3)
    expect(rows[0]?.text()).toContain('Due today')
    expect(rows[1]?.text()).toContain('3 days overdue')
    expect(rows[2]?.text()).toContain('Due Dec 4')
  })

  it('highlights overdue tasks', () => {
    const wrapper = mountList({
      tasks: [task({ id: 1, dueDate: '2026-11-20' }), task({ id: 2, dueDate: TODAY })],
    })

    const rows = wrapper.findAll('li')
    expect(rows[0]?.classes()).toContain('task--overdue')
    expect(rows[1]?.classes()).not.toContain('task--overdue')
  })

  it('emits "complete" with the task when its button is pressed', async () => {
    const item = task({ id: 42, title: 'Send rate sheet' })
    const wrapper = mountList({ tasks: [item] })

    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Mark “Send rate sheet” as done')
    await button.trigger('click')

    expect(wrapper.emitted('complete')).toEqual([[item]])
  })

  it('shows completed tasks as done, with no action button', () => {
    const wrapper = mountList({ tasks: [task({ status: 'Done', dueDate: '2026-11-01' })] })

    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.get('li').classes()).toContain('task--done')
    expect(wrapper.text()).toContain('Done')
    expect(wrapper.text()).not.toContain('overdue')
  })

  it('links to the customer only when asked to', () => {
    const item = task({ customerName: 'Ava Thompson' })

    const withCustomer = mountList({ tasks: [item], showCustomer: true })
    const link = withCustomer.getComponent(RouterLinkStub)
    expect(link.text()).toBe('Ava Thompson')
    expect(link.props('to')).toEqual({ name: 'customer', params: { id: 7 } })

    const withoutCustomer = mountList({ tasks: [item] })
    expect(withoutCustomer.findComponent(RouterLinkStub).exists()).toBe(false)
  })

  it('disables the button while a task is being updated', () => {
    const wrapper = mountList({ tasks: [task({ id: 5 })], pendingIds: [5] })

    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })
})
