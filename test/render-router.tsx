import {
  renderRouter,
  type RenderRouterOptions,
} from "expo-router/testing-library";

import { TestProviders } from "./render";

/**
 * Renders routes with expo-router's in-memory navigator inside the same
 * providers as `renderWithProviders`. Use it when a test needs navigation (a
 * stack, back, a redirect); otherwise use `@test/render`.
 *
 * It lives apart from `@test/render` because importing
 * `expo-router/testing-library` registers expo-router mocks for the whole suite.
 *
 * Pass a route map, or `"./src/app"` to mount the application's real routes.
 * Always `await` it: with Testing Library 14 the render is async.
 */
export function renderRouterWithProviders(
  context: Parameters<typeof renderRouter>[0],
  options: RenderRouterOptions = {},
) {
  return renderRouter(context, { wrapper: TestProviders, ...options });
}
