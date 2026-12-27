import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'

import ImageTokenUsage from '../../../src/components/image-mode/ImageTokenUsage.vue'

describe('ImageTokenUsage', () => {
  it('keeps token totals visible and image details available at both sizes', async () => {
    const wrapper = mount(ImageTokenUsage, {
      props: {
        compact: true,
        inputImageInfo: { width: 1024, height: 768, mimeType: 'image/jpeg' },
        metadata: { usage: { promptTokenCount: 123, totalTokenCount: 456 } },
      },
    })
    try {
      expect(wrapper.get('details').attributes('open')).toBeUndefined()
      expect(wrapper.get('summary').text()).toBe('Подробности генерации')
      expect(wrapper.get('.usage-overview').text()).toContain('Всего токенов: 456')
      expect(wrapper.get('details').text()).toContain('Изображение (JPEG): 1024×768 пикс.')
      await wrapper.setProps({ compact: false })
      expect(wrapper.find('details').exists()).toBe(true)
      expect(wrapper.get('.usage-overview').text()).toContain('Токены промпта: 123')
    } finally {
      wrapper.unmount()
    }
  })

  it('keeps single-image input usage rendering intact', () => {
    const wrapper = mount(ImageTokenUsage, {
      props: {
        inputImageInfo: {
          width: 1024,
          height: 768,
          mimeType: 'image/jpeg',
        },
        metadata: {
          usage: {
            promptTokenCount: 123,
            totalTokenCount: 456,
          },
        },
      },
    })

    const text = wrapper.text()
    expect(text).toContain('Изображение (JPEG): 1024×768 пикс.')
    expect(text).toContain('Токены промпта: 123')
    expect(text).toContain('Всего токенов: 456')
  })

  it('renders ordered multi-image input usage without collapsing it into one fake input image', () => {
    const wrapper = mount(ImageTokenUsage, {
      props: {
        inputImagesInfo: [
          {
            width: 1024,
            height: 1024,
            mimeType: 'image/jpeg',
          },
          {
            width: 768,
            height: 1344,
            mimeType: 'image/png',
          },
        ],
        metadata: {
          usage: {
            promptTokenCount: 321,
          },
        },
      },
    })

    const text = wrapper.text()
    expect(text).toContain('Изображение 1 (JPEG): 1024×1024 пикс.')
    expect(text).toContain('Изображение 2 (PNG): 768×1344 пикс.')
    expect(text).toContain('Токены промпта: 321')
    expect(text).not.toContain('Изображение (JPEG): 1024×1024 пикс.')
  })
})
