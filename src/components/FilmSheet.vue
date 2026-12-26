<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Poster from './Poster.vue'
import SheetMemory from './SheetMemory.vue'
import { reminder } from '@/lib/memory'
import { isValued, type RankedMovie } from '@/lib/rating'
import type { Details } from '@/services/floppy'
import { useRankingStore } from '@/stores/ranking'

const props = defineProps<{ film: RankedMovie; details?: Details; choosable?: boolean; rankable?: boolean; nested?: boolean }>()
const emit = defineEmits<{ close: []; choose: []; rank: [] }>()
const ranking = useRankingStore()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())

const date = (value: string) => new Date(value).toLocaleDateString()

const facts = computed(() => {
  const d = props.details
  if (!d) return []
  return [
    ['Finished', d.watched.map(date).join(', ')],
    [
      'From seasons',
      !ranking.hideScores && Math.abs(props.film.seasonShift) >= 0.05
        ? `${props.film.seasonShift > 0 ? '+' : '−'}${Math.abs(props.film.seasonShift).toFixed(1)}`
        : '',
    ],
    ['Seasons', d.seasons ? String(d.seasons) : ''],
    ['Episodes', d.episodes ? String(d.episodes) : ''],
    ['Chapters', d.chapters ? String(d.chapters) : ''],
    ['Players', d.players ?? ''],
    ['Play time', d.playtime ? `${d.playtime} min` : ''],
    ['Designers', d.designers.join(', ')],
    ['Publishers', d.publishers.join(', ')],
    ['Time to beat', d.hoursToBeat ? `${d.hoursToBeat} h` : ''],
    ['Platforms', d.platforms.join(', ')],
    ['Companies', d.companies.join(', ')],
    ['Themes', d.themes.join(', ')],
    ['Director', d.directors.join(', ')],
    ['Writer', d.writers.join(', ')],
    ['Released', d.releaseDate ? date(d.releaseDate) : ''],
    ['Country', d.country ?? ''],
    ['Language', d.languages.join(', ')],
    ['Studios', d.studios.join(', ')],
    ['Collection', d.collection ?? ''],
    ['Rated', d.certification ?? ''],
    [
      'Public score',
      d.publicScore === null || ranking.hideScores ? '' : String(d.publicScore),
    ],
  ].filter(([, value]) => value)
})
</script>

<template>
  <dialog ref="dialog" class="sheet" @close="emit('close')">
    <div class="sheet-body">
      <header class="hero" :class="{ plain: !details?.backdrop }">
        <img v-if="details?.backdrop" class="hero-art" :src="details.backdrop" alt="" />
        <div class="hero-content">
          <div class="sheet-poster"><Poster :src="film.poster" :title="film.title" /></div>
          <div>
            <h2>{{ film.title }}</h2>
            <p class="meta">
              {{
                [
                  film.year,
                  details?.runtime,
                  !ranking.hideScores && isValued(film) && film.value.toFixed(1),
                  !ranking.hideScores && film.score !== null && `★ ${film.score}`,
                ]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </p>
            <p class="meta">{{ reminder(film) }}</p>
            <ul class="chips">
              <li v-for="genre in details?.genres" :key="genre">{{ genre }}</li>
            </ul>
          </div>
        </div>
      </header>
      <template v-if="details">
        <blockquote v-for="note in details.notes" :key="note">{{ note }}</blockquote>
        <p>{{ details.synopsis }}</p>
        <SheetMemory :film="film" />
        <ul v-if="details.cast.length" class="cast">
          <li v-for="person in details.cast" :key="person.name">
            <div class="cast-photo"><Poster :src="person.image" :title="person.name" /></div>
            <span>{{ person.name }}</span>
            <span class="muted">{{ person.role }}</span>
          </li>
        </ul>
        <dl class="facts">
          <template v-for="[label, value] in facts" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </template>
        </dl>
      </template>
    </div>
    <footer class="actions">
      <button class="button ghost" @click="dialog?.close()">
        {{ nested ? 'Back' : 'Close' }}
      </button>
      <button v-if="choosable" class="button" @click="emit('choose')">Choose</button>
      <button v-if="rankable" class="button" :class="{ ghost: choosable }" @click="emit('rank')">
        Rank
      </button>
    </footer>
  </dialog>
</template>
