import {
  assertEquals,
  assertStrictEquals,
} from "https://deno.land/std@0.177.0/testing/asserts.ts";

// Definition of the movie type/interface for clarity in tests
interface MockMovie {
  trakt_id: number;
  title: string;
  rated_at: string | null;
  rank: number | null;
  user_rating: number | null;
  // Add other movie properties if they were relevant to sorting, but they aren't for now.
}

// The sorting function extracted from index.ts (or a direct copy)
// In a real scenario, you might import this if you've structured your Edge Function for it.
function sortMoviesForTesting(movies: MockMovie[]): MockMovie[] {
  movies.sort((a, b) => {
    // 1. Sort by rated_at (descending)
    // Movies with rated_at come before those without (nulls effectively last for this property)
    if (a.rated_at && !b.rated_at) return -1;
    if (!a.rated_at && b.rated_at) return 1;
    if (a.rated_at && b.rated_at) {
      // Both have rated_at, compare dates
      const dateA = new Date(a.rated_at).getTime();
      const dateB = new Date(b.rated_at).getTime();
      if (dateA > dateB) return -1; // More recent date comes first
      if (dateA < dateB) return 1;
    }
    // If rated_at is the same (or both null), proceed to next criterion

    // 2. Prioritize unranked movies (rank === null comes first)
    if (a.rank === null && b.rank !== null) return -1;
    if (a.rank !== null && b.rank === null) return 1;
    // If rank status is the same (both unranked or both ranked), proceed

    // 3. Sort by user_rating (descending, nulls effectively last for this property)
    // Movies with user_rating come before those without
    if (a.user_rating !== null && b.user_rating === null) return -1;
    if (a.user_rating === null && b.user_rating !== null) return 1;
    if (a.user_rating !== null && b.user_rating !== null) {
      // Both have user_rating, compare values
      if (a.user_rating > b.user_rating) return -1; // Higher rating comes first
      if (a.user_rating < b.user_rating) return 1;
    }
    // If user_ratings are the same (or both null), they are considered equal

    // 4. Stability / Other movies - by returning 0, original order for equal items is preserved by most sort algos
    return 0;
  });
  return movies;
}

// --- Test Data Base ---
const M1_BASE = { trakt_id: 1, title: "Movie A" };
const M2_BASE = { trakt_id: 2, title: "Movie B" };
const M3_BASE = { trakt_id: 3, title: "Movie C" };
const M4_BASE = { trakt_id: 4, title: "Movie D" };
const M5_BASE = { trakt_id: 5, title: "Movie E" };
const M6_BASE = { trakt_id: 6, title: "Movie F" };

// --- Test Scenarios ---

Deno.test("Scenario 1: Primary Sort (rated_at)", () => {
  const input: MockMovie[] = [
    { ...M1_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 7 },
    { ...M2_BASE, rated_at: "2023-01-03T00:00:00.000Z", rank: null, user_rating: 7 },
    { ...M3_BASE, rated_at: "2023-01-02T00:00:00.000Z", rank: null, user_rating: 7 },
    { ...M4_BASE, rated_at: null, rank: null, user_rating: 8 },
  ];
  const sorted = sortMoviesForTesting([...input]); // Use spread to avoid mutating original test data
  const expectedOrder = [2, 3, 1, 4];
  assertEquals(sorted.map(m => m.trakt_id), expectedOrder);
});

Deno.test("Scenario 2: Secondary Sort (rank - unranked first)", () => {
  const input: MockMovie[] = [
    { ...M1_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: 1, user_rating: 7 },
    { ...M2_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 7 },
    { ...M3_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: 2, user_rating: 8 },
    { ...M4_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 8 },
  ];
  const sorted = sortMoviesForTesting([...input]);
  // Expected: M4 (unranked, R8), M2 (unranked, R7), M3 (ranked, R8), M1 (ranked, R7)
  const expectedOrder = [4, 2, 3, 1];
  assertEquals(sorted.map(m => m.trakt_id), expectedOrder);
});

Deno.test("Scenario 3: Tertiary Sort (user_rating - descending)", () => {
  const input: MockMovie[] = [
    { ...M1_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 7 },
    { ...M2_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 9 },
    { ...M3_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 8 },
    { ...M4_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: null },
  ];
  const sorted = sortMoviesForTesting([...input]);
  // Expected: M2 (R9), M3 (R8), M1 (R7), M4 (R_null)
  const expectedOrder = [2, 3, 1, 4];
  assertEquals(sorted.map(m => m.trakt_id), expectedOrder);
});

Deno.test("Scenario 4: Combination and Stability", () => {
  const M1_S4 = { ...M1_BASE, rated_at: "2023-01-02T00:00:00.000Z", rank: null, user_rating: 8 };
  const M2_S4 = { ...M2_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: 1,    user_rating: 9 };
  const M3_S4 = { ...M3_BASE, rated_at: "2023-01-02T00:00:00.000Z", rank: null, user_rating: 7 };
  const M4_S4 = { ...M4_BASE, rated_at: "2023-01-03T00:00:00.000Z", rank: 2,    user_rating: 8 };
  const M5_S4 = { ...M5_BASE, rated_at: "2023-01-02T00:00:00.000Z", rank: null, user_rating: 8 };
  const M6_S4 = { ...M6_BASE, rated_at: "2023-01-03T00:00:00.000Z", rank: null, user_rating: 10 };
  
  // Input order: M1, M2, M3, M4, M5, M6
  const input: MockMovie[] = [M1_S4, M2_S4, M3_S4, M4_S4, M5_S4, M6_S4];
  const sorted = sortMoviesForTesting([...input]);
  // Expected: M6, M4, M1, M5, M3, M2 (stability for M1 vs M5 means M1 comes first as per input)
  const expectedOrder = [6, 4, 1, 5, 3, 2];
  assertEquals(sorted.map(m => m.trakt_id), expectedOrder);

  // Input order: M5, M2, M3, M4, M1, M6 (M5 before M1)
  const input2: MockMovie[] = [M5_S4, M2_S4, M3_S4, M4_S4, M1_S4, M6_S4];
  const sorted2 = sortMoviesForTesting([...input2]);
  // Expected: M6, M4, M5, M1, M3, M2 (stability for M5 vs M1 means M5 comes first)
  const expectedOrder2 = [6, 4, 5, 1, 3, 2];
  assertEquals(sorted2.map(m => m.trakt_id), expectedOrder2);
});

Deno.test("Scenario 5: Edge Case - Fewer than two movies", () => {
  const m1Single: MockMovie = { ...M1_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 7 };
  let input: MockMovie[] = [m1Single];
  let sorted = sortMoviesForTesting([...input]);
  assertEquals(sorted.map(m => m.trakt_id), [1]);
  assertStrictEquals(sorted[0], m1Single); // Check object reference for single item sort

  input = [];
  sorted = sortMoviesForTesting([...input]);
  assertEquals(sorted.map(m => m.trakt_id), []);
});

Deno.test("Scenario 6: Edge Case - Nulls in user_rating and rated_at", () => {
  const input: MockMovie[] = [
    { ...M1_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: 7 },    // Date, Unranked, R7
    { ...M2_BASE, rated_at: null, rank: null, user_rating: 8 },                          // Null Date, Unranked, R8
    { ...M3_BASE, rated_at: "2023-01-01T00:00:00.000Z", rank: null, user_rating: null }, // Date, Unranked, R_null
    { ...M4_BASE, rated_at: null, rank: 1,    user_rating: 7 },                          // Null Date, Ranked, R7
  ];
  const sorted = sortMoviesForTesting([...input]);
  // Expected:
  // 1. M1 (Date, Unranked, R7)
  // 2. M3 (Date, Unranked, R_null) - same date, same rank, M1's rating is not null, M3's is null
  // 3. M2 (Null Date, Unranked, R8)
  // 4. M4 (Null Date, Ranked, R7)
  const expectedOrder = [1, 3, 2, 4];
  assertEquals(sorted.map(m => m.trakt_id), expectedOrder);
});

Deno.test("Scenario 7: All properties identical (stability check if possible)", () => {
  // Create objects that are identical in terms of sortable properties
  // but different in other ways (e.g. title or original object reference)
  // to see if sort is stable (maintains original relative order).
  // JavaScript's Array.prototype.sort is not guaranteed to be stable by ECMA-262 spec
  // but major engines often implement stable sorts.
  // This test is more of an observation.
  const movieTemplate: Omit<MockMovie, 'trakt_id' | 'title'> = {
      rated_at: "2023-01-01T00:00:00.000Z",
      rank: null,
      user_rating: 8
  };
  const m1Identical = { ...M1_BASE, ...movieTemplate, trakt_id: 101 };
  const m2Identical = { ...M2_BASE, ...movieTemplate, trakt_id: 102 };
  const m3Identical = { ...M3_BASE, ...movieTemplate, trakt_id: 103 };

  const input: MockMovie[] = [m1Identical, m2Identical, m3Identical];
  const sorted = sortMoviesForTesting([...input]);
  // Expect original order due to stability for equal items
  assertEquals(sorted.map(m => m.trakt_id), [101, 102, 103]);
});
