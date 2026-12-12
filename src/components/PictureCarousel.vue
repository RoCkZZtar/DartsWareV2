<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './PictureCarousel.i18n.json'

const { t, te } = useI18n({ useScope: 'local', messages })

const imageFiles = import.meta.glob<string>('../../assets/main/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = Object.entries(imageFiles)
  .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }))
  .map(([path, src], index) => ({
    path, src, number: index + 1,
    titleKey: 'titles.' + path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')),
  }))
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
    <header class="gallery-heading">
      <h1 id="gallery-title">{{ t('title') }}</h1>
    </header>

    <div
      v-if="images.length"
      ref="collection"
      class="collection"
      @pointerenter="hovered = $event.pointerType === 'mouse'"
      @pointerleave="hovered = false"
      @focusin="focused = true"
      @focusout="onFocusOut"
    >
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
            <img class="main-image" :class="{ 'board-image': image.titleKey === 'titles.am-board' }"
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
          :key="image.path"
          type="button"
          class="thumbnail"
          :aria-label="t('showImage', { number: index + 1 })"
          :aria-current="index === activeIndex ? 'true' : undefined"
          @click="selectImage(index)"
        >
          <span class="thumbnail-image"><img :src="image.src" alt="" draggable="false" /></span>
          <span class="thumbnail-label">{{ imageTitle(image) }}</span>
        </button>
      </nav>
      <p class="sr-only" role="status" :aria-live="rotating ? 'off' : 'polite'" aria-atomic="true">{{ t('status', { number: activeIndex + 1, count: images.length }) }}</p>
    </div>
    <p v-else class="empty-state">{{ t('empty') }}</p>
  </section>
</template>

<style scoped>
.gallery {
  padding-bottom: clamp(32px, 5vw, 72px);
}

.gallery-heading {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 20px;
  padding: clamp(36px, 5vw, 64px) 16px;
  text-align: center;
}

h1 {
  margin: 0;
  font: 650 clamp(42px, 5.3vw, 84px)/1.12 var(--display);
  text-transform: uppercase;
  letter-spacing: .055em;
  color: #f3edff;
  background: linear-gradient(175deg, white 28%, #e0daf0 62%, #ae9cc9);
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.collection {
  position: relative;
  width: min(1120px, calc(100% - clamp(32px, 10vw, 160px)));
  margin: 0 auto;
}

.picture-frame {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background: var(--background);
}
.picture-frame.can-swipe { cursor: grab; touch-action: pan-y pinch-zoom; user-select: none; }
.picture-frame.is-dragging { cursor: grabbing; }

.slide-track {
  display: flex;
  width: 100%;
  aspect-ratio: 3.2;
  max-height: 51vh;
  transition: transform 320ms cubic-bezier(.22,.7,.25,1);
}

.is-dragging .slide-track, .skip-transition { transition: none; }
.slide { flex: 0 0 100%; position: relative; min-width: 0; overflow: hidden; }

.main-image { display: block; width: 100%; height: 100%; object-fit: contain; }
.board-image { object-fit: cover; object-position: 64% center; }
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
}

.caption strong {
  font: 600 clamp(28px, 3vw, 44px)/1.1 var(--display);
  letter-spacing: -.035em;
}

.pagination {
  padding: 14px 5px 5px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(126px, 100%), 1fr));
  gap: clamp(8px, 1.15vw, 16px);
}

.rotation-controls { display: flex; justify-content: flex-end; }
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
.rotation-toggle:hover { color: var(--accent); }
.rotation-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }

.thumbnail {
  min-width: 0;
  padding: 0;
  border: 0;
  color: var(--muted);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.thumbnail-image {
  display: block;
  padding: 3px;
  border: 1px solid var(--line);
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
  padding: 7px 2px 0;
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
  h1 { font-size: clamp(32px, 8.5vw, 46px); letter-spacing: .035em; }
  .collection { width: calc(100% - 24px); }
  .pagination { padding: 10px 2px 5px; }
  .slide-track { aspect-ratio: 1.3; max-height: none; }
  .pagination { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 13px; }
  .thumbnail img { height: clamp(50px, 12vw, 68px); }
  .thumbnail-label { font-size: 11px; }
}

@media (prefers-reduced-motion: reduce) {
  .slide-track { transition-duration: 1ms; }
  .thumbnail img { transition: none; }
}
</style>
