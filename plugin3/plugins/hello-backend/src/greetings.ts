/**
 * The hello plugin's extension point: other modules add greetings the
 * plugin will serve. The plugin owns + registers the impl; modules receive
 * this ref in their init deps and call `addGreeting`. The backend analogue
 * of the frontend "owner declares a slot" pattern.
 */
import { createExtensionPoint } from "@keystone/backend-plugin-api";

export interface GreetingsExtensionPoint {
  addGreeting(text: string): void;
}

export const greetingsExtensionPoint = createExtensionPoint<GreetingsExtensionPoint>({
  id: "hello.greetings",
});
