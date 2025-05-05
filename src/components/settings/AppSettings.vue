<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useUserPreferencesStore } from '../../stores/userPreferences'

const preferencesStore = useUserPreferencesStore()
const theme = ref(preferencesStore.theme)
const isSaving = ref(false)

onMounted(() => {
  theme.value = preferencesStore.theme
})

async function saveSettings() {
  isSaving.value = true
  preferencesStore.theme = theme.value
  await preferencesStore.savePreferences()
  isSaving.value = false
}
</script>

<template>
  <div class="app-settings">
    <h2 class="settings-title">Application Settings</h2>
    
    <div class="form-group">
      <label>Theme</label>
      <div class="theme-options">
        <label class="theme-option">
          <input 
            type="radio"
            v-model="theme"
            value="dark"
            name="theme"
          />
          <span class="option-label">Dark</span>
        </label>
        
        <label class="theme-option">
          <input 
            type="radio"
            v-model="theme"
            value="light"
            name="theme"
          />
          <span class="option-label">Light</span>
        </label>
      </div>
    </div>
    
    <div class="settings-actions">
      <button 
        class="btn btn-primary" 
        @click="saveSettings" 
        :disabled="isSaving"
      >
        <span v-if="isSaving">Saving...</span>
        <span v-else>Save Settings</span>
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-settings {
  background-color: var(--color-surface);
  border-radius: var(--border-radius-md);
  padding: var(--spacing-3);
  box-shadow: var(--shadow-sm);
  margin-bottom: var(--spacing-3);
}

.settings-title {
  font-size: 1.5rem;
  margin-bottom: var(--spacing-3);
  color: var(--color-primary);
}

.form-group {
  margin-bottom: var(--spacing-3);
  
  label {
    display: block;
    margin-bottom: var(--spacing-2);
    font-weight: 500;
  }
}

.theme-options {
  display: flex;
  gap: var(--spacing-2);
}

.theme-option {
  display: flex;
  align-items: center;
  cursor: pointer;
  padding: var(--spacing-1) var(--spacing-2);
  background-color: var(--color-surface-variant);
  border-radius: var(--border-radius-sm);
  transition: background-color var(--transition-fast);
  
  &:hover {
    background-color: rgba(120, 86, 255, 0.1);
  }
  
  input {
    margin-right: var(--spacing-1);
  }
  
  .option-label {
    font-size: 0.875rem;
  }
}
</style>