<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './LoginDropdown.i18n.json'
import RoleBadge from './RoleBadge.vue'
import { api, type Session } from '../api'

const { t } = useI18n({ useScope: 'local', messages })
const storageKey = 'dartsruit.session'

function readSession(): Session | null {
  try {
    const saved = sessionStorage.getItem(storageKey)
    if (!saved) return null
    const session: Session = JSON.parse(saved)
    return session.expiresAt > Date.now() ? session : null
  } catch {
    return null
  }
}

const session = ref(readSession())
const emit = defineEmits<{ 'session-change': [session: Session | null] }>()
watch(session, (value, _, onCleanup) => {
  emit('session-change', value)
  try {
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value))
    else sessionStorage.removeItem(storageKey)
  } catch {
    // Bei gesperrtem Browserspeicher gilt die Anmeldung nur bis zum Seitenwechsel.
  }
  if (!value) return
  const timer = window.setTimeout(() => { session.value = null }, value.expiresAt - Date.now())
  onCleanup(() => window.clearTimeout(timer))
}, { immediate: true })

const root = ref<HTMLElement>()
const toggle = ref<HTMLButtonElement>()
const open = ref(false)
const registering = ref(false)
const username = ref('')
const firstName = ref('')
const lastName = ref('')
const password = ref('')
const pending = ref(false)
const error = ref('')
const registeredUsername = ref('')

function close(restoreFocus = false) {
  open.value = false
  registering.value = false
  firstName.value = ''
  lastName.value = ''
  password.value = ''
  error.value = ''
  registeredUsername.value = ''
  if (restoreFocus) toggle.value?.focus()
}

async function togglePanel() {
  if (open.value) return close()
  open.value = true
  await focusForm()
}

async function focusForm() {
  await nextTick()
  root.value?.querySelector<HTMLElement>('input, button[type="submit"]')?.focus()
}

async function switchMode() {
  registering.value = !registering.value
  password.value = ''
  error.value = ''
  registeredUsername.value = ''
  await focusForm()
}

function closeOutside(event: Event) {
  if (open.value && !root.value?.contains(event.target as Node)) close()
}

function onEscape(event: KeyboardEvent) {
  if (!open.value) return
  event.stopPropagation()
  close(true)
}

onMounted(() => {
  document.addEventListener('pointerdown', closeOutside)
  document.addEventListener('focusin', closeOutside)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', closeOutside)
  document.removeEventListener('focusin', closeOutside)
})

async function register() {
  if (!password.value.trim() || new TextEncoder().encode(password.value).length > 72) {
    error.value = t('invalidRegistration')
    return
  }
  const response = await fetch(`${api}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ firstName: firstName.value, lastName: lastName.value, password: password.value }),
  })
  if (response.status === 400) {
    error.value = t('invalidRegistration')
    return
  }
  if (!response.ok) throw new Error()
  const { id } = await response.json()
  if (typeof id !== 'string' || !id) throw new Error()
  username.value = id
  registeredUsername.value = id
  registering.value = false
  firstName.value = ''
  lastName.value = ''
  await nextTick()
  root.value?.querySelector<HTMLInputElement>('input[name="password"]')?.focus()
}

async function submit() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  const current = session.value
  const registration = registering.value
  try {
    if (current) {
      const response = await fetch(`${api}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${current.accessToken}` },
      })
      if (!response.ok && response.status !== 401) throw new Error()
      session.value = null
    } else if (registration) {
      await register()
      return
    } else {
      const response = await fetch(`${api}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.value, password: password.value }),
      })
      if (response.status === 401) {
        error.value = t('invalid')
        return
      }
      if (!response.ok) throw new Error()
      const { username: name, accessToken, expiresIn, role } = await response.json()
      if (!name || !accessToken || !Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error()
      session.value = { username: name, accessToken, expiresAt: Date.now() + expiresIn * 1000, role }
      username.value = ''
    }
    close(open.value)
  } catch {
    error.value = t(current ? 'logoutFailed' : registration ? 'registrationFailed' : 'unavailable')
  } finally {
    pending.value = false
    password.value = ''
  }
}
</script>

<template>
  <div ref="root" class="account" @keydown.esc="onEscape">
    <RoleBadge :role="session?.role" />
    <button
      ref="toggle"
      class="toggle"
      type="button"
      aria-controls="login-panel"
      :aria-expanded="open"
      @click="togglePanel"
    >
      <span class="account-name">{{ session?.username ?? t('login') }}</span>
    </button>
    <form v-if="open" id="login-panel" @submit.prevent="submit">
      <template v-if="!session">
        <template v-if="registering">
          <label>
            {{ t('firstName') }}
            <input v-model.trim="firstName" name="firstName" autocomplete="given-name"
              maxlength="100" required :readonly="pending" />
          </label>
          <label>
            {{ t('lastName') }}
            <input v-model.trim="lastName" name="lastName" autocomplete="family-name"
              maxlength="100" required :readonly="pending" />
          </label>
        </template>
        <label v-else>
          {{ t('username') }}
          <input v-model.trim="username" name="username" autocomplete="username"
            maxlength="100" required :readonly="pending" />
        </label>
        <label>
          {{ t('password') }}
          <input v-model="password" type="password" name="password"
            :autocomplete="registering ? 'new-password' : 'current-password'"
            required :readonly="pending" />
        </label>
      </template>
      <template v-else>
        <p>{{ session.username }}</p>
        <a class="profile-link" href="/#spielerprofil" @click="close(true)">{{ t('playerProfile') }}</a>
      </template>
      <p v-if="registeredUsername" role="status">{{ t('registered', { username: registeredUsername }) }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="pending">
        {{ pending ? t('pending') : t(session ? 'logout' : registering ? 'register' : 'submit') }}
      </button>
      <button v-if="!session" class="switch-mode" type="button" :disabled="pending" @click="switchMode">
        {{ t(registering ? 'backToLogin' : 'register') }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.account {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  justify-self: end;
  min-width: 0;
  max-width: 100%;
  font: 500 14px/1.4 var(--display);
}

button, input {
  font: inherit;
  color: inherit;
  border: 1px solid var(--line);
  border-radius: 9px;
  min-height: 44px;
  padding: 0 12px;
}

button {
  background: var(--accent);
  color: var(--background);
  font-weight: 650;
  cursor: pointer;
}

button:hover { filter: brightness(1.1); }
button:disabled { opacity: .7; cursor: wait; }

.switch-mode { background: transparent; color: var(--accent); }
.profile-link { color: var(--accent); display: flex; align-items: center; min-height: 44px; }

.toggle {
  display: flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  gap: 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
}

.account-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.toggle::after {
  content: '';
  width: 7px;
  height: 7px;
  flex: none;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: translateY(-2px) rotate(45deg);
}
.toggle[aria-expanded='true']::after { transform: translateY(2px) rotate(225deg); }
.toggle:hover, .toggle[aria-expanded='true'] { color: var(--accent); }

form {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  display: grid;
  gap: 16px;
  width: min(320px, 92vw, 100vw - 28px);
  max-height: calc(100dvh - var(--topbar-height) - 12px);
  overflow: auto;
  padding: 20px;
  border: 1px solid var(--line);
  border-radius: 2px;
  background: var(--background);
  box-shadow: 0 8px 22px #25251f24;
}

label { display: grid; gap: 6px; min-width: 0; }
input { width: 100%; min-width: 0; background: var(--background); font-size: 16px; }
p { margin: 0; overflow-wrap: anywhere; }
[role="alert"] { color: var(--accent); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

@media (max-width: 600px) {
  .toggle { padding: 0 9px; gap: 7px; }
}
</style>
