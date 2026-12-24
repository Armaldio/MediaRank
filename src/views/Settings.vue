<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import SyncProgress from '@/components/SyncProgress.vue'
import { kindLabels, kindOf } from '@/lib/kind'
import { isValued } from '@/lib/rating'
import { fromFile, toFile } from '@/lib/transfer'
import { floppyMessages } from '@/services/floppy'
import { supabase } from '@/services/supabase'
import { useAuthStore } from '@/stores/auth'
import { useRankingStore } from '@/stores/ranking'

const auth = useAuthStore()
const ranking = useRankingStore()
const url = ref('')
const token = ref('')
const saving = ref(false)
const failure = ref('')

const connected = computed(
  () => ranking.syncedAt !== null && !['not_connected', 'bad_token'].includes(ranking.error ?? ''),
)

onMounted(async () => {
  const { data } = await supabase.from('user_preferences').select('floppy_url').maybeSingle()
  url.value ||= data?.floppy_url ?? ''
})

async function save(changes: { floppy_url?: string | null; floppy_token?: string | null }) {
  saving.value = true
  failure.value = ''
  const { error } = await supabase
    .from('user_preferences')
    .upsert({ user_id: auth.user!.id, ...changes }, { onConflict: 'user_id' })
  saving.value = false
  if (error) {
    failure.value = 'Could not save'
    return
  }
  token.value = ''
  await ranking.sync({ force: true })
}

/** An empty token keeps the saved one. */
function connect() {
  const value = token.value.trim()
  void save({ floppy_url: url.value.trim() || null, ...(value && { floppy_token: value }) })
}

function disconnect() {
  ranking.syncedAt = null
  ranking.movies = []
  url.value = ''
  void save({ floppy_url: null, floppy_token: null })
}

const counts = computed(() =>
  ranking.kinds.map((kind) => ({
    label: kindLabels[kind],
    total: ranking.movies.filter((m) => kindOf(m.id) === kind).length,
  })),
)

function download(name: string, type: string, content: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
}

const fileInput = ref<HTMLInputElement>()
const imported = ref('')

async function importDuels(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const count = ranking.importMatches(fromFile(await file.text()))
    imported.value = `${count} duels imported`
  } catch {
    imported.value = 'Not a duel file'
  }
  // Lets the same file be picked again.
  input.value = ''
}

function exportCsv() {
  const quote = (text: string) => `"${text.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const lines = ranking.ranked.map((m, i) =>
    [kindOf(m.id), i + 1, quote(m.title), m.year ?? '', m.score ?? '', isValued(m) ? m.value.toFixed(2) : '', m.matches].join(','),
  )
  const csv = ['type,overall_rank,title,year,floppy_rating,value,matches', ...lines].join('\n')
  download('movierank.csv', 'text/csv', csv)
}
</script>

<template>
  <section class="stack">
    <div class="panel">
      <h2>Floppy</h2>
      <form class="stack" @submit.prevent="connect">
        <input
          v-model="url"
          class="input"
          type="url"
          autocapitalize="off"
          placeholder="https://floppy.example.com"
          aria-label="Floppy URL"
        />
        <input
          v-model="token"
          class="input"
          type="password"
          autocomplete="off"
          :placeholder="connected ? 'New API token' : 'API token'"
          aria-label="Floppy API token"
          :required="!connected"
        />
        <button class="button" :disabled="saving || (!connected && !token.trim())">
          {{ connected ? 'Save' : 'Connect' }}
        </button>
      </form>
      <p v-if="failure || ranking.error" role="alert">
        {{ failure || floppyMessages[ranking.error!] }}
      </p>
      <template v-if="connected">
        <dl class="stats">
          <div v-for="count in counts" :key="count.label">
            <dt>{{ count.label }}</dt>
            <dd>{{ count.total }}</dd>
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
        <button v-if="!ranking.syncing" class="button" @click="ranking.sync({ force: true })">
          Sync now
        </button>
        <button class="button ghost" @click="disconnect">Disconnect</button>
      </template>
      <SyncProgress v-if="ranking.syncing" />
    </div>

    <label class="panel toggle">
      Hide scores
      <input v-model="ranking.hideScores" type="checkbox" role="switch" />
    </label>

    <div class="panel">
      <h2>{{ auth.user?.email }}</h2>
      <button class="button ghost" :disabled="!ranking.movies.length" @click="exportCsv">
        Export CSV
      </button>
      <button
        class="button ghost"
        :disabled="!ranking.matches.length"
        @click="download('movierank-duels.json', 'application/json', toFile(ranking.matches))"
      >
        Export duels
      </button>
      <button class="button ghost" @click="fileInput?.click()">Import duels</button>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="importDuels" />
      <p v-if="imported" role="status">{{ imported }}</p>
      <button class="button ghost" @click="auth.signOut()">Sign out</button>
    </div>
  </section>
</template>
