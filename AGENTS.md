# AGENTS.md

## Stack
Vue3.5, Typescript (strict), Vue router 5.5.3, Vitest, Vuetify 3, Mapbox, Pinia

## Commands
`npm run dev`: run the dev server
`npm run type-check`: run before finishing task
`npm run test`: run tests before finishing task 

## Architecture
- `src/`: where the app lives
- `src/api/`: where the api fetching occurs
- `src/mocks/`: where we will be mocking our stations, bikes, map, etc.
- `src/types/`: our global types
- `src/stores/`: Pinia stores (source of truth for entities)
- `src/composables/`: business logic (`useMap`, `useServiceArea`)
- `src/utils/`: utilities functions with unit tests
- `src/components/`: UI only, no business logic

## API rules
- Coordinates are ALWAYS `[lng, lat]` (GeoJSON and Mapbox order).- Components never call `fetch`. Go through `src/api/` and the store.
- The mock must behave like a real API: 404 on unknown id, 400 on invalid
  fields, whitelist updatable fields (bikes: `in_order`, `battery_level`,
  `service_status`).
- Mutations are optimistic in the store with rollback on error and a snackbar.
- Every request has loading and error handling.

## UI rules
- Use Vuetify components for layout and overlays. Minimal custom CSS.
- Mobile-first: large touch targets, bottom sheet for actions on small screens.
- Never rely on color alone to convey state (add an icon, ring or text).
- Sentence case for labels. Short, plain wording.

## Conventions
- Always use `<script setup lang="ts">`. No Options API
- Avoid `any`. Use type inference or types from `/src/types/`
- Composables in `app/composables` are named after this convention : `useXxx`
- Never use the array index as a `v-for` key

## Workflow
- Do not change the project structure or the stack without asking
- Work in small steps
- Don't add dependencies or modules without asking
- If you're unsure about something or a decision, say so
