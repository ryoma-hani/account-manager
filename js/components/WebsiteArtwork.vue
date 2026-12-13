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
import { safeUrl } from '../utils/ledger.js';

export default {
  props: { url: String },
  data: () => ({ failedUrl: '' }),
  computed: {
    imageUrl() {
      const address = safeUrl(this.url);
      if (!address) return '';
      const url = new URL(address);
      const host = url.hostname;
      if (url.protocol !== 'https:' || url.port ||
          !/\.[a-z][a-z0-9-]+$/i.test(host) ||
          /\.(?:example|invalid|internal|local|localhost|onion|test)$/i.test(host)) return '';
      return new URL('/favicon.ico', url.origin).href;
    },
  },
};
</script>
