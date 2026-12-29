// The anon key is public by design (it ships in every browser). Real protection
// comes from Supabase row-level-security rules, not from hiding this key.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://vugqkfdweyhdtvovvnci.supabase.co";
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1Z3FrZmR3ZXloZHR2b3Z2bmNpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMzMjk0MDgsImV4cCI6MjA4ODkwNTQwOH0.FsLAnELsq1G9ZepOR1ncbuCpDcvHU_0OtVk3aYYwsD4";
