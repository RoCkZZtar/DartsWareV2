<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './PictureCarousel.i18n.json'

defineProps<{ teams?: { id: string; label: string }[] }>()
const { t, te } = useI18n({ useScope: 'local', messages })

const imageFiles = import.meta.glob<string>([
  '../../assets/main/*.{jpg,jpeg,png,webp,avif}',
  '!../../assets/main/bild[1-5].jpg',
], {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = Object.entries(imageFiles)
  .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }))
  .flatMap(([path, src]) => {
    const name = path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.'))
    const views = name === 'am-board' ? [name, 'bull', 'flight'] : [name]
    return views.map(view => ({ path, src, view, titleKey: 'titles.' + view }))
  })
  .map((image, index) => ({ ...image, number: index + 1 }))
const canSwipe = images.length > 1
const firstPosition = canSwipe ? 1 : 0
const slides = canSwipe ? [...images.slice(-1), ...images, images[0]!] : images
const position = ref(firstPosition)
const activeIndex = computed(() => canSwipe
  ? (position.value - firstPosition + images.length) % images.length
  : 0,
)
const dragOffset = ref(0)
const isDragging = ref(false)
const skipTransition = ref(false)
let gesture: { pointerId: number; startX: number; stepWidth: number } | undefined
const rotationInterval = 5000
const paused = ref(false)
const hovered = ref(false)
const focused = ref(false)
const pageHidden = ref(document.hidden)
const reducedMotion = ref(false)
const inView = ref(true)
const collection = ref<HTMLElement>()
const rotating = computed(() => canSwipe && !paused.value && !hovered.value &&
  !focused.value && !isDragging.value && !pageHidden.value &&
  !reducedMotion.value && inView.value)
let rotationTimer: ReturnType<typeof setTimeout> | undefined
let motionPreference: MediaQueryList | undefined
let visibilityObserver: IntersectionObserver | undefined

function scheduleRotation() {
  clearTimeout(rotationTimer)
  if (rotating.value) {
    rotationTimer = setTimeout(() => move(1), rotationInterval)
  }
}

function syncVisibility() {
  pageHidden.value = document.hidden
}

function syncMotionPreference() {
  reducedMotion.value = motionPreference?.matches ?? false
}

function onFocusOut(event: FocusEvent) {
  focused.value = (event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)
}

watch(rotating, scheduleRotation)
onMounted(() => {
  motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  syncMotionPreference()
  motionPreference?.addEventListener('change', syncMotionPreference)
  document.addEventListener('visibilitychange', syncVisibility)
  if (collection.value && typeof IntersectionObserver !== 'undefined') {
    visibilityObserver = new IntersectionObserver(([entry]) => {
      inView.value = entry?.isIntersecting ?? false
    })
    visibilityObserver.observe(collection.value)
  }
  scheduleRotation()
})
onUnmounted(() => {
  clearTimeout(rotationTimer)
  visibilityObserver?.disconnect()
  motionPreference?.removeEventListener('change', syncMotionPreference)
  document.removeEventListener('visibilitychange', syncVisibility)
})

function move(direction: number) {
  if (gesture) return
  skipTransition.value = false
  position.value = firstPosition + activeIndex.value + direction
  scheduleRotation()
}

function selectImage(index: number) {
  if (gesture || index === activeIndex.value) return
  skipTransition.value = false
  position.value = firstPosition + index
  scheduleRotation()
}

function resetLoopPosition() {
  if (position.value < firstPosition || position.value >= firstPosition + images.length) {
    skipTransition.value = true
    position.value = firstPosition + activeIndex.value
  }
}

function onKeydown(event: KeyboardEvent) {
  if (!canSwipe) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    move(event.key === 'ArrowLeft' ? -1 : 1)
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault()
    selectImage(event.key === 'Home' ? 0 : images.length - 1)
  }
}

function onPointerDown(event: PointerEvent) {
  if (!canSwipe || gesture || !event.isPrimary || event.button !== 0) return
  const frame = event.currentTarget as HTMLElement
  frame.setPointerCapture(event.pointerId)
  resetLoopPosition()
  gesture = {
    pointerId: event.pointerId,
    startX: event.clientX,
    stepWidth: frame.clientWidth,
  }
  isDragging.value = true
}

function onPointerMove(event: PointerEvent) {
  if (gesture?.pointerId !== event.pointerId) return
  const distance = event.clientX - gesture.startX
  dragOffset.value = Math.max(-gesture.stepWidth, Math.min(distance, gesture.stepWidth))
}

function endDrag(event: PointerEvent) {
  if (gesture?.pointerId !== event.pointerId) return
  const distance = event.clientX - gesture.startX
  const threshold = Math.min(72, Math.max(24, gesture.stepWidth * 0.2))
  gesture = undefined
  isDragging.value = false
  skipTransition.value = false
  dragOffset.value = 0
  if (event.type === 'pointerup' && Math.abs(distance) >= threshold) {
    move(distance < 0 ? 1 : -1)
  }
}

function imageTitle(image: typeof images[number]) {
  return te(image.titleKey) ? t(image.titleKey) : t('imageAlt', { number: image.number })
}
</script>

<template>
  <section
    class="gallery"
    aria-labelledby="gallery-title"
    :aria-roledescription="t('carousel')"
    @keydown="onKeydown"
  >
    <div
      v-if="images.length"
      ref="collection"
      class="collection"
      @pointerenter="hovered = $event.pointerType === 'mouse'"
      @pointerleave="hovered = false"
      @focusin="focused = true"
      @focusout="onFocusOut"
    >
      <header class="gallery-heading">
        <p class="rubric">{{ t('local') }}</p>
        <h1 id="gallery-title">{{ t('title') }}</h1>
      </header>
      <aside class="club-index">
        <h2>{{ t('teams') }}</h2>
        <a v-for="team in teams" :key="team.id" :href="'/#' + team.id">
          {{ team.label }} <span aria-hidden="true">&rarr;</span>
        </a>
        <a class="results-link" href="/ergebnisse">{{ t('tables') }} <span aria-hidden="true">&rarr;</span></a>
      </aside>
      <div
        class="picture-frame"
        :class="{ 'can-swipe': canSwipe, 'is-dragging': isDragging }"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="endDrag"
        @pointercancel="endDrag"
        @lostpointercapture="endDrag"
      >
        <div
          class="slide-track"
          :class="{ 'skip-transition': skipTransition }"
          :style="{
            transform: `translateX(calc(${-position * 100}% + ${dragOffset}px))`,
          }"
          @transitionend.self="resetLoopPosition"
        >
          <div
            v-for="(image, index) in slides"
            :key="index"
            class="slide"
            :aria-hidden="index !== position"
          >
            <img class="main-image" :class="image.view"
              :src="image.src" :alt="t('imageAlt', { number: image.number })" draggable="false" />
            <div class="caption">
              <strong>{{ imageTitle(image) }}</strong>
            </div>
          </div>
        </div>
      </div>

      <div v-if="canSwipe" class="rotation-controls">
        <button
          type="button"
          class="rotation-toggle"
          :aria-label="paused ? t('resumeRotation') : t('pauseRotation')"
          :aria-pressed="paused"
          @click="paused = !paused"
        >{{ paused ? t('resumeRotation') : t('pauseRotation') }}</button>
      </div>
      <nav v-if="canSwipe" class="pagination" :aria-label="t('selectImage')">
        <button
          v-for="(image, index) in images"
          :key="image.titleKey"
          type="button"
          class="thumbnail"
          :aria-label="t('showImage', { number: index + 1 })"
          :aria-current="index === activeIndex ? 'true' : undefined"
          @click="selectImage(index)"
        >
          <span class="thumbnail-image"><img :class="image.view" :src="image.src" alt="" draggable="false" /></span>
          <span class="thumbnail-label">{{ imageTitle(image) }}</span>
        </button>
      </nav>
      <p class="sr-only" role="status" :aria-live="rotating ? 'off' : 'polite'" aria-atomic="true">{{ t('status', { number: activeIndex + 1, count: images.length }) }}</p>
    </div>
    <div v-else class="empty-state"><h1 id="gallery-title">{{ t('title') }}</h1>{{ t('empty') }}</div>
  </section>
</template>

<style scoped>
.gallery {
  width: min(1200px, calc(100% - clamp(24px, 7vw, 112px)));
  margin: clamp(20px, 4vw, 50px) auto;
}

.collection {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(190px, 1fr);
  grid-template-areas: "title title" "photo index" "thumbs index";
  gap: 16px clamp(20px, 3vw, 44px);
}

.gallery-heading { grid-area: title; border-bottom: 2px solid currentColor; padding-bottom: 16px; }
.rubric { color: var(--accent); margin: 0 0 6px; font: bold 13px/1.3 var(--mono); text-transform: uppercase; letter-spacing: .12em; }
h1 { margin: 0; font: bold italic clamp(60px, 8vw, 114px)/.95 var(--display); letter-spacing: -.065em; }
.club-index { grid-area: index; align-self: start; border-top: 5px solid var(--accent); }
.club-index h2 { font: bold clamp(24px, 3vw, 38px)/1.1 var(--display); margin: 16px 0; }
.club-index a { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 48px; border-top: 1px solid var(--line); color: inherit; text-decoration: none; font-weight: 600; }
.club-index span, .club-index .results-link { color: var(--accent); }
.club-index a:hover { text-decoration: underline; }
.club-index a:focus-visible { outline: 2px solid var(--accent); }
.picture-frame {
  grid-area: photo;
  position: relative;
  overflow: hidden;
  isolation: isolate;
  min-width: 0;
  aspect-ratio: 2.45;
  background: var(--tile-surface);
}
.picture-frame.can-swipe { cursor: grab; touch-action: pan-y pinch-zoom; user-select: none; }
.picture-frame.is-dragging { cursor: grabbing; }

.slide-track {
  position: absolute;
  inset: 0;
  display: flex;
  width: 100%;
  height: 100%;
  transition: transform 320ms cubic-bezier(.22,.7,.25,1);
}

.is-dragging .slide-track, .skip-transition { transition: none; }
.slide { flex: 0 0 100%; position: relative; min-width: 0; overflow: hidden; }

.main-image { display: block; width: 100%; height: 100%; object-fit: contain; }
.main-image:is(.am-board, .bull, .flight) { object-fit: cover; }
img.bull { object-position: left bottom; transform: scale(2.4); transform-origin: 12% 90%; }
img.flight { object-position: right top; transform: scale(2); transform-origin: 94% 16%; }
.caption {
  position: absolute;
  inset: auto 0 0;
  display: grid;
  align-content: end;
  gap: 6px;
  min-height: 48%;
  padding: clamp(20px, 2.7vw, 40px);
  background: linear-gradient(transparent, rgb(8 7 15 / 90%));
  pointer-events: none;
  color: white;
}

.caption strong {
  font: 600 clamp(28px, 3vw, 44px)/1.1 var(--display);
  letter-spacing: -.035em;
}

.pagination {
  grid-area: thumbs;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(126px, 100%), 1fr));
  gap: clamp(8px, 1.15vw, 16px);
}

.rotation-controls { grid-area: photo; align-self: start; justify-self: end; margin: 14px; z-index: 1; }
.rotation-controls button { border-radius: 2px; background: #201f1be6; color: white; padding-inline: 16px; }
.rotation-toggle {
  min-height: 44px;
  padding: 8px 10px;
  border: 0;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.rotation-toggle:hover { text-decoration: underline; }
.rotation-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

.thumbnail {
  min-width: 0;
  padding: 0;
  border: 0;
  color: var(--muted);
  background: var(--tile-surface);
  border-radius: 0;
  overflow: hidden;
  text-align: left;
  cursor: pointer;
}

.thumbnail-image {
  overflow: hidden;
  display: block;
  padding: 0;
  border-bottom: 2px solid var(--line);
  background: var(--background);
}

.thumbnail img {
  display: block;
  width: 100%;
  height: clamp(55px, 6vw, 88px);
  object-fit: cover;
  opacity: .73;
  transition: opacity 160ms ease;
}

.thumbnail-label {
  display: block;
  padding: 9px 12px 12px;
  font-size: 12px;
  font-weight: 600;
}

.thumbnail:hover img, .thumbnail[aria-current] img { opacity: 1; }
.thumbnail[aria-current] .thumbnail-image { border-color: var(--accent); }
.thumbnail[aria-current] { color: var(--accent); }
.thumbnail:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.empty-state { text-align: center; color: var(--muted); }

@media (max-width: 600px) {
  .collection {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "title" "photo" "thumbs" "index";
  }
  .picture-frame { aspect-ratio: 1.4; min-height: 0; }
  .pagination { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .thumbnail img { height: clamp(50px, 12vw, 68px); }
  .thumbnail-label { font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  .slide-track { transition-duration: 1ms; }
  .thumbnail img { transition: none; }
}
</style>
