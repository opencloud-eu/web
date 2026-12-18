import {
  defaultPlugins,
  mount,
  PartialComponentProps,
  shallowMount
} from '@opencloud-eu/web-test-helpers'
import OcTextInput from './OcTextInput.vue'
import OcHiddenAnnouncer from '../OcHiddenAnnouncer/OcHiddenAnnouncer.vue'
import { PasswordPolicy } from '../../helpers'
import { mock } from 'vitest-mock-extended'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

const copyMock = vi.fn()
vi.mock('@vueuse/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@vueuse/core')>()),
  useClipboard: vi.fn(() => ({ copy: copyMock, copied: ref(false) }))
}))

vi.mock('lodash-es', async (importOriginal) => ({
  ...(await importOriginal<typeof import('lodash-es')>()),
  debounce: (fn: any) => fn,
  kebabCase: (str: string) => str
}))

const defaultProps = {
  label: 'label'
}

describe('OcTextInput', () => {
  function getShallowWrapper(props: PartialComponentProps<typeof OcTextInput> = {}) {
    return shallowMount(OcTextInput, {
      props: {
        ...defaultProps,
        ...props
      },
      global: { plugins: [...defaultPlugins()] }
    })
  }

  function getMountedWrapper(
    options: { props?: PartialComponentProps<typeof OcTextInput>; attachTo?: HTMLElement } = {
      props: {}
    },
    passwordPolicy = { active: false, pass: false }
  ) {
    const passwordPolicyMock = mock<PasswordPolicy>()
    passwordPolicyMock.missing.mockReturnValue({
      rules: [
        {
          code: 'minLength',
          message: '%{param1}+ letters',
          format: ['8'],
          verified: passwordPolicy.pass
        }
      ]
    })
    passwordPolicyMock.check.mockReturnValueOnce(passwordPolicy.pass)

    if (passwordPolicy.active) {
      options.props = {
        ...(options.props || { label: 'test' }),
        passwordPolicy: passwordPolicyMock
      }
    }

    return mount(OcTextInput, {
      ...options,
      props: {
        label: 'test',
        ...options.props
      },
      global: {
        plugins: [...defaultPlugins()],
        stubs: { Teleport: true }
      }
    })
  }

  const selectors = {
    textInputMessage: '.oc-text-input-message span',
    clearInputButton: '.oc-text-input-btn-clear',
    inputField: '.oc-text-input',
    showPasswordToggleBtn: '.oc-text-input-show-password-toggle',
    copyPasswordBtn: '.oc-text-input-copy-password-button',
    generatePasswordBtn: '.oc-text-input-generate-password-button'
  }

  describe('id prop', () => {
    const wrapper = getShallowWrapper({ id: 'test-input-id', descriptionMessage: 'hello' })
    it('should set provided id to the input', () => {
      expect(wrapper.find('input').attributes().id).toBe('test-input-id')
    })
    it('should set label target for provided id', () => {
      expect(wrapper.find('label').attributes().for).toBe('test-input-id')
    })
    it('should set message id according to provided id', () => {
      expect(wrapper.find(selectors.textInputMessage).attributes().id).toBe('test-input-id-message')
    })
  })

  describe('label prop', () => {
    it('should set provided label to the input', () => {
      const wrapper = getShallowWrapper()
      expect(wrapper.find('label').text()).toBe('label')
    })
  })

  describe('password input field', () => {
    describe('copy password button', () => {
      it('should not exist if type is not "password" or no value entered', () => {
        const wrapper = getMountedWrapper()
        expect(wrapper.find(selectors.copyPasswordBtn).exists()).toBeFalsy()
        const wrapper2 = getMountedWrapper({ props: { type: 'password' } })
        expect(wrapper2.find(selectors.copyPasswordBtn).exists()).toBeFalsy()
      })
      it('should not exist if the input is disabled', () => {
        const wrapper = getMountedWrapper({ props: { type: 'password', disabled: true } })
        expect(wrapper.find(selectors.copyPasswordBtn).exists()).toBeFalsy()
      })
      it('should exist if type is "password" and value entered', async () => {
        const wrapper = getMountedWrapper({ props: { type: 'password' } })
        await wrapper.find(selectors.inputField).setValue('password')
        expect(wrapper.find(selectors.copyPasswordBtn).exists()).toBeTruthy()
      })
      it('should copy password to clipboard if clicked', async () => {
        const wrapper = getMountedWrapper({ props: { type: 'password' } })
        await wrapper.find(selectors.inputField).setValue('password')
        await wrapper.find(selectors.copyPasswordBtn).trigger('click')
        expect(copyMock).toHaveBeenCalledWith('password')
      })
    })
    describe('show hide password toggle button', () => {
      it('should not exist if type is not "password" or no value entered', () => {
        const wrapper = getMountedWrapper()
        expect(wrapper.find(selectors.showPasswordToggleBtn).exists()).toBeFalsy()

        const wrapper2 = getMountedWrapper({ props: { type: 'password' } })
        expect(wrapper2.find(selectors.showPasswordToggleBtn).exists()).toBeFalsy()
      })
      it('should not exist if the input is disabled', () => {
        const wrapper = getMountedWrapper({ props: { type: 'password', disabled: true } })
        expect(wrapper.find(selectors.showPasswordToggleBtn).exists()).toBeFalsy()
      })
      it('should exist if type is "password" and value entered', async () => {
        const wrapper = getMountedWrapper({ props: { type: 'password' } })
        await wrapper.find(selectors.inputField).setValue('password')
        expect(wrapper.find(selectors.showPasswordToggleBtn).exists()).toBeTruthy()
      })
      it('should show password plaintext/veiled if clicked', async () => {
        const wrapper = getMountedWrapper({ props: { type: 'password' } })
        await wrapper.find(selectors.inputField).setValue('password')
        await wrapper.find(selectors.showPasswordToggleBtn).trigger('click')
        expect(wrapper.find(selectors.inputField).attributes().type).toBe('text')
        await wrapper.find(selectors.showPasswordToggleBtn).trigger('click')
        expect(wrapper.find(selectors.inputField).attributes().type).toBe('password')
      })
    })
    describe('generate password button', () => {
      it('should not exist if type is not "password" or prop "generatePasswordMethod" is not provided', () => {
        const wrapper = getMountedWrapper()
        expect(wrapper.find(selectors.generatePasswordBtn).exists()).toBeFalsy()

        const wrapper2 = getMountedWrapper({ props: { type: 'password' } })
        expect(wrapper2.find(selectors.generatePasswordBtn).exists()).toBeFalsy()
      })
      it('should not exist if the input is disabled', () => {
        const wrapper = getMountedWrapper({ props: { type: 'password', disabled: true } })
        expect(wrapper.find(selectors.generatePasswordBtn).exists()).toBeFalsy()
      })
      it('should exist if type is "password" and prop "generatePasswordMethod" is provided', () => {
        const wrapper = getMountedWrapper({
          props: { generatePasswordMethod: vi.fn(), type: 'password' }
        })
        expect(wrapper.find(selectors.generatePasswordBtn).exists()).toBeTruthy()
      })
      it('should fill input with generated password if clicked', async () => {
        const wrapper = getMountedWrapper({
          props: { generatePasswordMethod: vi.fn(() => 'PAssword12#!'), type: 'password' }
        })
        await wrapper.find(selectors.generatePasswordBtn).trigger('click')
        expect((wrapper.find(selectors.inputField).element as HTMLInputElement).value).toEqual(
          'PAssword12#!'
        )
      })
    })
    describe('password policy', () => {
      it('should emit "passwordChallengeFailed" if password does not match criteria', async () => {
        const wrapper = getMountedWrapper(
          {
            props: { type: 'password' }
          },
          { active: true, pass: false }
        )
        await wrapper.find(selectors.inputField).setValue('pass')
        expect(wrapper.emitted('passwordChallengeFailed')).toBeTruthy()
        expect(wrapper.emitted('passwordChallengeCompleted')).toBeFalsy()
      })
      it('should emit "passwordChallengeCompleted" if password matches criteria', async () => {
        const wrapper = getMountedWrapper(
          {
            props: { type: 'password' }
          },
          { active: true, pass: true }
        )
        await wrapper.find(selectors.inputField).setValue('password123')
        expect(wrapper.emitted('passwordChallengeCompleted')).toBeTruthy()
      })
      it('displays error state if password does not match criteria', async () => {
        const wrapper = getMountedWrapper(
          {
            props: { type: 'password' }
          },
          { active: true, pass: false }
        )
        await wrapper.find(selectors.inputField).setValue('pass')
        expect(wrapper.html()).toMatchSnapshot()
      })
      it('displays success state if password matches criteria', async () => {
        const wrapper = getMountedWrapper(
          {
            props: { type: 'password' }
          },
          { active: true, pass: true }
        )
        await wrapper.find(selectors.inputField).setValue('password123')
        expect(wrapper.html()).toMatchSnapshot()
      })
    })
  })

  describe('when a description message is provided', () => {
    const wrapper = getShallowWrapper({ descriptionMessage: 'You should pass.' })
    it('should add the description class to the input message', () => {
      expect(wrapper.find(selectors.textInputMessage).attributes().class).toContain(
        'oc-text-input-description'
      )
    })
    it('should show the description message as the input message text', () => {
      expect(wrapper.find(selectors.textInputMessage).text()).toBe('You should pass.')
    })
  })

  describe('when an error message is provided', () => {
    it('should add the error class to the input', async () => {
      const wrapper = getShallowWrapper()
      await wrapper.setProps({ modelValue: 'invalid input' })
      await wrapper.setProps({ errorMessage: 'You shall not pass.' })
      expect(wrapper.find('input').attributes().class).toContain('oc-text-input-danger')
    })
    it('should add the error class to the input message', async () => {
      const wrapper = getShallowWrapper()
      await wrapper.setProps({ modelValue: 'invalid input' })
      await wrapper.setProps({ errorMessage: 'You shall not pass.' })
      expect(wrapper.find(selectors.textInputMessage).classes()).toContain('oc-text-input-danger')
    })
    it('should show the error message as the input message text', async () => {
      const wrapper = getShallowWrapper()
      await wrapper.setProps({ modelValue: 'invalid input' })
      await wrapper.setProps({ errorMessage: 'You shall not pass.' })
      expect(wrapper.find(selectors.textInputMessage).text()).toBe('You shall not pass.')
    })
    it('should set the input aria-invalid attribute to true', async () => {
      const wrapper = getShallowWrapper()
      await wrapper.setProps({ modelValue: 'invalid input' })
      await wrapper.setProps({ errorMessage: 'You shall not pass.' })
      expect(wrapper.find('input').attributes('aria-invalid')).toBe('true')
    })
    it('should announce the error message once it is shown', async () => {
      const wrapper = getShallowWrapper()
      const announcer = wrapper.findComponent(OcHiddenAnnouncer)
      expect(announcer.props('announcement')).toBe('')

      await wrapper.setProps({ modelValue: 'invalid input' })
      await wrapper.setProps({ errorMessage: 'You shall not pass.' })
      expect(announcer.props('announcement')).toBe('You shall not pass.')

      await wrapper.setProps({ errorMessage: '' })
      expect(announcer.props('announcement')).toBe('')
    })
  })

  describe('type prop', () => {
    it.each<'text' | 'number' | 'email' | 'password'>(['text', 'number', 'email', 'password'])(
      'should set the provided type for the input',
      (type) => {
        const wrapper = getMountedWrapper({
          props: { type, label: 'test' }
        })
        expect(wrapper.find('input').attributes('type')).toBe(type)
      }
    )
  })

  describe('input events', () => {
    it('should emit an input and a update:modelValue event on typing', async () => {
      const wrapper = getShallowWrapper()
      expect(wrapper.emitted('update:modelValue')).toBeFalsy()
      await wrapper.find('input').setValue('asdf')
      expect(wrapper.emitted('update:modelValue')).toBeTruthy()
      expect(wrapper.emitted('update:modelValue')[0][0]).toBe('asdf')
    })
  })

  describe('clear-button accessible label prop', () => {
    it('should set the aria label attribute if provided', () => {
      const wrapper = getShallowWrapper({
        clearButtonEnabled: true,
        modelValue: 'non-empty-value',
        clearButtonAccessibleLabel: 'test label'
      })
      expect(wrapper.find(selectors.clearInputButton).attributes('arialabel')).toBe('test label')
    })
  })

  describe('clear input', () => {
    it('has no clear button when it is disabled', () => {
      const wrapper = getShallowWrapper({
        modelValue: 'non-empty-value',
        clearButtonEnabled: true,
        disabled: true
      })
      expect(wrapper.find(selectors.clearInputButton).exists()).toBeFalsy()
    })

    it('has no clear button when it is enabled but the input is an empty string', () => {
      const wrapper = getShallowWrapper({
        clearButtonEnabled: true,
        modelValue: ''
      })

      expect(wrapper.find(selectors.clearInputButton).exists()).toBeFalsy()
    })

    it('has no clear button when it is enabled but the input is null', () => {
      const wrapper = getShallowWrapper({
        clearButtonEnabled: true,
        modelValue: null
      })

      expect(wrapper.find(selectors.clearInputButton).exists()).toBeFalsy()
    })

    it('has a clear button when it is enabled and the input contains content', () => {
      const wrapper = getShallowWrapper({
        clearButtonEnabled: true,
        modelValue: 'non-empty-value'
      })

      const btn = wrapper.find(selectors.clearInputButton)
      expect(btn.exists()).toBeTruthy()
    })

    it('clears the content on click', async () => {
      const wrapper = getMountedWrapper({
        props: {
          ...defaultProps,
          clearButtonEnabled: true,
          modelValue: 'non-empty-value'
        },
        attachTo: document.body
      })

      const btn = wrapper.find(selectors.clearInputButton)
      const input = wrapper.find(selectors.inputField)

      await btn.trigger('click')

      // value as data is supposed to be `null`
      expect(wrapper.emitted('update:modelValue')[0][0]).toEqual('')
      // value in DOM would be the empty string if two way binding was used
      // by just passing in the value it should remain unchanged
      expect((input.element as HTMLInputElement).value).toEqual('non-empty-value')
      expect(document.activeElement.id).toBe(input.element.id)
    })
  })

  describe('selection on focus', () => {
    async function focusInput(input: HTMLInputElement) {
      input.focus()
      await flushPromises()
    }

    it('keeps the caret in place without preselect', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'some value' },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
      input.setSelectionRange(4, 4)

      await focusInput(input)

      expect(input.selectionStart).toBe(4)
      expect(input.selectionEnd).toBe(4)
      wrapper.unmount()
    })

    it('selects the whole value on the first focus with preselect', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'some value', preselect: true },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element

      await focusInput(input)

      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe('some value'.length)
      wrapper.unmount()
    })

    it('applies the selection range again when tabbing out and back before any interaction', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'file.txt', selectionRange: [0, 4] },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
      await focusInput(input)
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
      input.blur()

      // browsers select the whole value when tabbing into an input
      input.focus()
      input.select()
      await flushPromises()

      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe(4)
      wrapper.unmount()
    })

    it.each(['pointerdown', 'input'])(
      'does not select the value again once the user interacted (%s)',
      async (eventName) => {
        const wrapper = getMountedWrapper({
          props: { modelValue: 'some value', preselect: true },
          attachTo: document.body
        })
        const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
        await focusInput(input)
        input.dispatchEvent(new Event(eventName, { bubbles: true }))
        input.blur()
        input.setSelectionRange(4, 4)

        await focusInput(input)

        expect(input.selectionStart).toBe(4)
        expect(input.selectionEnd).toBe(4)
        wrapper.unmount()
      }
    )

    it('places the caret when the first focus comes from a click or tap', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'some value', preselect: true },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
      input.setSelectionRange(4, 4)

      input.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      await focusInput(input)

      expect(input.selectionStart).toBe(4)
      expect(input.selectionEnd).toBe(4)
      wrapper.unmount()
    })

    it('applies the selection range again when a focus trap returns the focus before any interaction', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'file.txt', selectionRange: [0, 4] },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
      await focusInput(input)
      input.blur()

      // what focus-trap does when it returns the focus to an input
      input.focus()
      input.select()
      await flushPromises()

      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe(4)
      wrapper.unmount()
    })

    it('selects the given selection range on the first focus', async () => {
      const wrapper = getMountedWrapper({
        props: { modelValue: 'file.txt', selectionRange: [0, 4] },
        attachTo: document.body
      })
      const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
      input.setSelectionRange(8, 8)

      await focusInput(input)

      expect(input.selectionStart).toBe(0)
      expect(input.selectionEnd).toBe(4)
      wrapper.unmount()
    })

    it.each([
      { preselect: false, expected: [4, 4] },
      { preselect: true, expected: [0, 'password'.length] }
    ])(
      'selects a password only with preselect (preselect: $preselect)',
      async ({ preselect, expected }) => {
        const wrapper = getMountedWrapper({
          props: { type: 'password', modelValue: 'password', preselect },
          attachTo: document.body
        })
        const input = wrapper.find<HTMLInputElement>(selectors.inputField).element
        input.setSelectionRange(4, 4)

        await focusInput(input)

        expect([input.selectionStart, input.selectionEnd]).toEqual(expected)
        wrapper.unmount()
      }
    )
  })

  describe('required mark', () => {
    it('should be displayed', () => {
      const wrapper = getShallowWrapper({ requiredMark: true })
      expect(wrapper.find('label span').text()).toContain('*')
    })
    it('marks the input as required for assistive technologies', () => {
      const wrapper = getShallowWrapper({ requiredMark: true })
      expect(wrapper.find('input').attributes('aria-required')).toBe('true')
    })
    it('does not mark the input as required without the mark', () => {
      const wrapper = getShallowWrapper()
      expect(wrapper.find('input').attributes('aria-required')).toBeUndefined()
    })
  })
})
