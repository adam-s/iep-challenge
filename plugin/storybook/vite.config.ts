/**
 * Vite config — used by Storybook's React-Vite framework.
 *
 * Iter 68. Adds the @tailwindcss/vite plugin so utility classes in
 * primitives + stories get processed; otherwise stories render
 * unstyled because Tailwind isn't compiling. @vitejs/plugin-react
 * enables JSX + Fast Refresh.
 */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
