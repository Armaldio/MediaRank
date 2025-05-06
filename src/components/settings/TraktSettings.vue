<script setup lang="ts">
import { ref, computed } from "vue";
import { useUserPreferencesStore } from "../../stores/userPreferences";
import traktService from "../../services/trakt";
import { format, parseISO } from "date-fns";

const preferencesStore = useUserPreferencesStore();
const isConnecting = ref(false);
const isSyncing = ref(false);

const lastSyncDate = computed(() => {
  if (!preferencesStore.lastSyncDate) return "Never";
  return format(parseISO(preferencesStore.lastSyncDate), "MMM d, yyyy h:mm a");
});

const isConnected = computed(() => {
  console.log("preferencesStore", preferencesStore);
  // Check if the trakt_linked_at field is populated in the user preferences store
  return !!preferencesStore.lastSyncDate;
});

async function connectTrakt() {
  isConnecting.value = true;
  try {
    const authUrl = traktService.getAuthUrl();
    window.location.href = authUrl;
  } catch (error) {
    console.error("Error starting Trakt.tv connection:", error);
  } finally {
    isConnecting.value = false;
  }
}

import rankingService from "../../services/ranking";

import { useToast } from "vue-toastification";
const toast = useToast();

async function syncWatchHistory() {
  const userId = preferencesStore.user?.id;
  if (!userId) {
    toast.error("You must be logged in to sync your watch history.");
    return;
  }
  if (!isConnected.value) {
    await connectTrakt();
    return;
  }

  isSyncing.value = true;
  try {
    await rankingService.syncAllUserData(userId);
  } finally {
    isSyncing.value = false;
  }
}

import { useMovieStore } from "@/stores/movieStore";

async function disconnect() {
  isConnecting.value = true;
  try {
    const ok = await preferencesStore.clearTraktCredentials();
    if (ok) {
      useMovieStore().clearMovies();
      toast.success("Disconnected from Trakt and cleared local movies.");
    } else {
      toast.error("Failed to disconnect Trakt account.");
    }
  } catch (e) {
    toast.error("Unexpected error during disconnect.");
  } finally {
    isConnecting.value = false;
  }
}
</script>

<template>
  <div class="trakt-settings">
    <h2 class="settings-title">Trakt.tv Integration</h2>
    <p class="settings-description">
      Connect your Trakt.tv account to import your watched movies for ranking.
    </p>

    <div class="connection-status" :class="{ connected: isConnected }">
      <div
        class="status-indicator"
        :aria-label="isConnected ? 'Connected' : 'Not Connected'"
      ></div>
      <span class="status-text">{{
        isConnected ? "Connected" : "Not Connected"
      }}</span>
    </div>

    <div class="sync-info">
      <p>
        Last synchronized: <span>{{ lastSyncDate }}</span>
      </p>
    </div>

    <div class="settings-actions">
      <button
        v-if="!isConnected"
        class="btn btn-primary"
        @click="connectTrakt"
        :disabled="isConnecting"
      >
        <span v-if="isConnecting">Connecting...</span>
        <span v-else>Connect Trakt.tv</span>
      </button>

      <template v-else>
        <button
          class="btn btn-accent"
          @click="syncWatchHistory"
          :disabled="isSyncing"
        >
          <span v-if="isSyncing">Syncing...</span>
          <span v-else>Sync Watch History</span>
        </button>

        <button class="btn btn-secondary" @click="disconnect">
          Disconnect
        </button>
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.trakt-settings {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  padding: var(--spacing-3);
  box-shadow: var(--shadow-sm);
  margin-bottom: var(--spacing-3);
}

.settings-title {
  font-size: 1.5rem;
  margin-bottom: var(--spacing-1);
  color: var(--color-primary);
}

.settings-description {
  margin-bottom: var(--spacing-3);
  color: var(--color-text-secondary);
}

.connection-status {
  display: flex;
  align-items: center;
  gap: var(--spacing-2);
  margin-bottom: var(--spacing-3);
  padding: var(--spacing-2);
  background-color: var(--color-surface-variant);
  border-radius: var(--border-radius-sm);

  .status-indicator {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background-color: var(--color-error);
  }

  .status-text {
    font-size: 0.875rem;
    color: var(--color-text-secondary);
  }

  &.connected {
    .status-indicator {
      background-color: var(--color-success);
    }

    .status-text {
      color: var(--color-text);
    }
  }
}

.sync-info {
  margin-bottom: var(--spacing-3);
  padding: var(--spacing-2);
  background-color: var(--color-surface-variant);
  border-radius: var(--border-radius-sm);

  p {
    font-size: 0.875rem;
    color: var(--color-text-secondary);

    span {
      color: var(--color-text);
      font-weight: 500;
    }
  }
}

.settings-actions {
  display: flex;
  gap: var(--spacing-2);
  flex-direction: column;

  @media (min-width: 640px) {
    flex-direction: row;
  }
}
</style>
