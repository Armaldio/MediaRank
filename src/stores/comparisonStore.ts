import { defineStore } from 'pinia';
import { ref } from 'vue';
import piniaPersistedState from 'pinia-plugin-persistedstate';
import type { Comparison } from '@/services/ranking';

export const useComparisonStore = defineStore('comparisonStore', () => {
  // The reactive array of comparisons
  const comparisons = ref<Comparison[]>([]);

  // Actions
  function setComparisons(newComparisons: Comparison[]) {
    comparisons.value = newComparisons;
  }

  function addComparison(comp: Comparison) {
    comparisons.value.push(comp);
  }

  function clearComparisons() {
    comparisons.value = [];
  }

  function updateComparison(index: number, comp: Comparison) {
    if (index >= 0 && index < comparisons.value.length) {
      comparisons.value[index] = comp;
    }
  }

  return {
    comparisons,
    setComparisons,
    addComparison,
    clearComparisons,
    updateComparison
  };
}, {
  persist: true // pinia-plugin-persistedstate will persist the store
});
