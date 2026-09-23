import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
export default defineConfig([
  ...nextVitals,
  // Existing fetch effects are valid without React Compiler; keep its performance advice visible.
  { rules: { 'react-hooks/set-state-in-effect': 'warn' } },
  globalIgnores(['.next/**', '.next-crm-check/**', '.cache/**', 'node_modules/**']),
])
