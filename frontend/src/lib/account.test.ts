import { describe, expect, it } from 'vitest'
import { emailError, newPasswordError } from './account'

describe('identifiants', () => {
  it('demande une adresse e-mail complète', () => {
    expect(emailError('  ')).toBe('Écrivez votre adresse e-mail.')
    expect(emailError('aicha@exemple')).toMatch(/incomplète/)
    expect(emailError('aicha exemple@test.com')).toMatch(/incomplète/)
    expect(emailError(' aicha@exemple.com ')).toBe('')
  })

  it('demande au moins 8 caractères pour un nouveau mot de passe', () => {
    expect(newPasswordError('1234567')).toMatch(/au moins 8/)
    expect(newPasswordError('12345678')).toBe('')
  })
})
