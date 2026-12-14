import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../../i18n";
import { ChatScreen } from "./ChatScreen";

const askStylist = vi.fn();
const createOutfit = vi.fn();
const messages: object[] = [];
vi.mock("../../app-data", () => ({ useAppData: () => ({ messages, askStylist, createOutfit }) }));

it("keeps the draft on quota exhaustion and does not retry", async () => {
  localStorage.setItem("closet-plus-language", "en");
  askStylist.mockRejectedValueOnce(new Error("stylist_limit"));
  render(<I18nProvider><ChatScreen /></I18nProvider>);
  fireEvent.click(screen.getByText("What should I wear today?"));
  expect(askStylist).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Send"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Free daily limit");
  expect(screen.getByRole("textbox")).toHaveValue("What should I wear today?");
  expect(askStylist).toHaveBeenCalledTimes(1);
});

it("saves the selected clothing IDs with the existing outfit action", async () => {
  localStorage.setItem("closet-plus-language", "en");
  messages.push({ id: "1", text: "Wear blue", sender: "them", picks: [{ id: "a", name: "Blue tee", image: "" }] });
  render(<I18nProvider><ChatScreen /></I18nProvider>);
  fireEvent.click(screen.getByText("Save outfit"));
  expect(await screen.findByText("Saved")).toBeDisabled();
  expect(createOutfit).toHaveBeenCalledWith(["a"], "AI Stylist");
  messages.length = 0;
});
