<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, changeUserRole, type AssignableUserRole } from '../api'
import messages from './UserRoleAdmin.i18n.json'

const props = defineProps<{ accessToken: string, canAssignAdmin: boolean }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
onUnmounted(() => controller.abort())

const roles = computed<AssignableUserRole[]>(() =>
  props.canAssignAdmin ? ['MEMBER', 'TEAM_LEADER', 'ADMIN'] : ['MEMBER', 'TEAM_LEADER'],
)
const username = ref('')
const role = ref<AssignableUserRole | ''>('')
const busy = ref(false)
const error = ref('')
const notice = ref('')

async function save() {
  const target = username.value.trim()
  const nextRole = role.value
  if (busy.value || !nextRole || !roles.value.includes(nextRole)) return

  error.value = ''
  notice.value = ''
  if (!target || target === '.' || target === '..') {
    error.value = t('invalidUsername')
    return
  }

  busy.value = true
  try {
    const account = await changeUserRole(target, nextRole, props.accessToken, controller.signal)
    if (controller.signal.aborted) return
    notice.value = t('saved', { username: account.id, role: t(`roles.${account.role}`) })
    username.value = ''
    role.value = ''
  } catch (e) {
    if (controller.signal.aborted) return
    const status = e instanceof ApiError ? e.status : 0
    switch (status) {
      case 401:
        error.value = t('sessionExpired')
        break
      case 403:
        error.value = t('denied')
        break
      case 404:
        error.value = t('notFound', { username: target })
        break
      default:
        error.value = t('failed')
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="user-role-admin" aria-labelledby="user-roles-title">
    <header class="page-banner">
      <h2 id="user-roles-title">{{ t('title') }}</h2>
    </header>
    <form class="role-form" aria-labelledby="role-form-title" :aria-busy="busy" @submit.prevent="save">
      <h3 id="role-form-title">{{ t('changeRole') }}</h3>
      <div class="role-fields">
        <div>
          <label for="role-username">{{ t('username') }}</label>
          <input id="role-username" v-model.trim="username" name="username" type="text" required
            maxlength="100" autocapitalize="none" spellcheck="false" autocomplete="off"
            :disabled="busy" aria-describedby="role-username-help" />
          <p id="role-username-help" class="field-help">{{ t('usernameHelp') }}</p>
        </div>
        <div>
          <label for="new-role">{{ t('newRole') }}</label>
          <select id="new-role" v-model="role" required :disabled="busy">
            <option value="" disabled>{{ t('chooseRole') }}</option>
            <option v-for="option in roles" :key="option" :value="option">{{ t(`roles.${option}`) }}</option>
          </select>
        </div>
      </div>
      <footer>
        <button type="submit" class="page-action" :disabled="busy || !username || !role">
          {{ t(busy ? 'saving' : 'save') }}
        </button>
      </footer>
    </form>
    <p v-if="error" class="role-message error" role="alert">{{ error }}</p>
    <p v-if="notice" class="role-message" role="status">{{ notice }}</p>
  </section>
</template>

<style scoped>
.user-role-admin { max-width: 760px; }
.role-form {
  border: var(--edge);
  background: var(--tile-surface);
  box-shadow: var(--shadow);
}
.role-form h3 {
  margin: 0;
  padding: 14px clamp(14px, 3vw, 24px);
  border-bottom: var(--edge);
  background: var(--blue);
  font: 900 clamp(18px, 2.8vw, 25px)/1.2 var(--display);
}
.role-fields {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 16px;
  padding: clamp(14px, 3vw, 24px);
}
.role-fields label {
  display: block;
  margin-bottom: 8px;
  font: 700 .875rem/1.3 var(--mono);
}
.field-help { margin: 8px 0 0; color: var(--muted); font-size: .875rem; }
.role-form footer {
  padding: 12px clamp(14px, 3vw, 24px);
  border-top: 2px solid var(--ink);
  background: var(--background);
}
.role-message {
  margin: 16px 0 0;
  padding: 12px 16px;
  border: 2px solid var(--ink);
  background: var(--blue);
  font-weight: 700;
}
.role-message.error { background: var(--orange); }

@media (max-width: 540px) {
  .role-fields { grid-template-columns: minmax(0, 1fr); }
  .role-form .page-action { width: 100%; }
}
</style>
