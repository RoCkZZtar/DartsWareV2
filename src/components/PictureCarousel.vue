<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './PictureCarousel.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })

const imageFiles = import.meta.glob<string>('../../assets/main/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const images = Object.entries(imageFiles)
  .sort(([a], [b]) => a.localeCompare(b, 'de', { numeric: true }))
  .map(([path, src], index) => ({ path, src, number: index + 1 }))
const canSwipe = images.length > 1
// Repeat two images at each end so the preview cards stay visible while the loop wraps.
const firstPosition = canSwipe ? 2 : 0
const slides = canSwipe ? [...images.slice(-2), ...images, ...images.slice(0, 2)] : images
const position = ref(firstPosition)
const activeIndex = computed(() => canSwipe
  ? (position.value - firstPosition + images.length) % images.length
  : 0,
)
const slideStep = 0.48
const dragOffset = ref(0)
const dragProgress = ref(0)
const isDragging = ref(false)
const skipTransition = ref(false)
let gesture: { pointerId: number; startX: number; stepWidth: number } | undefined

function move(direction: number) {
  if (gesture) return
  skipTransition.value = false
  position.value = firstPosition + activeIndex.value + direction
}

function selectImage(index: number) {
  if (gesture || index === activeIndex.value) return
  skipTransition.value = false
  position.value = firstPosition + index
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
    stepWidth: frame.clientWidth * slideStep,
  }
  isDragging.value = true
}

function onPointerMove(event: PointerEvent) {
  if (gesture?.pointerId !== event.pointerId) return
  const distance = event.clientX - gesture.startX
  dragOffset.value = Math.max(-gesture.stepWidth, Math.min(distance, gesture.stepWidth))
  dragProgress.value = dragOffset.value / gesture.stepWidth
}

function endDrag(event: PointerEvent) {
  if (gesture?.pointerId !== event.pointerId) return
  const distance = event.clientX - gesture.startX
  const threshold = Math.min(72, Math.max(24, gesture.stepWidth * 0.2))
  gesture = undefined
  isDragging.value = false
  skipTransition.value = false
  dragOffset.value = 0
  dragProgress.value = 0
  if (event.type === 'pointerup' && Math.abs(distance) >= threshold) {
    move(distance < 0 ? 1 : -1)
  }
}

function cardStyle(index: number) {
  const distance = Math.min(1, Math.abs(index - position.value + dragProgress.value))
  return {
    '--depth': distance,
    zIndex: distance < 0.5 || (index === position.value && distance === 0.5) ? 2 : 1,
  }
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
      <p class="eyebrow">{{ t('brand') }}</p>
      <h1 id="gallery-title">{{ t('title') }}</h1>
    </header>

    <template v-if="images.length">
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
            '--slide-step': `${slideStep * 100}%`,
            transform: `translateX(calc(${-position * slideStep * 100}% + ${dragOffset}px))`,
          }"
          @transitionend.self="resetLoopPosition"
        >
          <div
            v-for="(image, index) in slides"
            :key="index"
            class="slide"
            :style="cardStyle(index)"
            :aria-hidden="index !== position"
          >
            <div class="picture-card">
              <img :src="image.src" :alt="t('imageAlt', { number: image.number })" draggable="false" />
            </div>
          </div>
        </div>
      </div>

      <nav v-if="canSwipe" class="pagination" :aria-label="t('selectImage')">
        <button
          v-for="(image, index) in images"
          :key="image.path"
          type="button"
          class="dot-button"
          :aria-label="t('showImage', { number: index + 1 })"
          :aria-current="index === activeIndex ? 'true' : undefined"
          @click="selectImage(index)"
        ><span></span></button>
      </nav>
      <p class="sr-only" role="status" aria-atomic="true">{{ t('status', { number: activeIndex + 1, count: images.length }) }}</p>
    </template>
    <p v-else class="empty-state">{{ t('empty') }}</p>
  </section>
</template>

<style scoped>
.gallery {
  width: min(100%, 1120px);
  margin: 0 auto;
  padding: clamp(20px, 4vw, 48px);
}

.gallery-heading {
  margin-bottom: 22px;
}

.eyebrow {
  margin: 0 0 6px;
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: clamp(26px, 4vw, 38px);
  font-weight: 700;
  letter-spacing: -0.045em;
}

.picture-frame {
  --card-width: 76%;
  --card-radius: 18px;
  overflow: clip;
  padding-block: 8px 18px;
}

.picture-frame.can-swipe {
  cursor: grab;
  touch-action: pan-y pinch-zoom;
  user-select: none;
}

.picture-frame.is-dragging {
  cursor: grabbing;
}

.slide-track {
  position: relative;
  display: flex;
  width: 100%;
  aspect-ratio: 16 / 10;
  max-height: 65vh;
  transition: transform 280ms cubic-bezier(0.22, 0.65, 0.36, 1);
}

.can-swipe .slide-track {
  left: calc((100% - var(--card-width)) / 2);
  aspect-ratio: 2 / 1;
}

.is-dragging .slide-track,
.is-dragging .picture-card,
.skip-transition,
.skip-transition .picture-card {
  transition: none;
}

.slide {
  position: relative;
  flex: 0 0 100%;
  min-width: 0;
}

.can-swipe .slide {
  flex-basis: var(--card-width);
  margin-right: calc(var(--slide-step) - var(--card-width));
}

.picture-card {
  height: 100%;
  overflow: hidden;
  border-radius: var(--card-radius);
  background: #17241d;
  box-shadow: 0 6px 16px rgb(23 36 29 / 24%);
  filter: brightness(calc(1 - var(--depth) * 0.2));
  transform: scale(calc(1 - var(--depth) * 0.15));
  transition: transform 280ms cubic-bezier(0.22, 0.65, 0.36, 1), filter 280ms ease;
}

.slide img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

button:focus-visible {
  outline: 3px solid #6dab7e;
  outline-offset: 3px;
}

.pagination {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 2px;
}

.dot-button {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.dot-button span {
  width: 8px;
  height: 8px;
  border-radius: 8px;
  background: #b6c4b8;
  transition: width 180ms ease, background-color 180ms ease;
}

.dot-button[aria-current] span { width: 24px; background: var(--accent); }
.dot-button:hover span { background: var(--accent); }
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.empty-state { color: #647064; }

@media (max-width: 600px) {
  .gallery { padding: 24px 16px; }
  .gallery-heading { margin-bottom: 16px; }
  .picture-frame {
    --card-width: 78%;
    --card-radius: 12px;
  }
  .slide-track { aspect-ratio: 4 / 3; }
  .can-swipe .slide-track { aspect-ratio: 5 / 3; }
}

@media (prefers-reduced-motion: reduce) {
  .slide-track, .picture-card { transition-duration: 1ms; }
  .dot-button span { transition: none; }
}
</style>
