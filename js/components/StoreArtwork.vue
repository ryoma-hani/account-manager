<template>
  <img
    v-if="imageUrl && failedUrl !== imageUrl"
    class="store-artwork"
    :src="imageUrl"
    alt=""
    loading="lazy"
    decoding="async"
    referrerpolicy="no-referrer"
    @error="failedUrl = imageUrl"
  />
  <slot v-else />
</template>

<script>
import { safeAppStoreIconUrl } from '../utils/app-store-url.js';

export default {
  props: { src: String },
  data: () => ({ failedUrl: '' }),
  computed: {
    imageUrl() {
      return safeAppStoreIconUrl(this.src);
    },
  },
};
</script>
