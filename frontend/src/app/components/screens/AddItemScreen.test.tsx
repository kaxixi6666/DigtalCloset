import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AddItemScreen } from "./AddItemScreen";

const navigateMock = vi.fn();
const createItemMock = vi.fn();
const toastSuccessMock = vi.fn();
const toastErrorMock = vi.fn();

vi.mock("react-router", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

vi.mock("../../app-data", () => ({
  useAppData: () => ({
    createItem: createItemMock,
  }),
}));

vi.mock("../../i18n", () => ({
  useI18n: () => ({
    language: "zh",
    t: (key: string, params?: Record<string, string | number>) =>
      params ? `${key}:${params.count ?? ""}` : key,
  }),
}));

vi.mock("../items/ItemFormFields", () => ({
  ItemFormFields: ({ onBatchFilesSelected }: { onBatchFilesSelected?: (files: File[]) => void }) => (
    <button
      type="button"
      onClick={() =>
        onBatchFilesSelected?.([
          new File(["first"], "first.jpg", { type: "image/jpeg" }),
          new File(["second"], "second.jpg", { type: "image/jpeg" }),
        ])
      }
    >
      trigger-batch
    </button>
  ),
}));

vi.mock("../items/item-image", () => ({
  fileToCompressedDataUrl: vi.fn(async (file: File) => `data:${file.name}`),
}));

describe("AddItemScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates one item per selected image during batch upload", async () => {
    createItemMock.mockResolvedValue({});

    render(<AddItemScreen />);

    fireEvent.click(screen.getByRole("button", { name: "trigger-batch" }));

    await waitFor(() => expect(createItemMock).toHaveBeenCalledTimes(2));
    expect(createItemMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        name: "",
        category: "",
        season: "",
        purchase_date: "",
        price: 0,
        image: "data:first.jpg",
      }),
    );
    expect(createItemMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        image: "data:second.jpg",
      }),
    );
    expect(toastSuccessMock).toHaveBeenCalledWith("batchUploadSuccess:2");
    expect(navigateMock).toHaveBeenCalledWith("/closet", { replace: true });
  });

  it("reports completed items when a later batch item fails", async () => {
    createItemMock.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("Upload failed"));
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      render(<AddItemScreen />);
      fireEvent.click(screen.getByRole("button", { name: "trigger-batch" }));
      expect(await screen.findByRole("status")).toHaveTextContent("saving 1/2");
      await waitFor(() => expect(toastErrorMock).toHaveBeenCalledWith("batchUploadError"));
      expect(toastSuccessMock).toHaveBeenCalledWith("batchUploadSuccess:1");
      expect(createItemMock).toHaveBeenCalledTimes(2);
      expect(navigateMock).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });
});
