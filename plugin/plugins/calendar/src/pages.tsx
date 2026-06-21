/**
 * @plugin/plugin-calendar — page contributions.
 */
import { PageBlueprint } from "@plugin/ui";
import { CalendarPage } from "./pages/CalendarPage.js";

export const calendarIndexPageBlueprint = PageBlueprint.create({
  name: "calendar-index",
  path: "/calendar",
  title: "Calendar",
  render: CalendarPage,
});

export const calendarPageExtensions = [calendarIndexPageBlueprint];
