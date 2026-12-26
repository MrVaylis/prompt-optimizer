import { describe, expect, it } from 'vitest'
import { pwaMessages } from '../../src/pwa/messages'

describe('PWA notices follow the app language', () => {
  it('uses Russian for the default and legacy English locale', () => {
    const russian = pwaMessages('ru-RU')
    expect(russian.install).toBe('Установить приложение')
    expect(russian.update).toBe('Доступно обновление')
    expect(russian.apply).toBe('Сохранить и обновить')
    expect(russian['save-failed']).toContain('Не удалось сохранить')
    expect(russian['other-tabs']).toContain('закройте другие окна')
    expect(pwaMessages('en-US')).toEqual(russian)
    for (const message of Object.values(russian)) expect(message).toMatch(/\p{Script=Cyrillic}/u)
  })

  it('retains the complete message set for both Chinese locale choices', () => {
    const russian = pwaMessages('ru-RU')
    expect(pwaMessages('zh-CN').install).toBe('安装应用')
    expect(pwaMessages('zh-TW').install).toBe('安裝應用')
    expect(Object.keys(pwaMessages('zh-CN'))).toEqual(Object.keys(russian))
    expect(Object.keys(pwaMessages('zh-TW'))).toEqual(Object.keys(russian))
  })
})
