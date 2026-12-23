<script setup lang="ts">
import { computed, ref } from 'vue'
import { floppyMessages } from '@/services/floppy'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/auth'
import { useRankingStore } from '@/stores/ranking'

const auth = useAuthStore()
const ranking = useRankingStore()
const token = ref('')
const saving = ref(false)
const failure = ref('')

const connected = computed(
  () => ranking.syncedAt !== null && !['not_connected', 'bad_token'].includes(ranking.error ?? ''),
)

async function saveToken(value: string | null) {
  saving.value = true
  failure.value = ''
  const { error } = await supabase
    .from('user_preferences')
    .upsert({ user_id: auth.user!.id, floppy_token: value }, { onConflict: 'user_id' })
  saving.value = false
  if (error) {
    failure.value = 'Could not save'
    return
  }
  token.value = ''
  await ranking.sync({ force: true })
}

function disconnect() {
  ranking.syncedAt = null
  ranking.movies = []
  void saveToken(null)
}

function exportCsv() {
  const quote = (text: string) => `"${text.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const lines = ranking.ranked.map((m, i) =>
    [i + 1, quote(m.title), m.year ?? '', m.score ?? '', m.value.toFixed(2), m.matches].join(','),
  )
  const csv = ['rank,title,year,floppy_rating,value,matches', ...lines].join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  link.download = 'movierank.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}
</script>

<template>
  <section class="stack">
    <div class="panel">
      <h2>Floppy</h2>
      <form class="stack" @submit.prevent="saveToken(token.trim())">
        <input
          v-model="token"
          class="input"
          type="password"
          autocomplete="off"
          :placeholder="connected ? 'New API token' : 'API token'"
          aria-label="Floppy API token"
          required
        />
        <button class="button" :disabled="saving || !token.trim()">
          {{ connected ? 'Replace token' : 'Connect' }}
        </button>
      </form>
      <p v-if="failure || ranking.error" role="alert">
        {{ failure || floppyMessages[ranking.error!] }}
      </p>
      <template v-if="connected">
        <dl class="stats">
          <div>
            <dt>Films</dt>
            <dd>{{ ranking.movies.length }}</dd>
          </div>
          <div>
            <dt>Matches</dt>
            <dd>{{ ranking.matches.length }}</dd>
          </div>
          <div>
            <dt>Synced</dt>
            <dd>{{ new Date(ranking.syncedAt!).toLocaleTimeString() }}</dd>
          </div>
        </dl>
        <button class="button" :disabled="ranking.syncing" @click="ranking.sync({ force: true })">
          {{ ranking.syncing ? 'Syncing…' : 'Sync now' }}
        </button>
        <button class="button ghost" @click="disconnect">Disconnect</button>
      </template>
    </div>

    <div class="panel">
      <h2>{{ auth.user?.email }}</h2>
      <button class="button ghost" :disabled="!ranking.movies.length" @click="exportCsv">
        Export CSV
      </button>
      <button class="button ghost" @click="auth.signOut()">Sign out</button>
    </div>
  </section>
</template>
