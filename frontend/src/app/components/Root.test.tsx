import { Capacitor } from "@capacitor/core";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n";
import { AppShell } from "./Root";

vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: vi.fn() } }));

it("keeps native routes out of the desktop layout even on a wide screen", () => {
  vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  const shell = (standalone: boolean) => (
    <MemoryRouter><I18nProvider><AppShell standalone={standalone}>Content</AppShell></I18nProvider></MemoryRouter>
  );
  const { container, rerender } = render(shell(false));
  expect(container.querySelector(".web-layout")).toBeNull();
  expect(screen.getByRole("navigation")).toBeVisible();
  rerender(shell(true));
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByText("Content")).toBeVisible();
});
