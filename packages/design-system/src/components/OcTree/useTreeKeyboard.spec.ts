import { defaultPlugins, mount } from '@opencloud-eu/web-test-helpers'
import { flushPromises, RouterLinkStub, VueWrapper } from '@vue/test-utils'
import { defineComponent, PropType, reactive } from 'vue'
import OcTree from './OcTree.vue'
import OcTreeItem from './OcTreeItem.vue'

interface TestNode {
  name: string
  children?: TestNode[]
}

interface TestState {
  nodes: TestNode[]
  expanded: string[]
  current?: string
  selected?: string
  isLinked: boolean
}

const TestTreeNode = defineComponent({
  name: 'TestTreeNode',
  components: { OcTreeItem },
  props: {
    node: { type: Object as PropType<TestNode>, required: true },
    level: { type: Number, required: true },
    state: { type: Object as PropType<TestState>, required: true }
  },
  template: `
    <oc-tree-item
      :to="state.isLinked ? { path: '/' + node.name } : undefined"
      :level="level"
      :is-expandable="!!node.children"
      :is-expanded="state.expanded.includes(node.name)"
      :is-current="state.current === node.name"
      :is-selected="state.selected === node.name"
      @expand="state.expanded.push(node.name)"
      @collapse="state.expanded.splice(state.expanded.indexOf(node.name), 1)"
      @select="state.selected = node.name"
    >
      {{ node.name }}
      <template v-if="node.children?.length" #children>
        <test-tree-node
          v-for="child in node.children"
          :key="child.name"
          :node="child"
          :level="level + 1"
          :state="state"
        />
      </template>
    </oc-tree-item>
  `
})

const TestTree = defineComponent({
  components: { OcTree, TestTreeNode },
  props: {
    state: { type: Object as PropType<TestState>, required: true },
    withControl: { type: Boolean, default: false }
  },
  template: `
    <div>
      <button v-if="withControl" class="tree-control" aria-controls="tree-wrapper" />
      <div id="tree-wrapper">
        <oc-tree>
          <test-tree-node
            v-for="node in state.nodes"
            :key="node.name"
            :node="node"
            :level="0"
            :state="state"
          />
        </oc-tree>
      </div>
    </div>
  `
})

function getNodes(): TestNode[] {
  return [
    { name: 'a', children: [{ name: 'a1' }, { name: 'a2', children: [{ name: 'a2x' }] }] },
    { name: 'b' },
    { name: 'c' }
  ]
}

function items(wrapper: VueWrapper) {
  return wrapper.findAll<HTMLElement>('[role="treeitem"]')
}

function item(wrapper: VueWrapper, name: string) {
  return items(wrapper).find((i) => i.text() === name)
}

function tabStops(wrapper: VueWrapper) {
  return items(wrapper)
    .filter((i) => i.element.tabIndex === 0)
    .map((i) => i.text())
}

function focused() {
  return document.activeElement?.textContent.trim()
}

async function press(wrapper: VueWrapper, name: string, key: string, init: KeyboardEventInit = {}) {
  const target = item(wrapper, name)
  target.element.focus()
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  target.element.dispatchEvent(event)
  await flushPromises()
  return event
}

describe('useTreeKeyboard', () => {
  let wrapper: VueWrapper
  let state: TestState

  async function getWrapper(options: Partial<TestState> = {}, { withControl = false } = {}) {
    state = reactive({ nodes: getNodes(), expanded: [], isLinked: true, ...options })
    wrapper = mount(TestTree, {
      props: { state, withControl },
      attachTo: document.body,
      global: { plugins: defaultPlugins(), stubs: { RouterLink: RouterLinkStub } }
    })
    await flushPromises()
    return wrapper
  }

  afterEach(() => {
    wrapper?.unmount()
  })

  describe('roving tabindex', () => {
    it('makes the first item the only tab stop', async () => {
      await getWrapper()
      expect(tabStops(wrapper)).toEqual(['a'])
    })
    it('makes the current location the tab stop', async () => {
      await getWrapper({ current: 'c' })
      expect(tabStops(wrapper)).toEqual(['c'])
    })
    it('makes the selected item the tab stop', async () => {
      await getWrapper({ isLinked: false, selected: 'b' })
      expect(tabStops(wrapper)).toEqual(['b'])
    })
    it('follows the selection', async () => {
      await getWrapper({ isLinked: false, selected: 'b' })

      state.selected = 'c'
      await flushPromises()

      expect(tabStops(wrapper)).toEqual(['c'])
    })
    it('keeps working for items that turn from links into selectable ones', async () => {
      await getWrapper({ selected: 'b' })

      state.isLinked = false
      await flushPromises()

      expect(tabStops(wrapper)).toEqual(['b'])
      await press(wrapper, 'b', 'ArrowDown')
      expect(focused()).toBe('c')
    })
    it('keeps the focus on an item that turns from a link into a selectable one', async () => {
      await getWrapper()
      item(wrapper, 'b').element.focus()

      state.isLinked = false
      await flushPromises()

      expect(focused()).toBe('b')
      expect(tabStops(wrapper)).toEqual(['b'])
    })
    it('leaves the keys pressed within the content of an item alone', async () => {
      await getWrapper()
      const input = document.createElement('input')
      item(wrapper, 'a').element.append(input)
      input.focus()

      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true
      })
      input.dispatchEvent(event)
      await flushPromises()

      expect(event.defaultPrevented).toBe(false)
      expect(document.activeElement).toBe(input)
    })
    it('makes the item focused last the tab stop', async () => {
      await getWrapper({ current: 'c' })
      await press(wrapper, 'c', 'ArrowUp')
      expect(tabStops(wrapper)).toEqual(['b'])
    })
    it('makes the current location the tab stop again after the focus left the tree', async () => {
      await getWrapper({ current: 'c' })
      await press(wrapper, 'c', 'ArrowUp')
      const outside = document.createElement('button')
      document.body.appendChild(outside)

      outside.focus()
      await flushPromises()

      expect(tabStops(wrapper)).toEqual(['c'])
      outside.remove()
    })
  })

  describe('moving the focus', () => {
    it('moves to the next and the previous visible item with ArrowDown and ArrowUp', async () => {
      await getWrapper({ expanded: ['a'] })

      await press(wrapper, 'a', 'ArrowDown')
      expect(focused()).toBe('a1')

      await press(wrapper, 'a2', 'ArrowDown')
      expect(focused()).toBe('b')

      await press(wrapper, 'b', 'ArrowUp')
      expect(focused()).toBe('a2')
    })
    it('stays on the first and the last item', async () => {
      await getWrapper()

      await press(wrapper, 'c', 'ArrowDown')
      expect(focused()).toBe('c')

      await press(wrapper, 'a', 'ArrowUp')
      expect(focused()).toBe('a')
    })
    it('moves to the first and the last item with Home and End', async () => {
      await getWrapper()

      await press(wrapper, 'b', 'End')
      expect(focused()).toBe('c')

      await press(wrapper, 'c', 'Home')
      expect(focused()).toBe('a')
    })
    it('handles the keys itself', async () => {
      await getWrapper()
      const event = await press(wrapper, 'a', 'ArrowDown')
      expect(event.defaultPrevented).toBe(true)
    })
    it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])(
      'leaves keys with %s to the browser',
      async (modifier) => {
        await getWrapper()

        const event = await press(wrapper, 'a', 'ArrowDown', { [modifier]: true })

        expect(event.defaultPrevented).toBe(false)
        expect(focused()).toBe('a')
      }
    )
    it('leaves other keys to the browser', async () => {
      await getWrapper()
      const event = await press(wrapper, 'a', 'x')
      expect(event.defaultPrevented).toBe(false)
    })
  })

  describe('ArrowRight', () => {
    it('expands a collapsed item', async () => {
      await getWrapper()

      await press(wrapper, 'a', 'ArrowRight')

      expect(state.expanded).toEqual(['a'])
      expect(focused()).toBe('a')
    })
    it('moves the focus to the first child of an expanded item', async () => {
      await getWrapper({ expanded: ['a'] })
      await press(wrapper, 'a', 'ArrowRight')
      expect(focused()).toBe('a1')
    })
    it('keeps the focus on an item that can not have children', async () => {
      await getWrapper()

      await press(wrapper, 'b', 'ArrowRight')

      expect(state.expanded).toEqual([])
      expect(focused()).toBe('b')
    })
  })

  describe('ArrowLeft', () => {
    it('collapses an expanded item', async () => {
      await getWrapper({ expanded: ['a'] })

      await press(wrapper, 'a', 'ArrowLeft')

      expect(state.expanded).toEqual([])
      expect(focused()).toBe('a')
    })
    it('moves the focus to the parent of a collapsed item', async () => {
      await getWrapper({ expanded: ['a'] })
      await press(wrapper, 'a2', 'ArrowLeft')
      expect(focused()).toBe('a')
    })
    it('keeps the focus on a collapsed item of the first level', async () => {
      await getWrapper()
      await press(wrapper, 'b', 'ArrowLeft')
      expect(focused()).toBe('b')
    })
  })

  describe('Enter and Space', () => {
    it('leaves Enter to the link of an item with a route', async () => {
      await getWrapper()

      const event = await press(wrapper, 'b', 'Enter')

      expect(event.defaultPrevented).toBe(false)
      expect(state.selected).toBeUndefined()
    })
    it('follows the link of an item with a route on Space, without scrolling the page', async () => {
      await getWrapper()
      const onClick = vi.fn()
      item(wrapper, 'b').element.addEventListener('click', onClick)

      const event = await press(wrapper, 'b', ' ')

      expect(onClick).toHaveBeenCalledOnce()
      expect(event.defaultPrevented).toBe(true)
      expect(state.selected).toBeUndefined()
    })
    it.each(['Enter', ' '])('selects an item without a route with "%s"', async (key) => {
      await getWrapper({ isLinked: false })

      const event = await press(wrapper, 'b', key)

      expect(event.defaultPrevented).toBe(true)
      expect(state.selected).toBe('b')
    })
  })

  describe('items that go away', () => {
    it('moves the focus to the parent when it gets collapsed', async () => {
      await getWrapper({ expanded: ['a'] })
      item(wrapper, 'a1').element.focus()

      state.expanded = []
      await flushPromises()

      expect(focused()).toBe('a')
    })
    it('moves the focus to the closest ancestor left when an ancestor of its parent collapses', async () => {
      await getWrapper({ expanded: ['a', 'a2'] })
      item(wrapper, 'a2x').element.focus()

      state.expanded = ['a2']
      await flushPromises()

      expect(focused()).toBe('a')
    })
    it('moves the focus to the next item left when an item of the first level got removed', async () => {
      await getWrapper()
      item(wrapper, 'b').element.focus()

      state.nodes.splice(1, 1)
      await flushPromises()

      expect(focused()).toBe('c')
    })
    it.each([
      { name: 'scrolls to where the focus moves for the keyboard', isKeyboardFocus: true },
      { name: 'leaves the tree where it is for the mouse', isKeyboardFocus: false }
    ])('$name', async ({ isKeyboardFocus }) => {
      await getWrapper()
      const removed = item(wrapper, 'b').element
      removed.focus()
      vi.spyOn(removed, 'matches').mockImplementation((selector) => {
        return selector === ':focus-visible' ? isKeyboardFocus : false
      })
      const focus = vi.spyOn(item(wrapper, 'c').element, 'focus')

      state.nodes.splice(1, 1)
      await flushPromises()

      expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: !isKeyboardFocus })
    })
    it('moves the focus to the control of the tree when no item is left', async () => {
      await getWrapper({}, { withControl: true })
      item(wrapper, 'b').element.focus()

      state.nodes = []
      await flushPromises()

      expect(document.activeElement.className).toBe('tree-control')
    })
  })
})
