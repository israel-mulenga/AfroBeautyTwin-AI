// Ce qui se vérifie avant d'envoyer un compte. L'API garde le dernier mot : adresse déjà prise, mot de passe faux.

export const PASSWORD_MIN = 8

export function emailError(email: string) {
  const typed = email.trim()
  if (!typed) return 'Écrivez votre adresse e-mail.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return 'Cette adresse semble incomplète, par exemple nom@exemple.com.'
  return ''
}

/** Pour un nouveau compte. À la connexion, on demande seulement que le mot de passe soit écrit. */
export function newPasswordError(password: string) {
  return password.length < PASSWORD_MIN ? `Choisissez un mot de passe d’au moins ${PASSWORD_MIN} caractères.` : ''
}
